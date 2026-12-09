// Pruebas de punta a punta de la base: lo que la demo hace de punta a punta, ahora con las láminas de «Pie de rey» (la especificación de la interfaz, 14). Son la red de seguridad del rediseño: al vestir cada
// pieza, estos recorridos tienen que seguir pasando. Corren sobre `dist/` servido con las cabeceras reales de `public/_headers`, sin consola con errores, sin violaciones de la política de
// contenido y sin pedidos a la red de afuera. Todo es ficticio: las facturas y el registro salen de los ejemplos de la demo (empresas y CUIT inventados).
// T9: los seis recorridos de antes (pestañas «Facturas» y «Pagos») pasan a la navegación por dirección; los que dependen del acabado visual (axe en oscuro, anchos) viven en sus propios archivos.
import { cargarElEjemploCompleto, comprobarLimpia, desbordaEnHorizontal, esperarPantalla, expect, irA, leerDescarga, test, vigilar, violacionesDeAxe, violacionesDeCsp } from "./ayuda.ts";

test.describe("la demo de hoy", () => {
  test("abre en Carga sin errores, sin violaciones de la política de contenido y sin bajar pdf.js ni el trabajador del QR", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await comprobarLimpia(page, vigilancia);
    // pdf.js y el trabajador del QR pesan más de 170 kB juntos: solo se piden al leer un PDF o un QR, no al abrir.
    expect(vigilancia.pedidos.filter((p) => /\/assets\/(?:pdf|qr-worker)/.test(p)), "trozos diferidos pedidos al abrir").toEqual([]);
    await expect(page.locator("#lamina-carga")).toBeVisible();
    await expect(page.locator("h1:visible")).toHaveText("Carga del lote");
    await expect(page).toHaveTitle("Carga · Lector y conciliador de facturas");
    expect(new URL(page.url()).hash).toBe("#/carga");
  });

  test("«Ver un ejemplo completo» carga las facturas y el registro y lleva a Cruce", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await page.locator("#ejemplo-completo").click();
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/cruce");
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
    await expect(page.locator("#llamada")).toBeVisible();
    // La planilla trae su estado de conciliación en cada fila, con los cuatro filtros y sus conteos.
    await irA(page, "#/planilla");
    await expect(page.locator("#cuerpo tr").first()).toBeVisible();
    const filas = await page.locator("#cuerpo tr:not(.fila-edicion)").count();
    expect(filas, "filas de la planilla con el ejemplo completo").toBeGreaterThanOrEqual(10);
    await expect(page.locator("#filtros")).toBeVisible();
    await expect(page.locator("#conteo-todas")).toHaveText(String(filas));
    await comprobarLimpia(page, vigilancia);
  });

  test("exporta la planilla a CSV con el nombre del día y una fila por factura", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/planilla");
    const filas = await page.locator("#cuerpo tr:not(.fila-edicion)").count();
    const descarga = page.waitForEvent("download");
    await page.locator("#exportar").click();
    const archivo = await descarga;
    expect(archivo.suggestedFilename()).toMatch(/^cuentas-a-pagar-\d{4}-\d{2}-\d{2}\.csv$/);
    const lineas = (await leerDescarga(archivo)).split(/\r?\n/).filter((l) => l !== "");
    expect(lineas.length, "encabezado más una fila por factura").toBe(filas + 1);
    expect(lineas[0]).toMatch(/cuit/i);
  });

  test("abre Pagos por #pagos (la dirección de hoy) y «Ver un ejemplo de pagos» concilia el extracto", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/#pagos");
    // `#pagos` se reescribe a `#/pagos` sin agregar historial.
    await expect(page.locator("#panel-pagos")).toBeVisible();
    await expect(page.locator("#lamina-carga")).toBeHidden();
    expect(new URL(page.url()).hash).toBe("#/pagos");
    await expect(page).toHaveTitle(/Conciliador de pagos/);
    await page.locator("#pagos-ejemplo").click();
    await expect(page.locator("#regla-saldo")).toBeVisible();
    await expect(page.locator("#cuerpo-lista-pagos tr").first()).toBeVisible();
    await expect(page.locator("#cuerpo-facturas-pagos tr").first()).toBeVisible();
    await expect(page.locator("#saldo-importe")).not.toBeEmpty();
    await comprobarLimpia(page, vigilancia);
  });

  test("volver a Carga desde Pagos cambia el título y la dirección", async ({ page }) => {
    await page.goto("/#pagos");
    await expect(page).toHaveTitle(/Conciliador de pagos/);
    await irA(page, "#/carga");
    await expect(page.locator("#lamina-carga")).toBeVisible();
    await expect(page).toHaveTitle("Carga · Lector y conciliador de facturas");
    expect(new URL(page.url()).hash).toBe("#/carga");
  });

  test("con el ejemplo cargado, a 360 px no hay desborde horizontal ni violaciones de axe, en claro y en oscuro", async ({ browser }) => {
    for (const esquema of ["light", "dark"] as const) {
      const contexto = await browser.newContext({ colorScheme: esquema, viewport: { width: 360, height: 740 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/planilla");
      await expect(page.locator("#cuerpo tr").first()).toBeVisible();
      await esperarPantalla(page);
      const d = await desbordaEnHorizontal(page);
      expect(d.desborda, `desborde horizontal a 360 px en ${esquema} (la página mide ${d.ancho} px)`).toBe(false);
      expect(await violacionesDeAxe(page), `axe a 360 px en ${esquema}`).toEqual([]);
      expect(await violacionesDeCsp(page), `política de contenido en ${esquema}`).toEqual([]);
      await contexto.close();
    }
  });
});
