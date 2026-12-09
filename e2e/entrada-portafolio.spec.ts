// Entrada desde el portafolio: `/?ejemplo=1` abre Cruce con el lote de ejemplo ya cargado. Sin el parámetro, la página arranca como siempre. Todo con datos ficticios.
import { desbordaEnHorizontal, esperarPantalla, expect, irA, test, vigilar, violacionesDeAxe, violacionesDeCsp } from "./ayuda.ts";

test.describe("entrada desde el portafolio (?ejemplo=1)", () => {
  test("abre Cruce con el ejemplo cargado y deja la dirección limpia, con una sola entrada de historial", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/?ejemplo=1");
    await esperarPantalla(page);
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
    const url = new URL(page.url());
    expect(url.search, "la consulta se quita").toBe("");
    expect(url.hash).toBe("#/cruce");
    // El foco no se roba y el estado se anuncia.
    await expect(page.locator("#aviso-efimero")).toHaveText("Se cargó el ejemplo completo.");
    // Los contadores del menú ya tienen datos (el marco existía cuando se cargó).
    await expect(page.locator("a[data-vista='cruce'] .contador").first()).toBeVisible();
    expect(await violacionesDeCsp(page)).toEqual([]);
    expect(vigilancia.problemas).toEqual([]);
    // Una sola entrada de historial propia: «Atrás» sale de la demo (a la página en blanco de la que partió la prueba), no a una copia con `?ejemplo=1`.
    await page.goBack();
    expect(page.url()).toBe("about:blank");
  });

  test("Atrás desde otra lámina vuelve a Cruce sin recargar el ejemplo ni la consulta", async ({ page }) => {
    await page.goto("/?ejemplo=1");
    await esperarPantalla(page);
    await irA(page, "#/planilla");
    await page.goBack();
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    expect(new URL(page.url()).search).toBe("");
  });

  test("respeta una vista pedida por dirección y carga igual el ejemplo", async ({ page }) => {
    await page.goto("/?ejemplo=1#/planilla");
    await esperarPantalla(page);
    await expect(page.locator("#lamina-planilla")).toBeVisible();
    await expect(page.locator("#conteo-todas")).not.toHaveText("0");
  });

  test("accesible a 1440 y a 360 px, sin desborde", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/?ejemplo=1");
    await esperarPantalla(page);
    expect((await desbordaEnHorizontal(page)).desborda, "desborde a 1440 px").toBe(false);
    expect(await violacionesDeAxe(page), "axe a 1440 px").toEqual([]);
    await page.setViewportSize({ width: 360, height: 740 });
    await esperarPantalla(page);
    expect((await desbordaEnHorizontal(page)).desborda, "desborde a 360 px").toBe(false);
    expect(await violacionesDeAxe(page), "axe a 360 px").toEqual([]);
  });

  test("sin el parámetro, o con un valor que no es «1», la página arranca en Carga como siempre", async ({ page }) => {
    for (const ruta of ["/", "/?ejemplo=0", "/?ejemplo=si", "/?ejemplos=1"]) {
      await page.goto(ruta);
      await esperarPantalla(page);
      await expect(page.locator("#lamina-carga"), ruta).toBeVisible();
      expect(new URL(page.url()).hash, ruta).toBe("#/carga");
    }
  });
});
