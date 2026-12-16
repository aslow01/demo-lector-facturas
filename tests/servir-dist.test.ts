// Servidor de `dist/` para las pruebas de punta a punta (`scripts/servir-dist.mjs`): la lógica pura (cabeceras de `_headers`, rutas seguras y tipos de archivo).
import { describe, expect, it } from "vitest";
import { cabecerasDe, leerCabeceras, respuestaSinArchivo, rutaEnDist, tipoDe } from "../scripts/servir-dist.mjs";

// Es el formato real de `public/_headers`, con valores inventados.
const HEADERS = `# Comentario
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'
  X-Content-Type-Options: nosniff

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`;

describe("leerCabeceras y cabecerasDe", () => {
  it("lee un bloque por cada patrón, con sus cabeceras (el valor puede llevar dos puntos y comillas)", () => {
    const bloques = leerCabeceras(HEADERS);
    expect(bloques.map((b) => b.patron)).toEqual(["/*", "/assets/*"]);
    expect(bloques[0]?.cabeceras).toEqual({ "Content-Security-Policy": "default-src 'none'; script-src 'self'", "X-Content-Type-Options": "nosniff" });
    expect(bloques[1]?.cabeceras).toEqual({ "Cache-Control": "public, max-age=31536000, immutable" });
  });
  it("ignora comentarios, renglones en blanco y los fines de línea CRLF", () => {
    expect(leerCabeceras(HEADERS.replaceAll("\n", "\r\n"))).toEqual(leerCabeceras(HEADERS));
  });
  it("`/*` vale para todas las rutas; `/assets/*` solo para lo que está en assets", () => {
    const bloques = leerCabeceras(HEADERS);
    expect(Object.keys(cabecerasDe(bloques, "/"))).toEqual(["Content-Security-Policy", "X-Content-Type-Options"]);
    expect(Object.keys(cabecerasDe(bloques, "/index.html"))).not.toContain("Cache-Control");
    expect(cabecerasDe(bloques, "/assets/index-AAA.js")["Cache-Control"]).toBe("public, max-age=31536000, immutable");
    expect(cabecerasDe(bloques, "/assets/index-AAA.js")["X-Content-Type-Options"]).toBe("nosniff");
    expect(cabecerasDe(bloques, "/assetsx/a.js")["Cache-Control"]).toBeUndefined();
  });
  it("sin bloques no devuelve cabeceras (el servidor se niega a arrancar sin política de contenido)", () => {
    expect(leerCabeceras("# nada")).toEqual([]);
    expect(cabecerasDe([], "/")).toEqual({});
  });
});

describe("rutaEnDist", () => {
  const dist = "/proyecto/dist";
  it("`/` es el index.html", () => {
    expect(rutaEnDist(dist, "/")?.replaceAll("\\", "/")).toMatch(/\/proyecto\/dist\/index\.html$/);
  });
  it("una ruta común queda dentro de dist", () => {
    expect(rutaEnDist(dist, "/assets/a.js?x=1")?.replaceAll("\\", "/")).toMatch(/\/proyecto\/dist\/assets\/a\.js$/);
  });
  it("una ruta que sale de dist (con .., con %2e o con barra invertida) da null", () => {
    expect(rutaEnDist(dist, "/../secreto.txt")).toBeNull();
    expect(rutaEnDist(dist, "/assets/../../secreto.txt")).toBeNull();
    expect(rutaEnDist(dist, "/%2e%2e/secreto.txt")).toBeNull();
    expect(rutaEnDist(dist, "/..%5csecreto.txt")).toBeNull();
  });
  it("una dirección mal codificada da null en lugar de tirar el servidor", () => {
    expect(rutaEnDist(dist, "/%E0%A4%A")).toBeNull();
  });
});

describe("tipoDe", () => {
  it("conoce los tipos que sirve la demo (incluidos .mjs del trabajador de pdf.js y woff2) y usa octet-stream para el resto", () => {
    expect(tipoDe("a/b.js")).toBe("text/javascript; charset=utf-8");
    expect(tipoDe("a/b.mjs")).toBe("text/javascript; charset=utf-8");
    expect(tipoDe("a/b.css")).toBe("text/css; charset=utf-8");
    expect(tipoDe("a/b.woff2")).toBe("font/woff2");
    expect(tipoDe("a/b.pdf")).toBe("application/pdf");
    expect(tipoDe("a/b.csv")).toBe("text/csv; charset=utf-8");
    expect(tipoDe("a/b.desconocido")).toBe("application/octet-stream");
  });
});

// Lo que se contesta cuando la ruta no es un archivo de dist/: como Cloudflare Pages con un `public/404.html`, 404 con esa página (nada de «soft 404»: el index con 200).
describe("respuestaSinArchivo", () => {
  it("con 404.html: 404 con esa página, tenga o no extensión la ruta", () => {
    expect(respuestaSinArchivo("/alguna/ruta", true)).toBe("pagina-404");
    expect(respuestaSinArchivo("/no-existe.png", true)).toBe("pagina-404");
    expect(respuestaSinArchivo("/assets/viejo-AbC123.js", true)).toBe("pagina-404");
  });
  it("sin 404.html: el archivo con extensión que falta da 404 de texto y la ruta sin extensión recibe el index", () => {
    expect(respuestaSinArchivo("/assets/viejo-AbC123.js", false)).toBe("texto-404");
    expect(respuestaSinArchivo("/algo", false)).toBe("index");
  });
});
