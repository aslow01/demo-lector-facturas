// El oscuro (cianotipo) con axe (la especificación de la interfaz, 14.3 y 14.15): sin violaciones a 1280 y a 360 px, en las cinco láminas, con el cajón abierto y con un campo con error. Es la puerta de T10,
// T11 y T13: mide el acabado, no solo el marcado. Lo que hoy falle por falta de hoja de estilos queda en `PENDIENTES` con su motivo (nunca se baja el listón en silencio).
import { cargarElEjemploCompleto, expect, irA, test, violacionesDeAxe, violacionesDeCsp } from "./ayuda.ts";
import type { Browser, Page } from "@playwright/test";

async function enOscuro(browser: Browser, ancho: number, alto: number): Promise<Page> {
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: ancho, height: alto }, locale: "es-AR", reducedMotion: "reduce" });
  return contexto.newPage();
}

for (const [ancho, alto] of [[1280, 900], [360, 800]] as const) {
  test.describe(`oscuro a ${ancho} px`, () => {
    test("las cinco láminas, con el ejemplo cargado, sin violaciones de axe", async ({ browser }) => {
      // T13 arregló el contraste de Carga (papel continuo, objetos y placa de la lectora); Carga, Planilla y Cómo funciona se miden también en `pantallas-t13.spec.ts`.
      // T16 arregló el nombre accesible de los talones de Cruce (`label-content-name-mismatch`): ahora empieza con todo su texto visible.
      const page = await enOscuro(browser, ancho, alto);
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await page.locator("#pagos-ejemplo").evaluate((b) => (b as HTMLButtonElement).click()).catch(() => undefined);
      for (const hash of ["#/carga", "#/cruce", "#/planilla", "#/pagos", "#/como-funciona"]) {
        await irA(page, hash);
        expect(await violacionesDeAxe(page), `axe en ${hash}`).toEqual([]);
      }
      expect(await violacionesDeCsp(page)).toEqual([]);
      await page.context().close();
    });

    test("con el cajón abierto (factura que cierra con observaciones y factura sin QR con un campo con error)", async ({ browser }) => {
      const page = await enOscuro(browser, ancho, alto);
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/cruce?fila=15");
      await expect(page.locator("#cajon")).toHaveAttribute("open", "");
      expect(await violacionesDeAxe(page), "axe con el cajón de la factura 15 abierto").toEqual([]);
      await page.keyboard.press("Escape");
      await irA(page, "#/cruce?fila=11");
      const importe = page.locator("#cajon").getByLabel("Importe", { exact: true });
      await importe.fill("esto no es un importe");
      await importe.blur();
      await expect(page.locator("#cajon .error-campo:not([hidden])")).toHaveCount(1);
      expect(await violacionesDeAxe(page), "axe con un campo con error").toEqual([]);
      await page.context().close();
    });
  });
}
