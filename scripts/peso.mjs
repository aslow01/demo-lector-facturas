// Control del peso de `dist/` (después de `npm run build`). Uso: npm run peso
// Adaptado de `scripts/peso-js.mjs` de la flota (demo-control-flota, etapa «Pie de rey»): mismo método, topes de esta demo.
// Mide siempre igual: gzip de `node:zlib` en nivel 9 (sobre el archivo tal como lo sirve Pages). No coincide con lo que imprime `vite build`: la cifra de este script manda.
//   - JS inicial = el script de entrada y los `modulepreload` locales de `dist/index.html`. Falla (código 1) si pasa TOPE_JS_INICIAL.
//   - CSS = todas las hojas `.css` de `dist/` (la demo sirve una sola). Falla si pasa TOPE_CSS y avisa desde AVISO_CSS.
//   - Fuentes = los archivos de tipografía de `dist/`, por su tamaño en disco (un `.woff2` ya viene comprimido). Falla si pasa TOPE_FUENTES.
//   - Diferidos = pdf.js y el trabajador del QR: se bajan solo al leer un PDF o un QR. No fallan; avisan si se alejan más de un 1 % de su medida de referencia.
//     (El trabajador de pdf.js, `pdf.worker.min-*.mjs`, es de la propia librería y no se mide acá.)
//   - En GitHub Actions los avisos salen como anotaciones `::warning::` y la medición se agrega al resumen de la corrida.
// Los topes son los de la tabla «Presupuesto de peso» de la etapa. Referencias de los diferidos: `dist` de `e05b005`, medido con este script (28/11/2026).
// Ojo: las cifras del plan (JS inicial 44.547 B, pdf.js 131.576 B, QR 46.024 B) se midieron con `GZipStream` de .NET y son ~1,2 kB menores que las de este script (45.768 B, 132.001 B, 46.872 B).
import { appendFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

/** Tope del JS inicial, en bytes con gzip nivel 9 (kB = 1.000 B). Falla. */
export const TOPE_JS_INICIAL = 60_000;
/** Tope del CSS de `dist/`, en bytes con gzip nivel 9. Falla. */
export const TOPE_CSS = 36_000;
/** Aviso (no falla) del CSS: quedan 4 kB hasta el tope. */
export const AVISO_CSS = 32_000;
/** Tope de las fuentes, en bytes de archivo: las tres tipografías de la casa pesan 200.712 B. Falla. */
export const TOPE_FUENTES = 205_000;
/** Cuánto puede alejarse un diferido de su referencia antes de avisar (1 %). */
export const TOLERANCIA_DIFERIDO = 0.01;
/** Los trozos que se bajan después de abrir la demo. `referencia`: bytes con gzip nivel 9 medidos el 28/11/2026. */
export const DIFERIDOS = [
  { nombre: "pdf.js", patron: /^assets\/pdf-[^/]+\.js$/, referencia: 132_001 },
  { nombre: "trabajador del QR", patron: /^assets\/qr-worker-[^/]+\.js$/, referencia: 46_872 },
];

/** Tamaño con gzip, siempre nivel 9. */
export function gzipBytes(contenido) {
  return gzipSync(contenido, { level: 9 }).length;
}

/** Rutas (relativas a `dist/`, sin barra inicial) de lo local que el HTML carga de entrada, en las etiquetas que acepta `filtro`. */
function localesDelHtml(html, etiquetas, filtro, atributo, extension) {
  const rutas = [];
  for (const etiqueta of html.match(etiquetas) ?? []) {
    if (!filtro(etiqueta)) continue;
    const ruta = new RegExp(`\\b${atributo}=["']([^"']+)["']`, "i").exec(etiqueta)?.[1];
    if (ruta === undefined || !ruta.startsWith("/") || ruta.startsWith("//") || !ruta.endsWith(extension)) continue;
    const limpia = ruta.slice(1);
    if (!rutas.includes(limpia)) rutas.push(limpia);
  }
  return rutas;
}

/** JS de entrada: `<script src>` y `<link rel="modulepreload" href>` locales. */
export function jsDeLaCargaInicial(html) {
  const rutas = [];
  for (const etiqueta of html.match(/<(?:script|link)\b[^>]*>/gi) ?? []) {
    const esScript = /^<script\b/i.test(etiqueta);
    if (!esScript && !/\brel=["']modulepreload["']/i.test(etiqueta)) continue;
    for (const r of localesDelHtml(etiqueta, /.+/s, () => true, esScript ? "src" : "href", ".js")) if (!rutas.includes(r)) rutas.push(r);
  }
  return rutas;
}

/** Hojas de estilo locales: `<link rel="stylesheet" href>`. */
export function cssDeLaCargaInicial(html) {
  return localesDelHtml(html, /<link\b[^>]*>/gi, (e) => /\brel=["']stylesheet["']/i.test(e), "href", ".css");
}

/** `true` si la ruta es de un archivo de tipografía (`.woff2`, `.woff`, `.ttf` u `.otf`). */
export function esUnaFuente(ruta) {
  return /\.(?:woff2?|ttf|otf)$/i.test(ruta);
}

/** `archivos`: `[{ ruta, gzip }]` de todos los JS de `dist/`. Devuelve un diferido por cada entrada de `DIFERIDOS`; si no está, `ruta` es `null`. */
export function clasificarDiferidos(archivos) {
  return DIFERIDOS.map((d) => {
    const a = archivos.find((x) => d.patron.test(x.ruta));
    return { nombre: d.nombre, ruta: a?.ruta ?? null, gzip: a?.gzip ?? 0, referencia: d.referencia };
  });
}

/** Decide si el control pasa (`ok`), qué falló y qué solo avisa. Las medidas de `diferidos` solo avisan. */
export function evaluarPeso({ jsInicial, css, fuentes, diferidos }) {
  const fallas = [];
  const avisos = [];
  if (jsInicial > TOPE_JS_INICIAL) fallas.push(`el JS inicial (${jsInicial} B) pasa el tope de ${TOPE_JS_INICIAL} B.`);
  if (css > TOPE_CSS) fallas.push(`el CSS (${css} B) pasa el tope de ${TOPE_CSS} B.`);
  else if (css > AVISO_CSS) avisos.push(`El CSS (${css} B) pasa el aviso de ${AVISO_CSS} B: el tope es de ${TOPE_CSS} B.`);
  if (fuentes > TOPE_FUENTES) fallas.push(`las fuentes (${fuentes} B) pasan el tope de ${TOPE_FUENTES} B.`);
  for (const d of diferidos) {
    if (d.ruta === null) avisos.push(`El diferido ${d.nombre} no se encontró en dist/assets: ¿cambió el nombre del archivo?`);
    else if (Math.abs(d.gzip - d.referencia) > d.referencia * TOLERANCIA_DIFERIDO) {
      avisos.push(`El diferido ${d.nombre} (${d.gzip} B) se aleja más de un ${TOLERANCIA_DIFERIDO * 100} % de su referencia (${d.referencia} B).`);
    }
  }
  return { ok: fallas.length === 0, fallas, avisos };
}

/** Cómo se muestra un aviso: en GitHub Actions, como anotación `::warning::` (una sola línea, con los saltos y el `%` escapados); en local, como texto. */
export function lineaDeAviso(texto, enActions) {
  if (enActions) return `::warning title=Peso de dist::${texto.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`;
  return `AVISO: ${texto}`;
}

/** Tabla en Markdown para el resumen de la corrida (`$GITHUB_STEP_SUMMARY`). */
export function resumenEnMarkdown(medida, avisos) {
  const n = (bytes) => `${bytes.toLocaleString("es-AR")} B`;
  const fila = (nombre, bytes, tope) => `| ${nombre} | ${n(bytes)} | ${tope} |`;
  return [
    "### Peso de dist (gzip nivel 9; fuentes por tamaño de archivo)",
    "",
    "| Medida | Pesa | Tope |",
    "| --- | ---: | --- |",
    fila("JS inicial", medida.jsInicial, `${n(TOPE_JS_INICIAL)} (falla)`),
    fila("CSS", medida.css, `${n(TOPE_CSS)} (falla); aviso desde ${n(AVISO_CSS)}`),
    fila("Fuentes", medida.fuentes, `${n(TOPE_FUENTES)} (falla)`),
    ...medida.diferidos.map((d) => fila(`${d.nombre} (diferido)`, d.gzip, `aviso si se aleja un ${TOLERANCIA_DIFERIDO * 100} % de ${n(d.referencia)}`)),
    "",
    ...(avisos.length === 0 ? ["Sin avisos."] : avisos.map((a) => `- AVISO: ${a}`)),
    "",
  ].join("\n");
}

/** Todos los archivos de `carpeta` y de sus subcarpetas, con la ruta relativa a `carpeta` (con `/`). */
function archivosDe(carpeta, prefijo = "") {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivosDe(join(carpeta, e.name), `${prefijo}${e.name}/`) : [`${prefijo}${e.name}`],
  );
}

function main() {
  const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
  let html;
  try {
    html = readFileSync(join(dist, "index.html"), "utf8");
  } catch {
    throw new Error("No se encontró dist/index.html (¿falta `npm run build`?).");
  }
  // Todo `dist/` y no solo `assets/`: un archivo dejado en `public/` también viaja.
  const enDist = archivosDe(dist);
  const js = enDist.filter((r) => r.endsWith(".js")).map((ruta) => ({ ruta, gzip: gzipBytes(readFileSync(join(dist, ruta))) }));
  const iniciales = jsDeLaCargaInicial(html);
  if (iniciales.length === 0) throw new Error("No se encontró la carga inicial en dist/index.html (¿falta `npm run build`?).");
  let jsInicial = 0;
  for (const ruta of iniciales) {
    const a = js.find((x) => x.ruta === ruta);
    if (a === undefined) throw new Error(`dist/index.html nombra ${ruta} y no está en dist/.`);
    jsInicial += a.gzip;
  }
  const hojas = enDist.filter((r) => r.endsWith(".css")).map((ruta) => ({ ruta, gzip: gzipBytes(readFileSync(join(dist, ruta))) }));
  const fuentes = enDist.filter(esUnaFuente);
  const medida = {
    jsInicial,
    css: hojas.reduce((suma, h) => suma + h.gzip, 0),
    fuentes: fuentes.reduce((suma, ruta) => suma + statSync(join(dist, ruta)).size, 0),
    diferidos: clasificarDiferidos(js),
  };
  const { ok, fallas, avisos } = evaluarPeso(medida);
  console.log(`JS inicial: ${medida.jsInicial} B con gzip (tope ${TOPE_JS_INICIAL} B, margen ${TOPE_JS_INICIAL - medida.jsInicial} B)`);
  console.log(`CSS: ${medida.css} B con gzip en ${hojas.length} hojas (tope ${TOPE_CSS} B, margen ${TOPE_CSS - medida.css} B; aviso desde ${AVISO_CSS} B)`);
  console.log(`Fuentes: ${medida.fuentes} B en ${fuentes.length} archivos (tope ${TOPE_FUENTES} B, margen ${TOPE_FUENTES - medida.fuentes} B)`);
  for (const d of medida.diferidos) console.log(`${d.nombre}: ${d.ruta === null ? "no está en dist" : `${d.gzip} B con gzip`} (diferido; referencia ${d.referencia} B)`);
  const enActions = process.env.GITHUB_ACTIONS === "true";
  for (const a of avisos) console.warn(lineaDeAviso(a, enActions));
  const resumen = process.env.GITHUB_STEP_SUMMARY;
  if (enActions && resumen !== undefined && resumen !== "") appendFileSync(resumen, resumenEnMarkdown(medida, avisos));
  for (const f of fallas) console.error(`FALLA: ${f}`);
  if (!ok) process.exitCode = 1;
}

// `pathToFileURL` arma la misma URL que `import.meta.url` en Windows y en Linux (CI): armarla a mano deja el control sin correr.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(`FALLA: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}
