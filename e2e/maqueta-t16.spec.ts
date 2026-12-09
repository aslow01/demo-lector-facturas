// Pruebas de la maquetación de T16 (ronda 1, maquetador): cada corrección de las hojas queda con una prueba que la mide sobre `dist/` servido con la política de contenido real.
// Mide con `getBoundingClientRect` y estilos calculados, sin capturas: lo visible se mira aparte (capturas en el registro de la tanda).
import { cargarElEjemploCompleto, cargarUnLote, desbordaEnHorizontal, expect, irA, test } from "./ayuda";

test.describe("maquetación de T16 (ronda 1)", () => {
  test("el rótulo «Cierran de 300» de la mordaza se ve entero o no se ve (nunca «CIERRAN DE 30»)", async ({ browser }) => {
    for (const ancho of [320, 390]) {
      for (const cierran of [60, 80, 100, 120]) {
        const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
        const page = await contexto.newPage();
        await page.goto("/");
        await cargarUnLote(page, 300, cierran);
        await irA(page, "#/cruce");
        await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
        const m = await page.evaluate(() => {
          const mordaza = document.querySelector("#mordaza")?.getBoundingClientRect();
          const rotulo = document.querySelector("#mordaza-rotulo");
          const tamano = rotulo === null ? 0 : parseFloat(getComputedStyle(rotulo).fontSize);
          const partes = [...(rotulo?.querySelectorAll("span") ?? [])].map((s) => s.getBoundingClientRect().right);
          return { derecha: mordaza?.right ?? 0, tamano, partes };
        });
        if (m.tamano > 0) for (const derecha of m.partes) expect(derecha, `con ${cierran} de 300 a ${ancho} px una mitad del rótulo se sale de la mordaza`).toBeLessThanOrEqual(m.derecha);
        await contexto.close();
      }
    }
  });

  test("la mesa pone su precinto en todo lo que no cierra, también en «duplicada» y «mal cargada»", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const precintos = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("#tabla-cruce tbody tr[data-material]")].map((tr) => ({
        material: tr.dataset["material"] ?? "",
        imagen: getComputedStyle(tr, "::before").backgroundImage,
        ancho: getComputedStyle(tr, "::before").width,
      })),
    );
    const materiales = new Set(precintos.map((p) => p.material));
    for (const esperado of ["falta", "duplicada", "mal", "revisar", "sinqr"]) expect(materiales.has(esperado), `el ejemplo trae filas «${esperado}»`).toBe(true);
    for (const p of precintos) {
      if (p.material === "cierra") continue;
      expect(p.imagen, `la fila «${p.material}» no tiene trama en su precinto`).not.toBe("none");
      expect(p.ancho, `el precinto de «${p.material}» no mide 6 px`).toBe("6px");
    }
  });

  test("«Exportar CSV» aparece una sola vez a la vista: en la cabecera desde 64 rem y en la mesa por debajo", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator("#exportar-cruce")).toBeVisible();
    await expect(page.locator("#exportar-mesa")).toBeHidden();
    await page.setViewportSize({ width: 768, height: 900 });
    await expect(page.locator("#exportar-cruce")).toBeHidden();
    await expect(page.locator("#exportar-mesa")).toBeVisible();
  });

  test("en la barra inferior el contador no tapa el ícono, ni con tres cifras, a 320 y 360 px", async ({ browser }) => {
    for (const ancho of [320, 360]) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarUnLote(page, 300, 250);
      await irA(page, "#/cruce");
      const cruces = await page.evaluate(() =>
        [...document.querySelectorAll(".barra-inferior-item")]
          .map((item) => ({ contador: item.querySelector(".contador")?.getBoundingClientRect(), icono: item.querySelector(".icono")?.getBoundingClientRect(), columna: item.getBoundingClientRect() }))
          .filter((x) => x.contador !== undefined && x.contador.width > 0 && x.icono !== undefined)
          .map((x) => ({
            tapa: !(x.contador!.bottom <= x.icono!.top || x.contador!.top >= x.icono!.bottom || x.contador!.right <= x.icono!.left || x.contador!.left >= x.icono!.right),
            dentro: x.contador!.right <= x.columna.right + 0.5 && x.contador!.left >= x.columna.left - 0.5,
          })),
      );
      expect(cruces.length).toBeGreaterThan(0);
      for (const c of cruces) {
        expect(c.tapa, `a ${ancho} px un contador tapa el ícono`).toBe(false);
        expect(c.dentro, `a ${ancho} px un contador se sale de su columna`).toBe(true);
      }
      await contexto.close();
    }
  });

  test("el cajón no parte el CUIT, el número ni el importe, a 1440, 390 y 320 px", async ({ browser }) => {
    for (const [ancho, alto] of [[1440, 900], [390, 844], [320, 700]] as const) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: alto }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/cruce?fila=2");
      const cajon = page.locator("dialog.cajon[open]");
      await expect(cajon).toBeVisible();
      const partidos = await cajon.evaluate((c) => {
        // Un dato está partido si su texto ocupa más renglones de los que tiene entre espacios: se cuenta cuántos renglones distintos toca cada palabra sin espacios.
        const malos: string[] = [];
        const tokens = [...c.querySelectorAll<HTMLElement>(".casilla-factura, .casilla-sistema, .cajon-datos .codigo, .cotejo td")];
        for (const el of tokens) {
          const texto = (el.textContent ?? "").trim();
          for (const palabra of texto.split(/\s+/)) {
            if (!/[0-9]{4,}/.test(palabra)) continue;
            const rango = document.createRange();
            const nodo = [...el.childNodes].find((n) => n.nodeType === 3 && (n.textContent ?? "").includes(palabra)) ?? el.firstChild;
            if (nodo === null || nodo.nodeType !== 3) continue;
            const inicio = (nodo.textContent ?? "").indexOf(palabra);
            rango.setStart(nodo, inicio);
            rango.setEnd(nodo, inicio + palabra.length);
            const renglones = new Set([...rango.getClientRects()].map((r) => Math.round(r.top)));
            if (renglones.size > 1) malos.push(palabra);
          }
        }
        return malos;
      });
      expect(partidos, `a ${ancho} px el cajón parte estas cifras por la mitad`).toEqual([]);
      await contexto.close();
    }
  });

  test("la edición del cajón a 360 px va de a dos campos por renglón como máximo", async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
    const page = await contexto.newPage();
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=11");
    const cajon = page.locator("dialog.cajon[open]");
    // Con una factura sin QR la sección de edición ya abre sola (es lo que hay que decidir): solo se abre si está cerrada.
    const edicion = cajon.locator("details.cajon-seccion", { hasText: "Editar los datos" });
    if (!(await edicion.evaluate((d) => (d as HTMLDetailsElement).open))) await edicion.locator("summary").click();
    await expect(cajon.locator(".campos-edicion").first()).toBeVisible();
    const izquierdas = await cajon.locator(".campos-edicion .campo").evaluateAll((campos) => new Set(campos.map((c) => Math.round(c.getBoundingClientRect().left))).size);
    expect(izquierdas).toBeLessThanOrEqual(2);
    const anchos = await cajon.locator(".campos-edicion .campo .entrada").evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width));
    for (const a of anchos) expect(a).toBeGreaterThanOrEqual(120);
    await contexto.close();
  });

  test("con facturas cargadas «Ver el cruce» se ve en el primer cuadro, a 1440 × 900 y a 390 × 844", async ({ browser }) => {
    for (const [ancho, alto] of [[1440, 900], [390, 844]] as const) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: alto }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/carga");
      await page.evaluate(() => window.scrollTo(0, 0));
      const caja = await page.locator("#ver-cruce").boundingBox();
      expect(caja, "«Ver el cruce» no tiene caja").not.toBeNull();
      expect(caja!.y + caja!.height, `a ${ancho} × ${alto} «Ver el cruce» queda debajo del primer cuadro`).toBeLessThanOrEqual(alto);
      if (ancho < 1024) {
        const barra = await page.locator(".barra-inferior").boundingBox();
        expect(caja!.y + caja!.height, "«Ver el cruce» queda tapado por la barra inferior").toBeLessThanOrEqual(barra!.y);
      }
      await contexto.close();
    }
  });

  test("con el texto al 200 % las cinco láminas no ensanchan la página a 390 y 320 px", async ({ browser }) => {
    for (const ancho of [390, 320]) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/pagos");
      await page.locator("#pagos-ejemplo, #pagos-ejemplo-4, #pagos-ejemplo-3").first().evaluate((e) => (e as HTMLElement).click());
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
      });
      for (const vista of ["carga", "cruce", "planilla", "pagos", "como-funciona"]) {
        await irA(page, `#/${vista}`);
        const d = await desbordaEnHorizontal(page);
        expect(d.desborda, `con el texto al 200 % «${vista}» mide ${d.ancho} px en una ventana de ${d.ventana}`).toBe(false);
      }
      await contexto.close();
    }
  });

  test("los filtros de la mesa se ven todos a 320 y 360 px: pasan a otro renglón en lugar de cortarse", async ({ browser }) => {
    for (const ancho of [320, 360]) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      const derechas = await page.locator("#filtros-cruce .filtro-opcion:visible").evaluateAll((fs) => fs.map((f) => f.getBoundingClientRect().right));
      expect(derechas.length).toBeGreaterThan(3);
      for (const d of derechas) expect(d, `a ${ancho} px un filtro queda más allá de la ventana`).toBeLessThanOrEqual(ancho);
      await contexto.close();
    }
  });

  test("a 320 px la leyenda de la regla va en una sola columna y a 360 en dos", async ({ browser }) => {
    for (const [ancho, columnas] of [[320, 1], [360, 2]] as const) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      const izquierdas = await page.locator("#leyenda-lista .leyenda-item").evaluateAll((its) => new Set(its.map((i) => Math.round(i.getBoundingClientRect().left))).size);
      expect(izquierdas, `a ${ancho} px la leyenda tiene ${izquierdas} columnas`).toBe(columnas);
      await contexto.close();
    }
  });

  test("los botones-enlace sueltos de Carga miden 24 px de alto o más", async ({ page }) => {
    await page.goto("/");
    for (const id of ["#ejemplos", "#registro-ejemplo"]) {
      const caja = await page.locator(id).boundingBox();
      expect(caja?.height ?? 0, `${id} mide menos de 24 px de alto`).toBeGreaterThanOrEqual(24);
    }
  });

  test("a 390 px el plano de la lectora no dibuja globos de 8 px sin cifra legible", async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-AR", reducedMotion: "reduce" });
    const page = await contexto.newPage();
    await page.goto("/");
    const visibles = await page.locator(".plano .pf-globo").evaluateAll((gs) => gs.filter((g) => g.getBoundingClientRect().width > 0).length);
    expect(visibles).toBe(0);
    await contexto.close();
  });
});
