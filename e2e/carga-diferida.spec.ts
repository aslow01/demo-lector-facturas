// Carga diferida (la especificación de la interfaz, 14.2 y el plan, «Presupuesto de peso»): pdf.js (130 kB) y el trabajador del QR (45 kB) no se piden al abrir la demo ni al recorrer las láminas; solo al leer
// un PDF o una imagen. Lo mide la red: si un `import` mal puesto los mete en la carga inicial, esta prueba falla.
import { cargarElEjemploCompleto, expect, irA, test, vigilar } from "./ayuda.ts";

const DIFERIDOS = /\/assets\/(?:pdf|qr-worker)/;

test.describe("carga diferida", () => {
  test("recorrer todas las láminas, con el ejemplo cargado, no pide pdf.js ni el trabajador del QR", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    for (const hash of ["#/planilla", "#/pagos", "#/como-funciona", "#/carga", "#/cruce"]) await irA(page, hash);
    expect(vigilancia.pedidos.filter((p) => DIFERIDOS.test(p)), "trozos diferidos pedidos sin leer ningún archivo").toEqual([]);
  });

  test("al leer un PDF sí se piden, y la factura queda en la planilla", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    expect(vigilancia.pedidos.filter((p) => DIFERIDOS.test(p))).toEqual([]);
    await page.locator("#archivos").setInputFiles("public/ejemplos/factura-ejemplo-a-1245.pdf");
    await expect(page.locator("#mensajes")).toContainText("Listo: 1 archivo", { timeout: 30_000 });
    expect(vigilancia.pedidos.filter((p) => /\/assets\/pdf-/.test(p)).length, "pdf.js se pidió al leer el PDF").toBeGreaterThan(0);
    await expect(page.locator("#conteo-todas")).toHaveText("1");
    // La lectora muestra lo que leyó del QR.
    await expect(page.locator("#lectora-datos [data-campo='nroCmp'] dd")).toHaveText("00001245");
  });
});
