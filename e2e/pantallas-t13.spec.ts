// Carga, Planilla y Cómo funciona con sus estados (la especificación de la interfaz, 14.10.1, 14.10.2 y 14.10.4; T13): sin violaciones de axe y sin desborde horizontal, en claro y en oscuro, a 320, 768, 1024 y 1280 px (390 y 1440 se miran en las capturas).
// Cada estado de la lista de control que se puede armar sin un archivo propio se arma como lo haría una persona (botones de ejemplo, direcciones pegadas, un CSV ilegible); el resto de los anchos lo mira
// `anchos.spec.ts`. Una prueba por lámina y por ancho: así un fallo dice dónde está y ninguna se acerca al tiempo máximo.
import { cargarElEjemploCompleto, desbordaEnHorizontal, expect, irA, test, violacionesDeAxe, violacionesDeCsp, vigilar } from "./ayuda.ts";
import type { Browser, Page } from "@playwright/test";

const ANCHOS = [320, 768, 1024, 1280] as const;

async function comprobar(page: Page, estado: string, problemas: string[]): Promise<void> {
  const d = await desbordaEnHorizontal(page);
  if (d.desborda) problemas.push(`${estado}: desborda (${d.ancho} px en ${d.ventana})`);
  for (const v of await violacionesDeAxe(page)) problemas.push(`${estado}: ${v}`);
}

async function abrir(browser: Browser, esquema: "light" | "dark", ancho: number) {
  const contexto = await browser.newContext({ colorScheme: esquema, viewport: { width: ancho, height: 900 }, locale: "es-AR", reducedMotion: "reduce" });
  const page = await contexto.newPage();
  const vigilancia = await vigilar(page);
  return { contexto, page, vigilancia, problemas: [] as string[] };
}

for (const esquema of ["light", "dark"] as const) {
  const modo = esquema === "light" ? "claro" : "oscuro";
  for (const ancho of ANCHOS) {
    test.describe(`${ancho} px en ${modo}`, () => {
      test.setTimeout(120_000);

      test("Carga: vacía, con errores y con el ejemplo", async ({ browser }) => {
        const { contexto, page, vigilancia, problemas } = await abrir(browser, esquema, ancho);
        await page.goto("/#/carga");
        await expect(page.locator("#lamina-carga")).toBeVisible();
        await comprobar(page, "carga vacía", problemas);

        await page.locator("#lamina-carga details.desplegable summary", { hasText: "Pegar direcciones" }).click();
        await page.locator("#url-qr").fill("esto no es una dirección del QR");
        await page.getByRole("button", { name: "Agregar direcciones" }).click();
        await expect(page.locator("#mensajes")).not.toBeEmpty();
        await comprobar(page, "carga con una dirección inválida", problemas);

        await page.locator("#archivo-registro").evaluate((entrada) => {
          const datos = new DataTransfer();
          datos.items.add(new File(["esto no tiene encabezados\nni columnas"], "registro.csv", { type: "text/csv" }));
          (entrada as HTMLInputElement).files = datos.files;
          entrada.dispatchEvent(new Event("change", { bubbles: true }));
        });
        await expect(page.locator("#mensajes-registro")).not.toBeEmpty();
        await comprobar(page, "carga con un CSV ilegible", problemas);

        await page.goto("about:blank");
        await page.goto("/");
        await cargarElEjemploCompleto(page);
        await irA(page, "#/carga");
        await expect(page.locator("#fichero button").first()).toBeVisible();
        await comprobar(page, "carga con el ejemplo", problemas);
        await irA(page, "#/carga?fila=11");
        await comprobar(page, "carga con una factura sin QR", problemas);
        await irA(page, "#/carga?fila=9");
        await comprobar(page, "carga con una factura para revisar", problemas);

        expect(problemas, "violaciones de axe y desbordes").toEqual([]);
        expect(vigilancia.problemas, "consola, pedidos y errores").toEqual([]);
        expect(await violacionesDeCsp(page)).toEqual([]);
        await contexto.close();
      });

      test("Planilla: vacía, con el ejemplo, en edición y sin resultados", async ({ browser }) => {
        const { contexto, page, vigilancia, problemas } = await abrir(browser, esquema, ancho);
        await page.goto("/#/planilla");
        await expect(page.locator("#planilla-vacia")).toBeVisible();
        await comprobar(page, "planilla vacía", problemas);

        await page.goto("about:blank");
        await page.goto("/");
        await cargarElEjemploCompleto(page);
        await irA(page, "#/planilla");
        await expect(page.locator("#cuerpo tr").first()).toBeVisible();
        await comprobar(page, "planilla con el ejemplo", problemas);
        await page.locator("#control-filtrar").click();
        await comprobar(page, "planilla con «Ver solo estos»", problemas);
        await page.locator("#control-filtrar").click();
        await page.locator("#cuerpo tr").nth(1).getByRole("button", { name: /Editar/ }).click();
        await comprobar(page, "planilla con una fila en edición", problemas);
        const importe = page.locator("#cuerpo").getByLabel("Importe", { exact: true }).first();
        await importe.fill("esto no es un importe");
        await importe.blur();
        await expect(page.locator("#cuerpo .error-campo:not([hidden])")).toHaveCount(1);
        await comprobar(page, "planilla con un campo con error", problemas);
        await irA(page, "#/planilla?q=zzzzzz");
        await expect(page.locator("#planilla-sin-resultados")).toBeVisible();
        await comprobar(page, "planilla sin resultados de búsqueda", problemas);

        expect(problemas, "violaciones de axe y desbordes").toEqual([]);
        expect(vigilancia.problemas, "consola, pedidos y errores").toEqual([]);
        expect(await violacionesDeCsp(page)).toEqual([]);
        await contexto.close();
      });

      test("Cómo funciona: pasos y preguntas", async ({ browser }) => {
        const { contexto, page, vigilancia, problemas } = await abrir(browser, esquema, ancho);
        await page.goto("/#/como-funciona");
        await expect(page.locator("#lamina-como-funciona")).toBeVisible();
        await comprobar(page, "guía, pasos", problemas);
        await page.locator("#guia-tab-preguntas").click();
        await page.locator("#guia-panel-preguntas details").nth(1).locator("summary").click();
        await comprobar(page, "guía, preguntas", problemas);

        expect(problemas, "violaciones de axe y desbordes").toEqual([]);
        expect(vigilancia.problemas, "consola, pedidos y errores").toEqual([]);
        expect(await violacionesDeCsp(page)).toEqual([]);
        await contexto.close();
      });
    });
  }
}
