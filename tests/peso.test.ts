// Control del peso de `dist/` (`scripts/peso.mjs`): la lógica pura y el script como proceso.
// Los topes son los de la tabla «Presupuesto de peso» de la etapa «Pie de rey»; los tamaños de estas pruebas son inventados.
import { describe, expect, it } from "vitest";
import {
  AVISO_CSS,
  DIFERIDOS,
  TOLERANCIA_DIFERIDO,
  TOPE_CSS,
  TOPE_FUENTES,
  TOPE_JS_INICIAL,
  clasificarDiferidos,
  cssDeLaCargaInicial,
  esUnaFuente,
  evaluarPeso,
  gzipBytes,
  jsDeLaCargaInicial,
  lineaDeAviso,
  resumenEnMarkdown,
} from "../scripts/peso.mjs";
import { correrPesoConDist } from "./ayuda/correr-peso.mjs";

const HTML = `<!doctype html><html><head>
<script type="module" crossorigin src="/assets/index-AAA.js"></script>
<link rel="modulepreload" crossorigin href="/assets/comun-BBB.js">
<link rel="stylesheet" crossorigin href="/assets/index-CCC.css">
<link rel="icon" href="/favicon.svg">
<link rel="modulepreload" href="https://otro.example/externo.js">
<script src="//otro.example/x.js"></script>
</head><body></body></html>`;

describe("los topes de la tabla del plan", () => {
  it("JS inicial 60.000 B, CSS 36.000 B con aviso en 32.000 B y fuentes 205.000 B", () => {
    expect(TOPE_JS_INICIAL).toBe(60_000);
    expect(TOPE_CSS).toBe(36_000);
    expect(AVISO_CSS).toBe(32_000);
    expect(TOPE_FUENTES).toBe(205_000);
    expect(TOLERANCIA_DIFERIDO).toBe(0.01);
  });
  it("pdf.js y el trabajador del QR son los diferidos, con la medida de hoy como referencia", () => {
    expect(DIFERIDOS.map((d) => [d.nombre, d.referencia])).toEqual([
      ["pdf.js", 132_001],
      ["trabajador del QR", 46_872],
    ]);
  });
});

describe("jsDeLaCargaInicial y cssDeLaCargaInicial", () => {
  it("toman el script de entrada y los modulepreload locales, sin traer CSS, íconos ni externos", () => {
    expect(jsDeLaCargaInicial(HTML)).toEqual(["assets/index-AAA.js", "assets/comun-BBB.js"]);
  });
  it("no repiten un archivo nombrado dos veces", () => {
    expect(jsDeLaCargaInicial(HTML + '<link rel="modulepreload" href="/assets/comun-BBB.js">')).toEqual(["assets/index-AAA.js", "assets/comun-BBB.js"]);
  });
  it("las hojas locales salen de los link rel=stylesheet", () => {
    expect(cssDeLaCargaInicial(HTML)).toEqual(["assets/index-CCC.css"]);
  });
  it("sin scripts ni hojas devuelven listas vacías", () => {
    expect(jsDeLaCargaInicial("<html></html>")).toEqual([]);
    expect(cssDeLaCargaInicial("<html></html>")).toEqual([]);
  });
});

describe("gzipBytes y esUnaFuente", () => {
  it("gzip es determinista y comprime texto repetido", () => {
    const texto = new TextEncoder().encode("abc".repeat(1000));
    expect(gzipBytes(texto)).toBe(gzipBytes(texto));
    expect(gzipBytes(texto)).toBeLessThan(100);
  });
  it("reconoce woff2, woff, ttf y otf, y nada más", () => {
    for (const r of ["a.woff2", "assets/x.WOFF", "y.ttf", "z.otf"]) expect(esUnaFuente(r)).toBe(true);
    for (const r of ["a.js", "b.css", "c.svg", "woff2"]) expect(esUnaFuente(r)).toBe(false);
  });
});

describe("clasificarDiferidos", () => {
  const archivos = [
    { ruta: "assets/index-AAA.js", gzip: 50_000 },
    { ruta: "assets/pdf-XYZ.js", gzip: 131_000 },
    { ruta: "assets/qr-worker-123.js", gzip: 46_500 },
    { ruta: "assets/pdf.worker.min-QQQ.js", gzip: 60 },
  ];
  it("encuentra cada diferido por el nombre de su archivo (con el hash que sea) y no confunde el trabajador de pdf.js", () => {
    expect(clasificarDiferidos(archivos)).toEqual([
      { nombre: "pdf.js", ruta: "assets/pdf-XYZ.js", gzip: 131_000, referencia: 132_001 },
      { nombre: "trabajador del QR", ruta: "assets/qr-worker-123.js", gzip: 46_500, referencia: 46_872 },
    ]);
  });
  it("si falta uno, lo marca con `ruta: null` para que se avise", () => {
    expect(clasificarDiferidos(archivos.slice(0, 2))[1]).toEqual({ nombre: "trabajador del QR", ruta: null, gzip: 0, referencia: 46_872 });
  });
});

describe("evaluarPeso", () => {
  const bien = {
    jsInicial: 50_000,
    css: 20_000,
    fuentes: 200_712,
    diferidos: [
      { nombre: "pdf.js", ruta: "assets/pdf-X.js", gzip: 132_001, referencia: 132_001 },
      { nombre: "trabajador del QR", ruta: "assets/qr-worker-X.js", gzip: 46_872, referencia: 46_872 },
    ],
  };
  it("todo dentro de los topes: ok y sin avisos", () => {
    expect(evaluarPeso(bien)).toEqual({ ok: true, fallas: [], avisos: [] });
  });
  it("el tope es inclusivo: justo en el tope pasa y un byte más falla", () => {
    expect(evaluarPeso({ ...bien, jsInicial: TOPE_JS_INICIAL }).ok).toBe(true);
    expect(evaluarPeso({ ...bien, jsInicial: TOPE_JS_INICIAL + 1 }).ok).toBe(false);
    expect(evaluarPeso({ ...bien, css: TOPE_CSS }).ok).toBe(true);
    expect(evaluarPeso({ ...bien, css: TOPE_CSS + 1 }).ok).toBe(false);
    expect(evaluarPeso({ ...bien, fuentes: TOPE_FUENTES }).ok).toBe(true);
    expect(evaluarPeso({ ...bien, fuentes: TOPE_FUENTES + 1 }).ok).toBe(false);
  });
  it("cada falla dice cuál es", () => {
    const r = evaluarPeso({ ...bien, jsInicial: 61_000, css: 37_000, fuentes: 206_000 });
    expect(r.fallas).toHaveLength(3);
    expect(r.fallas[0]).toMatch(/JS inicial.*61000.*60000/);
    expect(r.fallas[1]).toMatch(/CSS.*37000.*36000/);
    expect(r.fallas[2]).toMatch(/fuentes.*206000.*205000/);
  });
  it("el CSS entre el aviso y el tope avisa pero no falla", () => {
    const r = evaluarPeso({ ...bien, css: AVISO_CSS + 1 });
    expect(r.ok).toBe(true);
    expect(r.avisos).toHaveLength(1);
    expect(r.avisos[0]).toMatch(/CSS/);
  });
  it("un diferido que cambia más de un 1 % avisa (sube o baja) y no falla; hasta el 1 % no avisa", () => {
    const con = (gzip: number) => evaluarPeso({ ...bien, diferidos: [{ nombre: "pdf.js", ruta: "assets/pdf-X.js", gzip, referencia: 100_000 }] });
    expect(con(101_000).avisos).toEqual([]);
    expect(con(99_000).avisos).toEqual([]);
    expect(con(101_001).avisos[0]).toMatch(/pdf\.js.*101001.*100000/);
    expect(con(98_999).avisos[0]).toMatch(/pdf\.js/);
    expect(con(110_000).ok).toBe(true);
  });
  it("un diferido que no está en dist avisa que no se encontró", () => {
    const r = evaluarPeso({ ...bien, diferidos: [{ nombre: "pdf.js", ruta: null, gzip: 0, referencia: 132_001 }] });
    expect(r.avisos[0]).toMatch(/pdf\.js.*no se encontró/);
  });
});

describe("lineaDeAviso y resumenEnMarkdown", () => {
  it("en local el aviso es texto; en Actions es una anotación de una sola línea con el % y los saltos escapados", () => {
    expect(lineaDeAviso("hola", false)).toBe("AVISO: hola");
    expect(lineaDeAviso("a\nb 100%", true)).toBe("::warning title=Peso de dist::a%0Ab 100%25");
  });
  it("el resumen trae las tres medidas con su tope y los avisos", () => {
    const md = resumenEnMarkdown({ jsInicial: 44_547, css: 11_882, fuentes: 0, diferidos: [{ nombre: "pdf.js", ruta: "x", gzip: 132_001, referencia: 132_001 }] }, ["algo"]);
    expect(md).toMatch(/\| JS inicial \| 44\.547 B \|/);
    expect(md).toMatch(/\| CSS \| 11\.882 B \|/);
    expect(md).toMatch(/\| Fuentes \| 0 B \|/);
    expect(md).toMatch(/\| pdf\.js \(diferido\) \| 132\.001 B \|/);
    expect(md).toMatch(/- AVISO: algo/);
    expect(resumenEnMarkdown({ jsInicial: 1, css: 1, fuentes: 0, diferidos: [] }, [])).toMatch(/Sin avisos\./);
  });
});

describe("scripts/peso.mjs como proceso", () => {
  // Si la guarda «¿me ejecutaron directamente?» no coincidiera (pasó en la flota con Linux), el control saldría con 0 sin medir nada: por eso además del código se exige la medición impresa.
  it("con todo por debajo de los topes sale con 0 y muestra las mediciones", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 10_000, bytesDeCss: 5_000, bytesDeFuentes: 40_000, bytesDePdf: 2_000, bytesDeTrabajadorQr: 2_000 });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/JS inicial: \d+ B con gzip/);
    expect(r.stdout).toMatch(/CSS: \d+ B con gzip en 1 hojas/);
    expect(r.stdout).toMatch(/Fuentes: +40000 B en 1 archivos/);
    expect(r.stdout).toMatch(/pdf\.js: \d+ B/);
  });
  it("con el JS inicial por encima del tope sale con un código distinto de 0 y lo dice", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: TOPE_JS_INICIAL + 20_000 });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FALLA: el JS inicial/);
  });
  it("con el CSS por encima del tope sale con un código distinto de 0", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 10_000, bytesDeCss: TOPE_CSS + 2_000 });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FALLA: el CSS/);
    expect(r.stderr).not.toMatch(/FALLA: el JS inicial/);
  });
  it("con las fuentes por encima del tope sale con un código distinto de 0", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 10_000, bytesDeFuentes: TOPE_FUENTES + 1 });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FALLA: las fuentes/);
  });
  it("un diferido que se aleja de su referencia avisa y no falla; en local no escribe resumen", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 10_000, bytesDePdf: 5_000 });
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/^AVISO: .*pdf\.js/m);
    expect(r.resumen).toBe("");
  });
  it("en GitHub Actions el aviso sale como ::warning:: y el resumen va al archivo de la corrida", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 10_000, bytesDePdf: 5_000, enActions: true });
    expect(r.status).toBe(0);
    expect(r.stderr).toMatch(/^::warning title=Peso de dist::.*pdf\.js/m);
    expect(r.resumen).toMatch(/### Peso de dist/);
  });
  it("sin dist/index.html falla con un mensaje claro", () => {
    const r = correrPesoConDist({ bytesDeJsInicial: 0 });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/FALLA: .*index\.html/);
  });
});
