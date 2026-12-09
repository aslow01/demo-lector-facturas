// T16, segunda ronda: lo que la crítica T17 (7,5/10) encontró y solo se ve con la aplicación armada. Cada prueba nombra el hallazgo que cierra. Todo con datos ficticios.
import { cargarElEjemploCompleto, desbordaEnHorizontal, expect, irA, test, vigilar } from "./ayuda.ts";

test.describe("T16 ronda 2", () => {
  test("hallazgo 4: a 360 × 800 «Ver un ejemplo completo» queda entero por encima de la barra inferior y la barra superior dice el nombre del producto", async ({ browser }) => {
    for (const ancho of [360, 390]) {
      const contexto = await browser.newContext({ viewport: { width: ancho, height: 800 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("http://127.0.0.1:" + new URL(test.info().project.use.baseURL ?? "http://127.0.0.1:4190").port + "/");
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const medidas = await page.evaluate(() => ({
        boton: document.querySelector("#ejemplo-completo")?.getBoundingClientRect().bottom ?? Number.NaN,
        barra: document.querySelector(".barra-inferior")?.getBoundingClientRect().top ?? Number.NaN,
      }));
      expect(medidas.boton, `a ${ancho} px el botón termina en ${medidas.boton} y la barra inferior empieza en ${medidas.barra}`).toBeLessThanOrEqual(medidas.barra);
      await expect(page.locator(".barra-movil .marca-nombre")).toBeVisible();
      expect((await desbordaEnHorizontal(page)).desborda, `desborde a ${ancho} px`).toBe(false);
      await contexto.close();
    }
  });

  test("hallazgo 3: el cajón de una factura que cierra pero que el sistema trae dos veces lo avisa", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=3");
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    await expect(page.locator("#cajon")).toContainText("Cargada dos veces en el sistema");
    await expect(page.locator("#cajon")).toContainText("Dé de baja la copia que sobra antes de pagarlo");
    expect(vigilancia.problemas).toEqual([]);
  });

  test.describe("con portapapeles", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    test("hallazgo 2: quitar las copias no cambia cómo la llamada nombra la factura sin QR", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await page.locator("#llamada-boton").click(); // copiar
    await expect(page.locator("#aviso-efimero")).toContainText("Se copiaron los datos");
    await page.locator("#llamada-descripcion").waitFor();
    // La descripción del paso de completar sale de la lista «Después» mientras queda otro paso antes.
    const despues = (await page.locator("#llamada-siguientes").textContent()) ?? "";
    const nombre = /completar a mano la factura del archivo (\S+)/.exec(despues)?.[1];
    expect(nombre).toBeTruthy();
    await page.locator("#llamada-boton").click();
    await page.waitForTimeout(700);
    await page.locator("#llamada-boton").click(); // quitar las copias (confirmado)
    await expect(page.locator("#aviso-efimero")).toContainText("Se quitaron");
    await expect(page.locator("#llamada-siguientes")).toContainText(`completar a mano la factura del archivo ${nombre}`);
    });
  });
});
