// Sirve `dist/` con las cabeceras de `dist/_headers` (la misma política de contenido que va a aplicar Cloudflare Pages).
// Es solo para verificar a mano o con un navegador (las pruebas de punta a punta lo levantan desde `playwright.config.ts`): sin dependencias y solo escucha en 127.0.0.1.
// Uso: npm run build && npm run servir [-- puerto]   (por defecto 4173)
// Adaptado de `scripts/servir-dist.mjs` de la flota. Diferencias: lee los bloques de `_headers` por separado (`/*` y `/assets/*`) y se puede importar sin que arranque.
// Un archivo con extensión que no existe da 404 (así una prueba ve lo que falta); el resto de las rutas devuelve `index.html` (la demo usa `#`, no necesita más).
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

/** Tipo de contenido por la extensión del archivo. */
export function tipoDe(archivo) {
  return TIPOS[extname(archivo).toLowerCase()] ?? "application/octet-stream";
}

/** Los bloques de un `_headers`: una línea sin sangría es el patrón de rutas y las líneas con sangría «Nombre: valor» son sus cabeceras. Los comentarios (`#`) y los renglones en blanco se ignoran. */
export function leerCabeceras(texto) {
  const bloques = [];
  for (const linea of texto.split(/\r?\n/)) {
    if (linea.trim() === "" || linea.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(linea)) {
      bloques.push({ patron: linea.trim(), cabeceras: {} });
      continue;
    }
    const m = /^\s+([A-Za-z0-9-]+):\s*(.+?)\s*$/.exec(linea);
    const actual = bloques.at(-1);
    if (m !== null && actual !== undefined) actual.cabeceras[m[1]] = m[2];
  }
  return bloques;
}

/** Las cabeceras que valen para `ruta`: la suma de los bloques cuyo patrón la alcanza (`*` es «cualquier cosa»). Los últimos pisan a los primeros. */
export function cabecerasDe(bloques, ruta) {
  const limpia = ruta.split("?")[0] ?? "/";
  let todas = {};
  for (const { patron, cabeceras } of bloques) {
    const regex = new RegExp(`^${patron.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
    if (regex.test(limpia)) todas = { ...todas, ...cabeceras };
  }
  return todas;
}

/** La ruta absoluta de `ruta` (de una dirección HTTP) dentro de `dist`, o `null` si sale de `dist` o está mal codificada. `/` es `index.html`. */
export function rutaEnDist(dist, ruta) {
  let decodificada;
  try {
    decodificada = decodeURIComponent(ruta.split("?")[0] ?? "/");
  } catch {
    return null;
  }
  const raiz = normalize(dist);
  const archivo = normalize(join(raiz, decodificada === "/" ? "index.html" : decodificada.replaceAll("\\", "/")));
  if (decodificada.includes("\\") || !archivo.startsWith(raiz + sep)) return null;
  return archivo;
}

/**
 * Qué se contesta cuando la ruta no es un archivo de `dist/`. Con `404.html` (como Cloudflare Pages): 404 con esa página, tenga o no extensión la ruta.
 * Sin ella: un archivo con extensión que falta (`/assets/viejo-AbC123.js`) da 404 de texto, así una prueba ve el trozo que falta, y lo demás (`/algo`) recibe el `index.html`.
 */
export function respuestaSinArchivo(ruta, hay404) {
  if (hay404) return "pagina-404";
  return extname(ruta) !== "" ? "texto-404" : "index";
}

/** Crea el servidor (sin escuchar todavía). */
export function crearServidor(dist, bloques) {
  return createServer((req, res) => {
    const url = req.url ?? "/";
    const cabeceras = cabecerasDe(bloques, url.split("?")[0] ?? "/");
    let archivo = rutaEnDist(dist, url);
    if (archivo === null) {
      res.writeHead(400, { ...cabeceras, "Content-Type": "text/plain; charset=utf-8" });
      res.end("Dirección no válida.");
      return;
    }
    if (!existsSync(archivo) || !statSync(archivo).isFile()) {
      // Como Cloudflare Pages con un `404.html` (public/404.html): 404 con esa página. La aplicación usa `#`, así que sus vistas viven siempre en `/`.
      const hay404 = existsSync(join(dist, "404.html"));
      const respuesta = respuestaSinArchivo(archivo, hay404);
      if (respuesta === "pagina-404") {
        res.writeHead(404, { ...cabeceras, "Content-Type": TIPOS[".html"] });
        res.end(readFileSync(join(dist, "404.html")));
        return;
      }
      if (respuesta === "texto-404") {
        res.writeHead(404, { ...cabeceras, "Content-Type": "text/plain; charset=utf-8" });
        res.end("No encontrado.");
        return;
      }
      archivo = join(dist, "index.html");
    }
    res.writeHead(200, { ...cabeceras, "Content-Type": tipoDe(archivo) });
    res.end(readFileSync(archivo));
  });
}

function main() {
  const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
  const puerto = Number(process.argv[2] ?? 4173);
  if (!Number.isInteger(puerto) || puerto < 1024 || puerto > 65535) throw new Error(`El puerto tiene que estar entre 1024 y 65535 (llegó «${process.argv[2] ?? ""}»).`);
  const bloques = leerCabeceras(readFileSync(join(dist, "_headers"), "utf8"));
  // Sin política de contenido no se sirve: una prueba contra un servidor sin ella no probaría lo que va a pasar en Cloudflare.
  if (!bloques.some((b) => b.cabeceras["Content-Security-Policy"] !== undefined)) throw new Error("dist/_headers no define Content-Security-Policy.");
  crearServidor(dist, bloques).listen(puerto, "127.0.0.1", () => console.log(`dist/ con cabeceras en http://127.0.0.1:${puerto}/`));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(`FALLA: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}
