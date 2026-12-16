// `public/404.html`: la página que Cloudflare Pages manda con estado 404 para lo que no existe (sin ella, una dirección inexistente recibía el index con 200: un «soft 404»).
// Tiene que cumplir la CSP de `public/_headers` (nada en línea) y no indexarse.
import { describe, expect, it } from "vitest";
import cabeceras from "../public/_headers?raw";
import css from "../public/404.css?raw";
import html from "../public/404.html?raw";

describe("public/404.html", () => {
  it("tiene un h1, un enlace al inicio y pide no indexarse", () => {
    expect(html).toContain("<h1>No se encontró la página</h1>");
    expect(html).toMatch(/<a [^>]*href="\/"/);
    expect(html).toMatch(/<meta name="robots" content="noindex"/);
    expect(html).toMatch(/<html lang="es">/);
  });
  it("cumple la CSP: sin scripts, sin estilos en línea y con su hoja de estilos propia", () => {
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<style/i);
    expect(html).not.toMatch(/\sstyle=/i);
    expect(html).not.toMatch(/\son[a-z]+=/i);
    expect(html).toContain('<link rel="stylesheet" href="/404.css"');
    expect(cabeceras).toContain("style-src 'self'");
  });
  it("no carga nada de afuera ni de la aplicación", () => {
    expect(html).not.toMatch(/(?:src|href)="https?:/i);
    expect(css).not.toMatch(/url\(\s*["']?https?:/i);
    expect(css).not.toMatch(/@import/i);
  });
});
