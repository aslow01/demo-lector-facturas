// «Apariencia» (la especificación de la interfaz, 14.4.5): el tema y «Sin animaciones» persisten al recargar, se mantienen iguales en el lateral y en la hoja «Más», y con «Sin animaciones» no queda ninguna
// animación corriendo. Las claves de guardado son `facturas:tema` y `facturas:sin-animaciones`. Todo se hace con los controles de la pantalla, como una persona.
import { cargarElEjemploCompleto, expect, irA, test } from "./ayuda.ts";

test.describe("preferencias", () => {
  test("el tema elegido persiste al recargar y se guarda con su clave", async ({ page }) => {
    await page.goto("/");
    await page.locator("#apariencia summary").click();
    await expect(page.locator('#lateral input[data-tema="automatico"]')).toBeChecked();
    await page.locator('#lateral input[data-tema="oscuro"]').check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-modo", "oscuro");
    expect(await page.evaluate(() => localStorage.getItem("facturas:tema"))).toBe("oscuro");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-modo", "oscuro");
    await page.locator("#apariencia summary").click();
    await expect(page.locator('#lateral input[data-tema="oscuro"]')).toBeChecked();
    // El color de la barra del navegador sigue al tema elegido (el de oscuro es el cianotipo).
    expect(await page.locator('meta[name="theme-color"]').evaluateAll((m) => m.map((x) => x.getAttribute("content")))).toEqual(["#0A2550", "#0A2550"]);
  });

  test("el tema claro fuerza el claro aunque el dispositivo sea oscuro", async ({ browser }) => {
    const contexto = await browser.newContext({ colorScheme: "dark", locale: "es-AR" });
    const page = await contexto.newPage();
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveAttribute("data-modo", /.+/);
    await page.locator("#apariencia summary").click();
    await page.locator('#lateral input[data-tema="claro"]').check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-modo", "claro");
    await contexto.close();
  });

  test("«Sin animaciones» persiste, se marca con aria-pressed y deja `document.getAnimations()` vacío al navegar", async ({ browser }) => {
    const contexto = await browser.newContext({ reducedMotion: "no-preference", locale: "es-AR", viewport: { width: 1280, height: 900 } });
    const page = await contexto.newPage();
    await page.goto("/");
    const boton = page.locator("#lateral button[data-mov]");
    await expect(boton).toHaveAttribute("aria-pressed", "false");
    // Los botones llevan `data-mov`, nunca `data-movimiento` (ese atributo es de <html>).
    expect(await page.locator("button[data-movimiento]").count()).toBe(0);
    await page.locator("#apariencia summary").click();
    await boton.click();
    await expect(boton).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-movimiento", "quieto");
    expect(await page.evaluate(() => localStorage.getItem("facturas:sin-animaciones"))).toBe("1");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-movimiento", "quieto");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/planilla");
    await irA(page, "#/pagos");
    await irA(page, "#/cruce");
    expect(await page.evaluate(() => document.getAnimations().length), "animaciones corriendo con «Sin animaciones»").toBe(0);
    // Con «Sin animaciones» la entrada de Cruce queda «quieta»: todo completo desde el primer cuadro.
    await expect(page.locator("#lamina-cruce")).toHaveAttribute("data-entrada", "quieta");
    await contexto.close();
  });

  test("la hoja «Más» tiene su propia Apariencia, igual a la del lateral, y vuelve el foco a «Más» al cerrarse", async ({ page }) => {
    // «Más» es de la barra inferior: existe por debajo de 64 rem (en escritorio su lugar es el pie del lateral).
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const mas = page.locator("#abrir-mas");
    await mas.click();
    const hoja = page.locator("#hoja-mas");
    await expect(hoja).toHaveAttribute("open", "");
    await expect(page.locator("#hoja-mas-titulo")).toBeFocused();
    await hoja.locator('input[data-tema="oscuro"]').check({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-modo", "oscuro");
    await expect(page.locator('#lateral input[data-tema="oscuro"]')).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(hoja).not.toHaveAttribute("open", "");
    await expect(mas).toBeFocused();
  });

  test("«Más» queda marcado como actual solo en Cómo funciona, y elegir un destino de la hoja la cierra", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("#abrir-mas")).not.toHaveAttribute("aria-current", /.+/);
    await page.locator("#abrir-mas").click();
    await page.locator("#mas-como-funciona").click();
    await expect(page.locator("#hoja-mas")).not.toHaveAttribute("open", "");
    await expect(page.locator("#lamina-como-funciona")).toBeVisible();
    await expect(page.locator("#abrir-mas")).toHaveAttribute("aria-current", "page");
  });
});
