// Anchos (la especificación de la interfaz, 14.10): ninguna lámina desborda en horizontal a 320, 768 y 1024 px, en claro y en oscuro, con el ejemplo cargado y con el cajón abierto. Es la puerta de T10, T11 y
// T13: mide el acabado de cada pieza; el marcado sin estilo de T9 no tiene por qué entrar en el ancho.
import { cargarElEjemploCompleto, desbordaEnHorizontal, expect, irA, test } from "./ayuda.ts";

const ANCHOS = [320, 768, 1024] as const;
const LAMINAS = ["#/carga", "#/cruce", "#/planilla", "#/pagos", "#/como-funciona"] as const;

for (const esquema of ["light", "dark"] as const) {
  for (const ancho of ANCHOS) {
    test(`sin desborde horizontal a ${ancho} px en ${esquema === "light" ? "claro" : "oscuro"}`, async ({ browser }) => {
      const contexto = await browser.newContext({ colorScheme: esquema, viewport: { width: ancho, height: 900 }, locale: "es-AR", reducedMotion: "reduce" });
      const page = await contexto.newPage();
      await page.goto("/");
      await cargarElEjemploCompleto(page);
      await irA(page, "#/pagos");
      await page.locator("#pagos-ejemplo").click();
      await expect(page.locator("#regla-saldo")).toBeVisible();
      const desbordan: string[] = [];
      for (const hash of LAMINAS) {
        await irA(page, hash);
        const d = await desbordaEnHorizontal(page);
        if (d.desborda) desbordan.push(`${hash} mide ${d.ancho} px`);
      }
      await irA(page, "#/cruce?fila=2");
      const conCajon = await desbordaEnHorizontal(page);
      if (conCajon.desborda) desbordan.push(`el cajón mide ${conCajon.ancho} px`);
      expect(desbordan, `láminas que desbordan a ${ancho} px`).toEqual([]);
      await contexto.close();
    });
  }
}
