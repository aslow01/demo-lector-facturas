// Medición de contraste (`scripts/contraste.mjs`). Trozos de CSS de ejemplo: no se leen los tokens reales, así este control no depende de la hoja.
import { describe, expect, it } from "vitest";
import {
  PARES,
  PARES_ACTUALES,
  PARES_FACTURAS,
  PARES_SISTEMA,
  aHex,
  colorDeToken,
  leerTokens,
  luminancia,
  medirPar,
  medirTodo,
  razonDeContraste,
  resolverToken,
} from "../scripts/contraste.mjs";
import type { Par } from "../scripts/contraste.mjs";
import { correrScript } from "./ayuda/correr-script.mjs";

const conLightDark = `
:root {
  color-scheme: light dark;
  --c-papel: light-dark(#ffffff, #000000);
  --c-tinta: light-dark(#000000, #ffffff);
  --c-texto: var(--c-tinta);
  --c-gris: light-dark(#777777, #888888); /* comentario } con llave */
  --c-mezcla: light-dark(color-mix(in srgb, #ffffff 50%, #000000), #123456);
}
.objeto { --c-papel: #ff0000; }
`;
const dosBloques = `
:root {
  --c-papel: #ffffff;
  --c-tinta: #000000;
  --c-texto: var(--c-tinta);
  --c-gris: #777777;
  --c-mezcla: color-mix(in srgb, #ffffff 50%, #000000);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-modo="claro"]) {
    --c-papel: #000000;
    --c-tinta: #ffffff;
    --c-gris: #888888;
    --c-mezcla: #123456;
  }
}
:root[data-modo="oscuro"] {
  --c-papel: #000000;
  --c-tinta: #ffffff;
  --c-gris: #888888;
  --c-mezcla: #123456;
}
`;
// El formato de hoy de la demo: `:root` claro y `@media (prefers-color-scheme: dark) { :root { … } }` con los valores oscuros.
const formatoDeHoy = `
:root { --c-papel: #ffffff; --c-tinta: #000000; --c-gris: #777777; }
@media (min-width: 40rem) { :root { --gutter: 2rem; } }
@media (prefers-color-scheme: dark) { :root { --c-papel: #000000; --c-tinta: #ffffff; --c-gris: #888888; } }
`;

describe("color y razón de contraste (fórmula WCAG 2.x)", () => {
  it("negro sobre blanco da 21 y blanco sobre blanco da 1", () => {
    expect(razonDeContraste([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(razonDeContraste([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
  });
  it("no depende del orden y coincide con valores conocidos (#777 sobre blanco: 4,48)", () => {
    const gris = colorDeToken({ g: "#777777" }, "g");
    expect(razonDeContraste(gris, [255, 255, 255])).toBeCloseTo(4.478, 2);
    expect(razonDeContraste([255, 255, 255], gris)).toBeCloseTo(4.478, 2);
  });
  it("luminancia del rojo puro y hex de vuelta", () => {
    expect(luminancia([255, 0, 0])).toBeCloseTo(0.2126, 4);
    expect(aHex([18, 52, 86])).toBe("#123456");
  });
  it("acepta #rgb y rechaza lo que no entiende con un mensaje claro", () => {
    expect(colorDeToken({ a: "#fff" }, "a")).toEqual([255, 255, 255]);
    expect(() => colorDeToken({ a: "rebeccapurple" }, "a")).toThrow(/Color no soportado: rebeccapurple/);
  });
});

describe("leerTokens", () => {
  it("lee light-dark(a, b) y anida paréntesis (color-mix) sin partir mal la coma", () => {
    const t = leerTokens(conLightDark);
    expect(t.claro["c-papel"]).toBe("#ffffff");
    expect(t.oscuro["c-papel"]).toBe("#000000");
    expect(t.claro["c-mezcla"]).toBe("color-mix(in srgb, #ffffff 50%, #000000)");
    expect(t.oscuro["c-mezcla"]).toBe("#123456");
  });
  it("lee el formato de dos bloques (claro, y oscuro en la media query y en [data-modo=oscuro])", () => {
    const t = leerTokens(dosBloques);
    expect(t.claro["c-papel"]).toBe("#ffffff");
    expect(t.oscuro["c-papel"]).toBe("#000000");
    expect(t.oscuro["c-texto"]).toBe("var(--c-tinta)");
  });
  it("lee el formato de hoy (`@media dark { :root }`) y deja de lado las otras media queries", () => {
    const t = leerTokens(formatoDeHoy);
    expect(t.claro["c-gris"]).toBe("#777777");
    expect(t.oscuro["c-gris"]).toBe("#888888");
    expect(t.claro["gutter"]).toBeUndefined();
  });
  it("los formatos dan las mismas mediciones", () => {
    const pares: Par[] = [
      { grupo: "t", a: "c-texto", b: "c-papel", minimo: 4.5 },
      { grupo: "t", a: "c-gris", b: "c-papel", minimo: 3 },
      { grupo: "t", a: "c-mezcla", b: "c-papel", minimo: 3 },
    ];
    expect(medirTodo(dosBloques, pares).filas.map((f) => [f.claro?.razon, f.oscuro?.razon])).toEqual(
      medirTodo(conLightDark, pares).filas.map((f) => [f.claro?.razon, f.oscuro?.razon]),
    );
  });
  it("un archivo de facturas que se carga después pisa al del sistema (se leen concatenados)", () => {
    const sistema = ":root { --c-papel: #ffffff; --c-tinta: #000000; }";
    const propios = ":root { --c-papel: #eeeeee; }";
    expect(leerTokens(`${sistema}\n${propios}`).claro["c-papel"]).toBe("#eeeeee");
  });
  it("ignora los bloques que no son :root (por ejemplo .objeto) y los fines de línea CRLF", () => {
    const t = leerTokens(conLightDark.replaceAll("\n", "\r\n"));
    expect(t.claro["c-papel"]).toBe("#ffffff");
  });
  it("sin ningún bloque :root avisa con un mensaje claro", () => {
    expect(() => leerTokens(".a { color: red; }")).toThrow(/:root/);
  });
  it("un light-dark() mal formado avisa cuál es", () => {
    expect(() => leerTokens(":root { --c-a: light-dark(#fff); }")).toThrow(/light-dark\(\) mal formado en --c-a/);
  });
});

describe("resolverToken", () => {
  const t = { a: "var(--b)", b: "var(--c)", c: "#112233", x: "var(--y)", y: "var(--x)", mezcla: "color-mix(in srgb, var(--c) 92%, #000000)" };
  it("sigue los alias en cadena", () => expect(resolverToken(t, "a")).toBe("#112233"));
  it("token faltante: mensaje con el nombre", () => expect(() => resolverToken(t, "nada")).toThrow("Falta el token --nada"));
  it("alias hacia un token que no existe: nombra el que falta", () => expect(() => resolverToken({ a: "var(--z)" }, "a")).toThrow("Falta el token --z"));
  it("alias circular: lo dice", () => expect(() => resolverToken(t, "x")).toThrow(/circular/));
  it("color-mix en sRGB con alias adentro se calcula", () => {
    expect(colorDeToken(t, "mezcla").map(Math.round)).toEqual([16, 31, 47]);
  });
});

describe("medirPar", () => {
  const t = { f: "#ffffff", g: "#777777", n: "#000000", j: "#757575" };
  it("par que pasa con holgura", () => expect(medirPar(t, { grupo: "t", a: "n", b: "f", minimo: 4.5 }).estado).toBe("ok"));
  it("par que falla (#777 sobre blanco, mínimo 4,5)", () => {
    const m = medirPar(t, { grupo: "t", a: "g", b: "f", minimo: 4.5 });
    expect(m.estado).toBe("falla");
    expect(m.razon).toBeCloseTo(4.478, 2);
  });
  it("par justo: menos de 0,3 por encima del mínimo", () => {
    const m = medirPar(t, { grupo: "t", a: "j", b: "f", minimo: 4.5 });
    expect(m.razon).toBeGreaterThanOrEqual(4.5);
    expect(m.estado).toBe("justo");
  });
  it("`derivados` suma tokens que solo existen para medir ese par, sin tocar los del modo", () => {
    const par = { grupo: "t", a: "mezcla", b: "f", minimo: 3, derivados: { mezcla: "color-mix(in srgb, var(--n) 58%, var(--f))" } };
    expect(medirPar(t, par).estado).toBe("ok");
    expect(medirPar(t, { grupo: "t", a: "mezcla", b: "f", minimo: 3 }).estado).toBe("error");
    expect(t).not.toHaveProperty("mezcla");
  });
  it("token faltante: estado error con mensaje, sin cortar", () => {
    const m = medirPar(t, { grupo: "t", a: "nada", b: "f", minimo: 3 });
    expect(m).toMatchObject({ estado: "error", razon: null, error: "Falta el token --nada" });
  });
});

describe("medirTodo", () => {
  it("cuenta mediciones, fallos, justos y errores; `solo` deja el otro modo en null", () => {
    const r = medirTodo(conLightDark, [
      { grupo: "a", a: "c-tinta", b: "c-papel", minimo: 4.5 },
      { grupo: "a", a: "c-gris", b: "c-papel", minimo: 4.5 },
      { grupo: "b", a: "c-tinta", b: "c-papel", minimo: 3, solo: "oscuro" },
      { grupo: "c", a: "c-no-existe", b: "c-papel", minimo: 3 },
    ]);
    expect(r.filas[2]?.claro).toBeNull();
    expect(r.filas[2]?.oscuro?.estado).toBe("ok");
    expect(r.mediciones).toBe(2 + 2 + 1 + 2);
    expect(r.fallos).toBe(1); // #777 sobre blanco; #888 sobre negro da 5,3
    expect(r.errores).toBe(2);
  });
});

describe("tablas de pares", () => {
  it("los del sistema son los 124 que mide la flota (nombres `c-*` y `obj-*`); los propios de facturas son los de la sección 14.3.3", () => {
    expect(PARES_SISTEMA).toHaveLength(124);
    expect(PARES_FACTURAS).toHaveLength(49); // 56 de la tabla, menos 7 que repiten a otro (17, 24, 25, 26, 27, 42 y 56)
    expect(PARES).toHaveLength(124 + 49);
    expect(PARES).toEqual([...PARES_SISTEMA, ...PARES_FACTURAS]);
    const nombres = new Set(PARES_SISTEMA.flatMap((p) => [p.a, p.b]));
    for (const n of ["c-tinta", "c-papel", "c-sobre-pleno", "c-pleno", "obj-hoja", "obj-contorno"]) expect(nombres.has(n)).toBe(true);
  });
  it("los de facturas llevan el número de la tabla, no se repiten y los derivados (tramas mezcladas con su papel) se resuelven con los tokens del modo", () => {
    const numeros = PARES_FACTURAS.map((p) => Number(/^Facturas, par (\d+)$/.exec(p.grupo)?.[1]));
    expect(numeros.every((n) => Number.isInteger(n) && n >= 1 && n <= 56)).toBe(true);
    expect(new Set(numeros).size).toBe(numeros.length);
    for (const n of [17, 24, 25, 26, 27, 42, 56]) expect(numeros).not.toContain(n);
    const conDerivados = PARES_FACTURAS.filter((p) => p.derivados !== undefined);
    expect(conDerivados.map((p) => p.a)).toEqual(["fa-hilo-falta", "fa-hilo-falta-obj"]);
    const css = `:root { --c-tinta: #000000; --c-hoja: #ffffff; --obj-tinta: #000000; --obj-hoja: #ffffff; }`;
    // 58 % de negro sobre blanco: gris de 107 (#6b6b6b), que da 5,3 sobre el blanco.
    const m = medirTodo(css, conDerivados);
    expect(m.errores).toBe(0);
    expect(m.fallos).toBe(0);
    expect(m.filas[0]?.claro?.razon).toBeCloseTo(5.3, 1);
  });
  it("los de hoy usan los nombres `--c-*` de antes del rediseño", () => {
    const nombres = new Set(PARES_ACTUALES.flatMap((p) => [p.a, p.b]));
    for (const n of ["c-texto", "c-fondo", "c-superficie", "c-acento", "c-acento-texto", "c-ok-t", "c-ok-f"]) expect(nombres.has(n)).toBe(true);
  });
  it("mínimos válidos (3 o 4,5) y grupo no vacío en todas las tablas", () => {
    for (const p of [...PARES_SISTEMA, ...PARES_FACTURAS, ...PARES_ACTUALES]) {
      expect([3, 4.5]).toContain(p.minimo);
      expect(p.grupo).not.toBe("");
    }
  });
  it("los pares de hoy no se repiten", () => {
    const claves = PARES_ACTUALES.map((p) => `${p.a}|${p.b}|${p.minimo}`);
    expect(new Set(claves).size).toBe(claves.length);
  });
});

describe("scripts/contraste.mjs como proceso", () => {
  // Sin esta prueba una guarda «¿me ejecutaron directamente?» que no coincide haría que el control saliera con 0 sin medir nada.
  const hoy = (texto: string) => ({ "src/estilos/tokens.css": texto });
  // Tokens inventados con los nombres de hoy: texto casi negro sobre fondos claros de día y al revés de noche.
  const nombresDeFondo = ["fondo", "superficie", "superficie-2", "escritorio", "ventana-barra", "acento-suave", "ok-f", "pendiente-f", "revisar-f", "diferencia-f", "neutro-f"];
  const nombresDeTexto = ["texto", "texto-2", "texto-3", "acento", "acento-hover", "borde-fuerte", "foco", "ok-t", "pendiente-t", "revisar-t", "diferencia-t", "neutro-t"];
  const bloque = (fondo: string, texto: string) =>
    [...nombresDeFondo.map((n) => `--c-${n}: ${fondo};`), ...nombresDeTexto.map((n) => `--c-${n}: ${texto};`), `--c-acento-texto: ${fondo};`].join(" ");
  const tokensDeHoyBuenos = `:root { ${bloque("#ffffff", "#000000")} }
@media (prefers-color-scheme: dark) { :root { ${bloque("#000000", "#ffffff")} } }`;
  it("mide los pares de hoy sobre `src/estilos/tokens.css`, los imprime y sale con 0", () => {
    const r = correrScript("contraste.mjs", { archivos: hoy(tokensDeHoyBuenos) });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/\d+ mediciones: 0 fallan/);
    expect(r.stdout).toMatch(/src\/estilos\/tokens\.css/);
  });
  it("con un par que falla sale con 1 y dice cuál", () => {
    const r = correrScript("contraste.mjs", { archivos: hoy(tokensDeHoyBuenos.replace("--c-texto: #000000;", "--c-texto: #f2f2f2;")) });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/c-texto \/ c-fondo/);
  });
  it("con un token que falta sale con 1 (un par que no se puede medir no pasa como bueno)", () => {
    const r = correrScript("contraste.mjs", { archivos: hoy(tokensDeHoyBuenos.replace("--c-ok-f: #ffffff;", "")) });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/Falta el token --c-ok-f/);
  });
  it("sin hoja de tokens falla con un mensaje claro", () => {
    const r = correrScript("contraste.mjs");
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FALLA/);
  });
});
