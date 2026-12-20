// La regla de conciliación de Cruce (la especificación de la interfaz, 14.6): sale de los datos (nada fijo), se lee igual por teclado y con lectores de pantalla, y su árbol de accesibilidad no cambia durante la
// entrada. El «marcado accesible sin estilo» es de T9; lo que depende del acabado (medidas en pantalla, presupuesto vertical) se activa cuando T10 y T11 vistan las piezas (ver `test.fixme`).
import { cargarElEjemploCompleto, cargarUnLote, esperarLasFuentes, expect, test, vigilar } from "./ayuda.ts";

test.describe("la regla de conciliación", () => {
  test("con el ejemplo: la conclusión, la cota, los tramos y la leyenda cuadran entre sí y con la mesa", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const conclusion = (await page.locator("#regla-conclusion").textContent()) ?? "";
    const m = /^De (\d+) facturas, (\d+) cierran con el sistema y (\d+) no:/.exec(conclusion);
    expect(m, `conclusión: ${conclusion}`).not.toBeNull();
    const [total, cierran, noCierran] = [Number(m?.[1]), Number(m?.[2]), Number(m?.[3])];
    expect(total).toBe(cierran + noCierran);
    // La cota es el único lugar donde se dice cuántas no cierran.
    await expect(page.locator("#regla-cota")).toHaveText(`${noCierran} facturas no cierran`);
    // Los números de los tramos suman lo que no cierra; cada renglón de leyenda es un enlace con el mismo material.
    const placas = await page.locator("#regla-zona .tramo .tramo-placa").allTextContents();
    expect(placas.map(Number).reduce((a, b) => a + b, 0)).toBe(noCierran);
    const materiales = await page.locator("#regla-zona .tramo").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset["material"]));
    const leyenda = await page.locator("#leyenda-lista a.leyenda-item").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset["material"]));
    expect(leyenda).toEqual(materiales);
    // «Todas» de la mesa cuenta facturas recibidas y vale lo mismo que el total de la regla (T3c).
    await expect(page.locator("#conteo-cruce-todas")).toHaveText(String(total));
    await expect(page.locator("#titulo-mesa")).toHaveText(`Mesa de cruce · ${total} facturas`);
    // La figura se lee por su conclusión; los tambores, la tapa y la cota no se leen (decorativos).
    for (const id of ["odometro", "regla-cota", "regla-tapa", "regla-escala"]) {
      expect(await page.locator(`#${id}`).evaluate((e) => e.closest("[aria-hidden='true']") !== null), `#${id} es decorativo`).toBe(true);
    }
    expect(vigilancia.problemas).toEqual([]);
  });

  test("cada tramo y cada talón es un enlace con nombre que empieza con lo que se ve", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const tramo = page.locator("#regla-zona .tramo").first();
    const nombre = (await tramo.getAttribute("aria-label")) ?? "";
    const visible = ((await tramo.textContent()) ?? "").trim();
    expect(nombre).toContain(visible);
    expect(await tramo.getAttribute("href")).toMatch(/^#\/cruce\?ver=/);
    for (const talon of await page.locator("#riel a.talon").all()) {
      const n = (await talon.getAttribute("aria-label")) ?? "";
      // Todo el texto visible (letra, número, placa y globo), no solo «N.º …» (2.5.3); la comparación completa vive en `t16.spec.ts`.
      const visible = ((await talon.innerText()) ?? "").replace(/\s+/g, " ").trim();
      expect(n.startsWith(`${visible}. Factura `), `«${n}» empieza con «${visible}»`).toBe(true);
      expect(n).toContain("Abrir el detalle.");
    }
  });

  test("el riel es una sola parada de Tab, con flechas, Inicio y Fin; Enter abre el cajón de esa factura", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const enlaces = page.locator("#riel > a");
    const cuantos = await enlaces.count();
    expect(cuantos).toBeGreaterThan(1);
    expect(await page.locator('#riel > a[tabindex="0"]').count(), "una sola parada de Tab").toBe(1);
    await enlaces.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(enlaces.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(enlaces.nth(cuantos - 1)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(enlaces.first()).toBeFocused();
    // En un extremo no se da la vuelta: la tecla se usa pero el foco queda.
    await page.keyboard.press("ArrowLeft");
    await expect(enlaces.first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    expect(new URL(page.url()).hash).toMatch(/^#\/cruce\?fila=\d+$/);
  });

  test("el árbol de accesibilidad de la lámina es el mismo a t = 0 y a 1,5 s de entrar (con movimiento)", async ({ browser }) => {
    const contexto = await browser.newContext({ reducedMotion: "no-preference", locale: "es-AR", viewport: { width: 1280, height: 900 } });
    const page = await contexto.newPage();
    await page.goto("/");
    await page.locator("#ejemplo-completo").click();
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
    const alPrincipio = await page.locator("#lamina-cruce").ariaSnapshot();
    await page.waitForTimeout(1600);
    const alFinal = await page.locator("#lamina-cruce").ariaSnapshot();
    expect(alFinal).toBe(alPrincipio);
    // Con movimiento, la lámina trae sus ganchos: «completa» al entrar y «fija» a los 1,5 s, y el evento de fin.
    await expect(page.locator("#lamina-cruce")).toHaveAttribute("data-entrada", "fija");
    await contexto.close();
  });

  test("con 300 facturas la escala va por decenas y los talones quedan en el riel con «y N más»", async ({ page }) => {
    await page.goto("/");
    await cargarUnLote(page, 300, 250);
    await page.evaluate(() => (window.location.hash = "#/cruce"));
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "medida");
    await expect(page.locator("#regla-conclusion")).toContainText("De 300 facturas, 250 cierran con el sistema y 50 no:");
    await expect(page.locator("#riel")).toHaveAttribute("data-modo-talones", "riel");
    const mas = page.locator("#riel a.talon-mas");
    await expect(mas).toHaveCount(1);
    expect(await mas.textContent()).toMatch(/^y \d+ más$/);
    expect(await mas.getAttribute("href")).toBe("#/cruce?ver=abiertas");
    // Una marca cada tanto (no una por factura): los números de la escala son pocos.
    const numeros = await page.locator("#regla-escala .escala-numero").count();
    expect(numeros).toBeLessThan(20);
    // La mesa muestra las primeras 100 filas y «Ver más» (las que cierran se pliegan).
    await expect(page.locator("#conteo-cruce-todas")).toHaveText("300");
    await page.locator("#filtro-cruce-cierran").check();
    await expect(page.locator("#cuerpo-cruce tr")).toHaveCount(100);
    await expect(page.locator("#mas-cruce")).toBeVisible();
    await page.locator("#mas-cruce").click();
    await expect(page.locator("#cuerpo-cruce tr")).toHaveCount(250);
  });

  test("filtrar por un tramo pone el material en la dirección, marca el tramo y su renglón y deja solo esas filas en la mesa", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const tramo = page.locator("#regla-zona .tramo").first();
    const material = (await tramo.getAttribute("data-material")) ?? "";
    await tramo.click();
    expect(new URL(page.url()).hash).toBe(`#/cruce?ver=${material}`);
    await expect(tramo).toHaveAttribute("data-elegido", "");
    await expect(page.locator(`#leyenda-lista a[data-material="${material}"]`)).toHaveAttribute("data-elegido", "");
    const filas = await page.locator("#cuerpo-cruce tr").evaluateAll((trs) => trs.map((t) => (t as HTMLElement).dataset["material"]));
    expect(filas.length).toBeGreaterThan(0);
    expect(new Set(filas)).toEqual(new Set([material]));
  });

  test("todo cerrado: «Conciliado» aparece quieto, sin cota ni leyenda, y la llamada dice que no hay nada pendiente", async ({ page }) => {
    await page.goto("/");
    await cargarUnLote(page, 5, 5);
    await page.evaluate(() => (window.location.hash = "#/cruce"));
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "conciliado");
    await expect(page.locator("#sello-goma")).toBeVisible();
    await expect(page.locator("#regla-cota")).toBeHidden();
    await expect(page.locator("#regla-leyenda")).toBeHidden();
    await expect(page.locator("#llamada")).toBeHidden();
    await expect(page.locator("#llamada-nada")).toBeVisible();
    await expect(page.locator("#regla-conclusion")).toHaveText("Las 5 facturas cierran con el sistema.");
  });

  test("sin registro no hay cruce: la regla dice qué falta y ofrece cargar el registro o probar con el de ejemplo", async ({ page }) => {
    await page.goto("/");
    await page.locator("#ejemplos").click();
    await page.evaluate(() => (window.location.hash = "#/cruce"));
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "sin-registro");
    await expect(page.locator("#regla-vacio-titulo")).toHaveText("Falta el registro de su sistema para cruzar");
    await expect(page.locator("#llamada")).toBeHidden();
    await page.locator("#regla-vacio-ejemplo").click();
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
  });

  test("sin datos Cruce muestra el vacío con sus dos acciones", async ({ page }) => {
    await page.goto("/#/cruce");
    await expect(page.locator("#vacio-resultado")).toBeVisible();
    await expect(page.locator("#cruce-con-datos")).toBeHidden();
    await expect(page.getByRole("link", { name: "Ir a Carga" }).first()).toBeVisible();
    await page.locator("#ejemplo-completo-2").click();
    await expect(page.locator("#cruce-con-datos")).toBeVisible();
  });

  // Presupuesto vertical del celular (14.4.4): `llamada.bottom <= barraInferior.top - 8`, con el lote de 21 y con el de 300, en claro y en oscuro.
  for (const esquema of ["light", "dark"] as const) {
    for (const lote of [21, 300] as const) {
      test(`a 390 × 844 la llamada queda entera por encima de la barra inferior (${lote} facturas, ${esquema === "light" ? "claro" : "oscuro"})`, async ({ browser }) => {
        const contexto = await browser.newContext({ colorScheme: esquema, viewport: { width: 390, height: 844 }, locale: "es-AR", reducedMotion: "reduce" });
        const page = await contexto.newPage();
        await page.goto("/");
        if (lote === 21) await cargarElEjemploCompleto(page);
        else {
          await cargarUnLote(page, 300, 250);
          await page.evaluate(() => {
            window.location.hash = "#/cruce";
          });
          await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
        }
        await esperarLasFuentes(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        const medidas = await page.evaluate(() => ({
          llamada: document.querySelector("#llamada")?.getBoundingClientRect().bottom ?? Number.NaN,
          barra: document.querySelector(".barra-inferior")?.getBoundingClientRect().top ?? Number.NaN,
        }));
        expect(medidas.llamada, `la llamada termina en ${medidas.llamada} px y la barra inferior empieza en ${medidas.barra} px`).toBeLessThanOrEqual(medidas.barra - 8);
        await contexto.close();
      });
    }
  }

  // A 360 × 800 el renglón de lámina y la línea «qué hace» ocupaban dos y tres renglones: con los dos primeros recortes de 14.4.4 (código y fecha en un renglón; versión corta de «qué hace») la llamada entra.
  for (const esquema of ["light", "dark"] as const) {
    for (const lote of [21, 300] as const) {
      test(`a 360 × 800 la llamada queda entera por encima de la barra inferior (${lote} facturas, ${esquema === "light" ? "claro" : "oscuro"})`, async ({ browser }) => {
        const contexto = await browser.newContext({ colorScheme: esquema, viewport: { width: 360, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
        const page = await contexto.newPage();
        await page.goto("/");
        if (lote === 21) await cargarElEjemploCompleto(page);
        else {
          await cargarUnLote(page, 300, 250);
          await page.evaluate(() => {
            window.location.hash = "#/cruce";
          });
          await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
        }
        await esperarLasFuentes(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        const medidas = await page.evaluate(() => ({
          llamada: document.querySelector("#llamada")?.getBoundingClientRect().bottom ?? Number.NaN,
          barra: document.querySelector(".barra-inferior")?.getBoundingClientRect().top ?? Number.NaN,
        }));
        expect(medidas.llamada, `la llamada termina en ${medidas.llamada} px y la barra inferior empieza en ${medidas.barra} px`).toBeLessThanOrEqual(medidas.barra - 8);
        await contexto.close();
      });
    }
  }

  // El presupuesto no puede depender de que la letra se dibuje con las medidas exactas de la tipografía de la casa: con las fuentes sin cargar (o con otro sistema que ensancha el texto), la descripción
  // de la llamada pasa de dos a tres renglones. Es lo que falló en el CI de GitHub (Linux): la llamada terminaba 12 px por debajo del límite. Con las fuentes bloqueadas la prueba lo reproduce en cualquier sistema.
  test("a 360 × 800 la llamada queda entera por encima de la barra inferior aunque la descripción ocupe un renglón más (fuentes de la casa bloqueadas)", async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
    const page = await contexto.newPage();
    await page.route("**/*.woff2", (ruta) => ruta.abort());
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    const medidas = await page.evaluate(() => ({
      llamada: document.querySelector("#llamada")?.getBoundingClientRect().bottom ?? Number.NaN,
      barra: document.querySelector(".barra-inferior")?.getBoundingClientRect().top ?? Number.NaN,
    }));
    expect(medidas.llamada, `la llamada termina en ${medidas.llamada} px y la barra inferior empieza en ${medidas.barra} px`).toBeLessThanOrEqual(medidas.barra - 8);
    await contexto.close();
  });
});
