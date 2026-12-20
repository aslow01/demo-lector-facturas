// Ayudas de las pruebas de punta a punta: vigilar la consola y la política de contenido, medir el desborde y pasar axe.
// Adaptadas de `e2e/ayuda.ts` de la flota. Aquí también vive el `test` de la demo, que le prohíbe a cada prueba salir a la red de afuera.
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Download, type Page } from "@playwright/test";
import { cuitFicticio } from "../src/ejemplos.ts";
import { armarUrlQr } from "../src/qr-arca.ts";

declare global {
  interface Window {
    /** Lo que el navegador avisó con `securitypolicyviolation` (la política de contenido bloqueó algo). */
    __violacionesCsp?: string[];
  }
}

/**
 * `test` de las pruebas: igual al de Playwright, más una guarda que hace que ninguna prueba dependa de la red de afuera.
 * La demo no pide nada a otros sitios (la política de contenido lo prohíbe): todo se sirve desde `dist/`. Si algún día algo intenta salir,
 * la prueba lo corta y falla diciendo adónde, en lugar de pasar o fallar según haya internet.
 */
export const test = base.extend<{ sinRedExterna: void }>({
  sinRedExterna: [
    async ({ context, baseURL }, usar) => {
      const origen = new URL(baseURL ?? "http://127.0.0.1").origin;
      const intentos: string[] = [];
      await context.route(
        (url) => /^https?:$/.test(url.protocol) && url.origin !== origen,
        async (ruta) => {
          intentos.push(ruta.request().url());
          await ruta.abort("blockedbyclient");
        },
      );
      await usar();
      expect(intentos, "pedidos a la red de afuera (la demo no tiene que pedir nada fuera de su propio sitio)").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export interface Vigilancia {
  /** Todo lo que no tendría que haber pasado, con el nombre de lo que fue. Vacío si la pantalla cargó limpia. */
  problemas: string[];
  /** Las direcciones que la página pidió (de su propio sitio), en orden. */
  pedidos: string[];
}

/** Empieza a escuchar antes de cargar nada: errores y avisos de la consola, errores de la página, pedidos que fallan o dan error, y violaciones de la política de contenido. */
export async function vigilar(page: Page): Promise<Vigilancia> {
  const problemas: string[] = [];
  const pedidos: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problemas.push(`consola (${m.type()}): ${m.text()}`);
  });
  page.on("pageerror", (e) => problemas.push(`error de la página: ${e.message}`));
  page.on("requestfailed", (r) => problemas.push(`pedido fallido: ${r.url()} (${r.failure()?.errorText ?? "sin detalle"})`));
  page.on("request", (r) => pedidos.push(new URL(r.url()).pathname));
  page.on("response", (r) => {
    if (r.status() >= 400) problemas.push(`respuesta ${r.status()}: ${r.url()}`);
  });
  await page.addInitScript(() => {
    window.__violacionesCsp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__violacionesCsp?.push(`${e.violatedDirective}: ${e.blockedURI || "(en línea)"}`);
    });
  });
  return { problemas, pedidos };
}

/** Las violaciones de la política de contenido que el navegador avisó hasta ahora. */
export async function violacionesDeCsp(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__violacionesCsp ?? []);
}

/** `true` si la página es más ancha que la ventana (aparecería una barra de desplazamiento horizontal). */
export async function desbordaEnHorizontal(page: Page): Promise<{ desborda: boolean; ancho: number; ventana: number }> {
  return page.evaluate(() => {
    const ancho = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    return { desborda: ancho > window.innerWidth, ancho, ventana: window.innerWidth };
  });
}

/** Pasa axe con las etiquetas de WCAG 2.2 AA (más las de mejores prácticas) y devuelve un resumen legible de lo que encontró. */
export async function violacionesDeAxe(page: Page): Promise<string[]> {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  return r.violations.map((v) => `${v.id} (${v.impact ?? "sin impacto"}): ${v.help}. Elementos: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

/**
 * Espera a que las tres tipografías de la casa estén cargadas. Las medidas de la maqueta (presupuesto vertical del celular) valen con ellas: mientras llegan (`font-display: swap`) la página
 * se dibuja con la de respaldo, más ancha, y un texto puede ganar un renglón. Medir antes de que carguen hace la prueba depender de la velocidad de la máquina (en el CI de GitHub fallaba a 360 × 800).
 * Si alguna no carga, falla con el nombre de la tipografía en vez de medir un diseño que no es el de la entrega.
 */
export async function esperarLasFuentes(page: Page): Promise<void> {
  const estado = await page.evaluate(async () => {
    await Promise.all([document.fonts.load('400 14px "Schibsted Grotesk"'), document.fonts.load('700 14px "Bricolage Grotesque"'), document.fonts.load('600 12px "Red Hat Mono"')]);
    await document.fonts.ready;
    return [...document.fonts].filter((f) => !f.family.endsWith("Ajustada") && f.status === "error").map((f) => f.family);
  });
  expect(estado, "tipografías que no cargaron").toEqual([]);
}

/** Espera a que la pantalla esté dibujada: el `h1` visible (cada pestaña tiene el suyo: hay uno solo a la vista) y las fuentes (hoy las del sistema; con el rediseño, las tres de la casa). */
export async function esperarPantalla(page: Page): Promise<void> {
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
}

/** Lo que cada prueba de pantalla comprueba, en el orden en que se lo explica la persona que la lee: consola, política de contenido, axe a 1280 px, desborde y axe a 360 px. */
export async function comprobarLimpia(page: Page, vigilancia: Vigilancia): Promise<void> {
  await esperarPantalla(page);
  expect(vigilancia.problemas, "consola, pedidos y errores").toEqual([]);
  expect(await violacionesDeCsp(page), "violaciones de la política de contenido").toEqual([]);
  expect(await violacionesDeAxe(page), "axe a 1280 px").toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  await esperarPantalla(page);
  const d = await desbordaEnHorizontal(page);
  expect(d.desborda, `desborde horizontal a 360 px (la página mide ${d.ancho} px)`).toBe(false);
  expect(await violacionesDeAxe(page), "axe a 360 px").toEqual([]);
  expect(vigilancia.problemas, "consola, pedidos y errores (después de achicar)").toEqual([]);
  expect(await violacionesDeCsp(page), "violaciones de la política de contenido (después de achicar)").toEqual([]);
}

/** El texto de un archivo descargado (UTF-8, sin la marca de orden de bytes del principio). Sin @types/node: el flujo se lee como lo que es, un iterable de bytes. */
export async function leerDescarga(descarga: Download): Promise<string> {
  const flujo = (await descarga.createReadStream()) as unknown as AsyncIterable<Uint8Array>;
  const trozos: Uint8Array[] = [];
  for await (const t of flujo) trozos.push(t);
  const bytes = new Uint8Array(trozos.reduce((suma, t) => suma + t.length, 0));
  let posicion = 0;
  for (const t of trozos) {
    bytes.set(t, posicion);
    posicion += t.length;
  }
  return new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
}

/** Va a una dirección de la aplicación SIN recargar (los datos cargados quedan): cambia el `hash`, que es lo que hace un enlace del lateral. */
export async function irA(page: Page, hash: string): Promise<void> {
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await expect(page.locator("h1:visible")).toHaveCount(1);
}

/** Carga el ejemplo completo desde Carga («Ver un ejemplo completo») y espera a estar en Cruce con la regla dibujada. */
export async function cargarElEjemploCompleto(page: Page): Promise<void> {
  await page.locator("#ejemplo-completo").click();
  await expect(page.locator("#lamina-cruce")).toBeVisible();
  await expect(page.locator("#regla")).toHaveAttribute("data-estado", /medida|conciliado/);
}

/** El CUIT ficticio número `i` (válido: con su dígito verificador). Las empresas son inventadas. */
export function cuitDelLote(i: number): string {
  return cuitFicticio("30", 99100000 + i);
}

/**
 * Un lote grande y ficticio: `n` facturas B de pesos (importes distintos) y un registro del sistema que trae las primeras `cierran` tal cual. Las otras quedan «falta cargar».
 * Se pega por las direcciones del QR y por el CSV del registro, como lo haría una persona (nada se inyecta al estado de la página).
 */
export async function cargarUnLote(page: Page, n: number, cierran: number): Promise<void> {
  const urls = Array.from({ length: n }, (_, i) =>
    armarUrlQr({ ver: 1, fecha: "2026-10-05", cuit: Number(cuitDelLote(i)), ptoVta: 1, tipoCmp: 6, nroCmp: 1000 + i, importe: 1000 + i, moneda: "PES", ctz: 1, tipoCodAut: "E", codAut: 70000000000000 + i }),
  );
  await page.locator("#lamina-carga details.desplegable summary", { hasText: "Pegar direcciones" }).click();
  await page.locator("#url-qr").fill(urls.join("\n"));
  await page.getByRole("button", { name: "Agregar direcciones" }).click();
  await expect(page.locator("#conteo-todas")).toHaveText(String(n), { timeout: 20_000 });
  const filas = ["cuit;tipo;punto de venta;numero;importe", ...Array.from({ length: cierran }, (_, i) => `${cuitDelLote(i)};6;1;${1000 + i};${1000 + i},00`)];
  // Sin @types/node no hay `Buffer`: el archivo se arma en la página (como lo haría el selector de archivos) y se dispara su `change`.
  await page.locator("#archivo-registro").evaluate((entrada, texto) => {
    const datos = new DataTransfer();
    datos.items.add(new File([texto], "registro.csv", { type: "text/csv" }));
    (entrada as HTMLInputElement).files = datos.files;
    entrada.dispatchEvent(new Event("change", { bubbles: true }));
  }, filas.join("\n"));
  await expect(page.locator("#meta-registro")).not.toHaveText("Opcional");
}

const ENTORNO = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

/**
 * Las pruebas que miden el ACABADO (axe en oscuro, anchos, presupuesto vertical) son la puerta de T10, T11 y T13: con el marcado sin estilo de T9 fallan por lo que todavía no está vestido
 * (objetivos de 24 px, desborde de piezas sin hoja de estilos, contraste de objetos). Se saltan por defecto y se corren con `E2E_ACABADO=1 npm run e2e`; cada tanda de maquetación las enciende
 * (borrando esta llamada de su archivo) cuando termina. El motivo queda escrito en cada una.
 */
export function pendienteDelAcabado(motivo: string): void {
  test.fixme(ENTORNO["E2E_ACABADO"] !== "1", `pendiente del acabado (T10, T11 y T13): ${motivo}. Se corre con E2E_ACABADO=1.`);
}
