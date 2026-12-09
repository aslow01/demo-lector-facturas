// Los menores de la crítica T17 y la autoría dicha una sola vez. Todo con datos ficticios.
import { cargarElEjemploCompleto, expect, irA, test, vigilar } from "./ayuda.ts";

test.describe("T17: menores y autoría", () => {
  test("la autoría se dice una sola vez, en positivo, y no nombra a la herramienta", async ({ page }) => {
    await page.goto("/");
    const texto = (await page.evaluate(() => document.body.textContent ?? "")).replace(/\s+/g, " ");
    expect(texto.match(/desarrollada con IA/g)?.length ?? 0, "«desarrollada con IA» aparece una sola vez").toBe(1);
    expect(texto).not.toMatch(/Claude|escribe una IA|escribió una IA/);
    expect(texto).toContain("Concebida, diseñada y dirigida por Matías Ariel Ormeño");
  });

  test("el lateral y la hoja «Más» no repiten la autoría", async ({ page }) => {
    await page.goto("/");
    for (const p of await page.locator(".lateral-autoria").all()) await expect(p).not.toContainText("IA");
  });

  test("la llamada dice qué paso es y cuántos quedan («1 de 4»), no un «1» solo", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await expect(page.locator("#llamada-globo")).toHaveText("1 de 4");
    await expect(page.locator("#llamada-siguientes")).toContainText("Después: 2.");
  });

  test("la Planilla filtra los cinco tipos de la regla y cada conteo es el del tramo de Cruce", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const pares = [["falta", "faltan"], ["duplicada", "duplicadas"], ["mal", "diferencias"], ["revisar", "revisar"], ["sinqr", "sinqr"]] as const;
    const placas: Record<string, number> = {};
    for (const [material] of pares) placas[material] = Number((await page.locator(`#regla-zona .tramo[data-material="${material}"] .tramo-placa`).textContent()) ?? "0");
    await irA(page, "#/planilla");
    for (const [material, filtro] of pares) {
      await expect(page.locator(`#conteo-${filtro}`), `conteo de ${filtro}`).toHaveText(String(placas[material]));
      await page.locator(`#filtro-${filtro}`).check();
      await expect(page.locator("#cuerpo tr:visible"), `filas con «${filtro}»`).toHaveCount(placas[material] ?? 0);
    }
    expect(vigilancia.problemas).toEqual([]);
  });

  test("el salto de teclado lleva a la acción del día en pocas paradas", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await page.locator("#titulo-cruce").focus();
    let paradas = 0;
    while (paradas < 6) {
      await page.keyboard.press("Tab");
      paradas++;
      if ((await page.evaluate(() => document.activeElement?.id)) === "saltar-llamada") break;
    }
    expect(paradas, "paradas de Tab desde el título hasta el salto").toBeLessThanOrEqual(4);
    await expect(page.locator("#saltar-llamada")).toBeFocused();
    const caja = await page.locator("#saltar-llamada").boundingBox();
    expect(caja && caja.y >= 0 && caja.height > 0, "el salto se ve cuando tiene el foco").toBe(true);
    await page.keyboard.press("Enter");
    await expect(page.locator("#llamada-boton")).toBeFocused();
    expect(new URL(page.url()).hash, "el salto no cambia la dirección").toMatch(/^#\/cruce/);
  });

  test("el cajón dice «3 de 3 datos coinciden» y el desglose vacío no repite «desglose»", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=1");
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    await expect(page.locator(".regla-tres-texto")).toHaveText("3 de 3 datos coinciden");
    const resumenes = (await page.locator("#cajon summary").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
    expect(resumenes, "resumen del desglose vacío").toContain("Desglose · sin datos");
    expect(resumenes.join(" | ")).not.toContain("sin desglose");
  });

  test("HSTS en las cabeceras, sin cambiar la política de contenido", async ({ page }) => {
    const respuesta = await page.goto("/");
    const cabeceras = respuesta?.headers() ?? {};
    expect(cabeceras["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
    expect(cabeceras["content-security-policy"]).toContain("default-src 'none'");
  });
});
