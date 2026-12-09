// El cajón de la factura y del renglón (la especificación de la interfaz, 14.8): diálogo modal con trampa de foco, Escape y retorno del foco; una sola sección abierta; el veredicto no da una tranquilidad falsa.
import { cargarElEjemploCompleto, expect, irA, test, vigilar } from "./ayuda.ts";

test.describe("el cajón", () => {
  test("se abre desde un talón, lleva el foco al título, tiene una sola sección abierta y con Escape devuelve el foco al talón", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const talon = page.locator("#riel > a.talon").first();
    await talon.focus();
    await talon.press("Enter");
    const cajon = page.locator("#cajon");
    await expect(cajon).toHaveAttribute("open", "");
    await expect(page.locator("#cajon-titulo")).toBeFocused();
    await expect(page.locator("#cajon-codigo")).toHaveText(/^FA-02 · Factura \d+ de 21$/);
    expect(new URL(page.url()).hash).toMatch(/^#\/cruce\?fila=\d+$/);
    // Una sola sección abierta (la que tiene algo que decidir), o ninguna si no hay nada que decidir.
    expect(await page.locator("#cajon details.cajon-seccion[open]").count()).toBeLessThanOrEqual(1);
    await expect(page.locator("#cajon .veredicto")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cajon).not.toHaveAttribute("open", "");
    await expect(talon).toBeFocused();
    expect(new URL(page.url()).hash).toBe("#/cruce");
    expect(vigilancia.problemas).toEqual([]);
  });

  test("tiene trampa de foco: con Tab nunca sale del cajón", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await page.locator("#riel > a.talon").first().click();
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      // Con un diálogo modal el resto de la página es inerte: el foco puede pasar un instante por el navegador (`body`), nunca por un elemento de afuera.
      expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("#cajon") != null), `foco fuera del cajón después de ${i + 1} Tab`).toBe(true);
    }
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("#cajon") != null)).toBe(true);
    }
  });

  test("una factura que cierra pero tiene observaciones del control dice las dos cosas en una frase y abre el control", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=15");
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    const v = page.locator("#cajon .veredicto");
    await expect(v).toHaveText(/^Cierra, con \d+ (error|errores|aviso|avisos) de control$/);
    await expect(v).toHaveAttribute("data-observaciones", /^(error|aviso)$/);
    await expect(page.locator('#cajon details[data-seccion="control"]')).toHaveAttribute("open", "");
    // El aviso con qué hacer no se dibuja con veredicto compuesto.
    await expect(page.locator("#cajon .cajon-aviso")).toHaveCount(0);
  });

  test("una factura mal cargada abre el cotejo y marca solo lo distinto", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=2");
    await expect(page.locator("#cajon .veredicto")).toHaveText("Otro importe");
    await expect(page.locator('#cajon details[data-seccion="cotejo"]')).toHaveAttribute("open", "");
    await expect(page.locator("#cajon tr[data-distinto] th")).toHaveText(["Importe"]);
    await expect(page.locator("#cajon .cajon-aviso")).toContainText("Dé de baja la carga en el sistema");
  });

  test("una factura sin QR abre «Editar los datos» con el formulario de la Planilla", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=11");
    await expect(page.locator("#cajon .veredicto")).toHaveText("Sin QR");
    await expect(page.locator('#cajon details[data-seccion="editar"]')).toHaveAttribute("open", "");
    await expect(page.locator("#cajon").getByLabel("Importe", { exact: true })).toBeVisible();
    // Abrir el cajón cierra la edición en línea de esa fila en la Planilla: nunca hay dos formularios.
    await irA(page, "#/planilla");
    await expect(page.locator("#cajon")).not.toHaveAttribute("open", "");
    await expect(page.locator("#cuerpo .fila-edicion")).toHaveCount(0);
  });

  test("la dirección de una fila que no existe no abre nada y se corrige", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?fila=999");
    await expect(page.locator("#cajon")).not.toHaveAttribute("open", "");
    expect(new URL(page.url()).hash).toBe("#/cruce");
  });

  test("el cajón del renglón del sistema dice si cruza con una factura, si está cargado dos veces o si no se recibió", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/cruce?ver=abiertas");
    await page.locator("#cuerpo-cruce a.linea-sistema").first().click();
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    await expect(page.locator("#cajon-codigo")).toHaveText(/^FA-02 · Línea \d+ del registro$/);
    await expect(page.locator("#cajon .cajon-aviso")).toContainText(/Cruza con la factura \d+/);
    await page.keyboard.press("Escape");
    await irA(page, "#/cruce?ver=sistema");
    await page.locator("#cuerpo-cruce a.linea-sistema").first().click();
    await expect(page.locator("#cajon .cajon-estado .etiqueta-estado")).toHaveText(/^(No recibida|Cargada dos veces en el sistema)$/);
  });
});
