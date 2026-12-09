// T16, primera ronda (programador): lo que la crítica del 6/12 encontró en la lógica y que solo se ve con la aplicación armada.
// Cada prueba nombra el hallazgo que cierra. Todo con datos ficticios (el lote de ejemplo y archivos del propio repositorio).
import { cargarElEjemploCompleto, expect, irA, test, vigilar } from "./ayuda.ts";

test.describe("T16: direcciones, avisos y foco", () => {
  test("abrir directo una escena sin datos carga el ejemplo Y deja los contadores del lateral y la fecha de referencia", async ({ page }) => {
    const vigilancia = await vigilar(page);
    for (const escena of ["conciliado", "corregido"]) {
      await page.goto(`/#/cruce?escena=${escena}`);
      await expect(page.locator("#lamina-cruce")).toBeVisible();
      await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
      for (const vista of ["cruce", "planilla"]) {
        const contador = page.locator(`#lateral a[data-vista="${vista}"] .contador`);
        await expect(contador, `contador de ${vista} en la escena ${escena}`).toBeVisible();
        await expect(contador).not.toHaveText("");
      }
      await expect(page.locator("#fecha-texto"), `fecha de referencia en la escena ${escena}`).toBeVisible();
      await expect(page.locator("#fecha-texto")).not.toHaveText("");
    }
    expect(vigilancia.problemas).toEqual([]);
  });

  test("la dirección manda: de «conciliado» a «corregido» la pantalla vuelve a «corregido»", async ({ page }) => {
    await page.goto("/#/cruce?escena=conciliado");
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "conciliado");
    await irA(page, "#/cruce?escena=corregido");
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "medida");
    await expect(page.locator("#regla-cota")).toContainText(/no cierra/);
  });

  test("«Reiniciar los datos» también restablece el umbral de antigüedad y vacía lo pegado a medias", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?umbral=45");
    await expect(page.locator("#umbral-antiguedad")).toHaveValue("45");
    await irA(page, "#/carga");
    await page.locator("#lamina-carga details.desplegable summary", { hasText: "Pegar direcciones" }).click();
    await page.locator("#url-qr").fill("https://ejemplo.invalido/a-medias");
    const reiniciar = page.locator("#reiniciar-datos");
    await reiniciar.click();
    await page.waitForTimeout(700);
    await reiniciar.click();
    await expect(page.locator("#lamina-carga")).toBeVisible();
    await expect(page.locator("#url-qr")).toHaveValue("");
    await cargarElEjemploCompleto(page);
    await expect(page.locator("#umbral-antiguedad")).toHaveValue("30");
    expect(new URL(page.url()).hash).not.toContain("umbral");
  });

  test("filtrar la mesa desde la leyenda anuncia qué filtro y cuántas facturas quedaron, y no deja el texto viejo", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await expect(page.locator("#anuncios")).not.toContainText("Mesa filtrada");
    await page.locator('#leyenda-lista a[data-material="mal"]').click();
    expect(new URL(page.url()).hash).toContain("ver=mal");
    await expect(page.locator("#anuncios")).toHaveText(/^Mesa filtrada: Mal cargadas, \d+ de 21 facturas\.$/);
    await expect(page.locator("#anuncios")).not.toContainText("Conciliación terminada");
  });

  test("«Ver un ejemplo de pagos» no deja el foco en <body>: va al título de Pagos", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/pagos");
    await page.locator("#pagos-ejemplo").click();
    await expect(page.locator("#titulo-pagos")).toBeFocused();
    await expect(page.locator("#regla-saldo")).toBeVisible();
  });

  test("Pagos: el renglón de totales dice «Ver por qué» una sola vez", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/pagos");
    await page.locator("#pagos-ejemplo").click();
    const totales = page.locator("#pagos-totales");
    await expect(totales).toBeVisible();
    const texto = (await totales.textContent()) ?? "";
    expect(texto.split("Ver por qué").length - 1, texto).toBe(1);
  });
});

test.describe("T16: peso de la carga inicial", () => {
  test("el conciliador de pagos no se pide al abrir la demo ni al recorrer Carga, Cruce y Planilla: solo al abrir Pagos", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    for (const hash of ["#/planilla", "#/cruce", "#/como-funciona", "#/carga"]) await irA(page, hash);
    const delConciliador = (p: string): boolean => p.includes("/assets/pagos-modulo");
    expect(vigilancia.pedidos.filter(delConciliador), "pedidos de pagos antes de abrir Pagos").toEqual([]);
    await irA(page, "#/pagos");
    await expect.poll(() => vigilancia.pedidos.filter(delConciliador).length).toBe(1);
    expect(vigilancia.problemas).toEqual([]);
  });

  test("el filtro de Pagos de la dirección vale aunque el conciliador se baje recién al abrir la lámina", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/pagos?ver=falta");
    await expect.poll(() => page.locator("#pagos-ejemplo").count()).toBeGreaterThan(0);
    await page.locator("#pagos-ejemplo").click();
    await irA(page, "#/pagos?ver=falta");
    await expect(page.locator('#filtros-facturas-pagos input[value="falta"]')).toBeChecked();
    await irA(page, "#/pagos");
    await expect(page.locator('#filtros-facturas-pagos input[value="todas"]')).toBeChecked();
  });
});

test.describe("T16: los talones de Cruce", () => {
  test("el nombre accesible de cada talón empieza con todo su texto visible (WCAG 2.5.3)", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const talones = page.locator("#riel a.talon");
    const n = await talones.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const talon = talones.nth(i);
      const visible = ((await talon.innerText()) ?? "").replace(/\s+/g, " ").trim();
      const nombre = (await talon.getAttribute("aria-label")) ?? "";
      expect(nombre.startsWith(`${visible}. `), `«${nombre}» no empieza con «${visible}»`).toBe(true);
    }
  });
});

test.describe("T16: lectura de archivos", () => {
  test("un archivo que no se puede leer se dice en el resumen y en la lectora, no solo como «sin QR»", async ({ page }) => {
    await page.goto("/");
    // Sin @types/node no hay `Buffer`: el archivo se arma en la página, como lo haría el selector de archivos, y se dispara su `change`.
    await page.locator("#archivos").evaluate((entrada) => {
      const datos = new DataTransfer();
      datos.items.add(new File(["<p>hola</p>"], "pagina.html", { type: "text/html" }));
      (entrada as HTMLInputElement).files = datos.files;
      entrada.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await expect(page.locator("#mensajes")).toContainText("no se pudo leer 1 archivo");
    await expect(page.locator("#mensajes")).not.toContainText("Listo:");
    await expect(page.locator("#lectora-estado")).toContainText("Formato no admitido");
  });

  test("leer el PDF de ejemplo no deja advertencias en la consola", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await page.locator("#archivos").setInputFiles("public/ejemplos/factura-ejemplo-b-77.pdf");
    await expect(page.locator("#mensajes")).toContainText("Listo: 1 archivo", { timeout: 30_000 });
    expect(vigilancia.problemas).toEqual([]);
  });
});

test.describe("T16: edición en la planilla", () => {
  test("un CUIT de 300 dígitos da un error de campo y no desarma la planilla", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=11");
    const cuit = page.locator("#cajon").getByLabel("CUIT emisor", { exact: true });
    await cuit.fill("9".repeat(300));
    await cuit.blur();
    await expect(cuit).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#cajon")).toContainText("El CUIT tiene 11 dígitos.");
    await page.keyboard.press("Escape");
    await irA(page, "#/planilla");
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(ancho).toBeLessThanOrEqual(page.viewportSize()?.width ?? 1280);
  });
});
