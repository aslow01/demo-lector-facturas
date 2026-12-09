// Rutas (la especificación de la interfaz, 14.4.6): cada dirección muestra su lámina con su `h1` y su título; `#pagos` y `#planilla` (las de hoy) se reescriben; los parámetros inválidos se descartan en
// silencio; una dirección que no existe vuelve a la entrada con un aviso fijo; el foco va al `h1` al cambiar de lámina y atrás y adelante recorren las vistas.
import { cargarElEjemploCompleto, expect, irA, test, vigilar } from "./ayuda.ts";

const VISTAS = [
  { hash: "#/como-funciona", lamina: "lamina-como-funciona", h1: "Cómo funciona", titulo: "Cómo funciona · Lector y conciliador de facturas" },
  { hash: "#/carga", lamina: "lamina-carga", h1: "Carga del lote", titulo: "Carga · Lector y conciliador de facturas" },
  { hash: "#/cruce", lamina: "lamina-cruce", h1: "Cruce del lote", titulo: "Cruce · Lector y conciliador de facturas" },
  { hash: "#/planilla", lamina: "lamina-planilla", h1: "Planilla de comprobantes", titulo: "Planilla · Lector y conciliador de facturas" },
  { hash: "#/pagos", lamina: "panel-pagos", h1: "Conciliador de pagos", titulo: "Conciliador de pagos · Lector y conciliador de facturas" },
] as const;

test.describe("rutas", () => {
  for (const v of VISTAS) {
    test(`${v.hash} muestra su lámina, su título y solo un h1`, async ({ page }) => {
      const vigilancia = await vigilar(page);
      await page.goto(`/${v.hash}`);
      await expect(page.locator(`#${v.lamina}`)).toBeVisible();
      await expect(page.locator("h1:visible")).toHaveCount(1);
      await expect(page.locator("h1:visible")).toHaveText(v.h1);
      await expect(page).toHaveTitle(v.titulo);
      for (const otra of VISTAS) if (otra.lamina !== v.lamina) await expect(page.locator(`#${otra.lamina}`)).toBeHidden();
      // El destino actual del lateral y de la barra inferior lo dice con `aria-current`.
      const vista = v.hash.replace("#/", "");
      await expect(page.locator(`#lateral a[data-vista="${vista}"]`)).toHaveAttribute("aria-current", "page");
      await expect(page.locator(`#barra-inferior a[data-vista="${vista}"], #abrir-mas`).first()).toBeAttached();
      expect(vigilancia.problemas).toEqual([]);
    });
  }

  test("las direcciones de hoy, #pagos y #planilla, se reescriben sin agregar historial", async ({ page }) => {
    await page.goto("/#pagos");
    expect(new URL(page.url()).hash).toBe("#/pagos");
    await page.goto("/#planilla");
    expect(new URL(page.url()).hash).toBe("#/planilla");
  });

  test("sin datos la entrada es Carga; con datos, Cruce", async ({ page }) => {
    await page.goto("/#/");
    await expect(page.locator("#lamina-carga")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/carga");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/");
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/cruce");
  });

  test("una dirección que no existe vuelve a la entrada y lo dice con un texto fijo (sin repetir lo escrito)", async ({ page }) => {
    await page.goto("/#/<img src=x onerror=alert(1)>");
    await expect(page.locator("#lamina-carga")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/carga");
    await expect(page.locator("#aviso-efimero")).toHaveText("La dirección no existe: se muestra Carga.");
    expect(await page.locator("body").innerHTML()).not.toContain("onerror=alert");
  });

  test("los parámetros inválidos se descartan y la dirección se reescribe sin ellos", async ({ page }) => {
    await page.goto("/#/cruce?ver=zzz&fila=999&linea=abc&umbral=-5&escena=otra&q=hola");
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/cruce");
    // Un parámetro que vale en otra vista no vale en esta.
    await page.goto("/#/carga?q=hola&orden=fecha");
    expect(new URL(page.url()).hash).toBe("#/carga");
  });

  test("al cambiar de lámina el foco va a su título y al cambiar un filtro no se mueve", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/planilla");
    await expect(page.locator("#titulo-planilla-lamina")).toBeFocused();
    const radio = page.locator("#filtro-faltan");
    await radio.focus();
    await radio.check();
    expect(new URL(page.url()).hash).toBe("#/planilla?ver=faltan");
    await expect(radio).toBeFocused();
  });

  test("atrás y adelante recorren las vistas", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    await irA(page, "#/planilla");
    await irA(page, "#/pagos");
    await page.goBack();
    await expect(page.locator("#lamina-planilla")).toBeVisible();
    await page.goBack();
    await expect(page.locator("#lamina-cruce")).toBeVisible();
    await page.goForward();
    await expect(page.locator("#lamina-planilla")).toBeVisible();
  });

  test("los contadores del lateral dicen todo en su nombre accesible y se quedan en tinta", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('#lateral a[data-vista="cruce"]')).not.toHaveAttribute("aria-label", /.+/);
    await cargarElEjemploCompleto(page);
    await expect(page.locator('#lateral a[data-vista="cruce"]')).toHaveAttribute("aria-label", /^Cruce, \d+ no cierran$/);
    await expect(page.locator('#lateral a[data-vista="planilla"]')).toHaveAttribute("aria-label", /^Planilla, \d+ comprobantes$/);
    await expect(page.locator('#lateral a[data-vista="cruce"] .contador')).toHaveAttribute("aria-hidden", "true");
  });
});
