// Búsqueda de términos prohibidos (`scripts/prohibidos.mjs`). Los términos de estas pruebas son inventados:
// el repositorio público no puede traer los reales ni siquiera en los tests. Los reales viven en un archivo local
// no versionado (`scripts/prohibidos.local.json`).
import { describe, expect, it } from "vitest";
import {
  aplastar,
  ARCHIVO_LOCAL,
  contieneProhibido,
  lineasConProhibido,
  normalizar,
  terminosDeJson,
  terminosParaExportar,
  textoParaRevisar,
  tokenizar,
} from "../scripts/prohibidos.mjs";

const terminos = terminosDeJson(JSON.stringify({ palabras: ["Zorbalux", "Quéntaro Brisa Norte", "30-99999999-1"] }));

describe("normalizar y tokenizar", () => {
  it("pasa a minúsculas, quita acentos y trata la eñe como la ene", () => {
    expect(normalizar("ZORBALUX")).toBe("zorbalux");
    expect(normalizar("Quéntaro Pingüino")).toBe("quentaro pinguino");
    expect(normalizar("Ñandú")).toBe(normalizar("Nandu"));
  });
  it("parte por todo lo que no es letra ni número y no devuelve vacíos", () => {
    expect(tokenizar("Quéntaro-Brisa_Norte, 2026!")).toEqual(["quentaro", "brisa", "norte", "2026"]);
    expect(tokenizar("  ...  ")).toEqual([]);
  });
});

describe("terminosDeJson", () => {
  it("lee { palabras: [...] } y deja cada término como lista de palabras normalizadas", () => {
    expect(terminos).toEqual([["zorbalux"], ["quentaro", "brisa", "norte"], ["30", "99999999", "1"]]);
  });
  it("ignora lo que no es texto o no tiene letras ni números", () => {
    expect(terminosDeJson(JSON.stringify({ palabras: ["", "  ", "...", 7, null, "abc"] }))).toEqual([["abc"]]);
  });
  it("sin el campo palabras no hay términos", () => {
    expect(terminosDeJson("{}")).toEqual([]);
  });
  it("un JSON roto o de otra forma falla con un mensaje claro: no puede apagar la regla en silencio", () => {
    expect(() => terminosDeJson("{no es json")).toThrow(ARCHIVO_LOCAL);
    expect(() => terminosDeJson("[]")).toThrow(ARCHIVO_LOCAL);
    expect(() => terminosDeJson('{"palabras":"zorbalux"}')).toThrow(ARCHIVO_LOCAL);
  });
});

describe("contieneProhibido", () => {
  it("encuentra un término de una palabra como trozo de otra palabra, sin importar mayúsculas ni acentos", () => {
    expect(contieneProhibido("Cliente: ZORBALUX", terminos)).toBe(true);
    expect(contieneProhibido("const zorbaluxId = 1", terminos)).toBe(true);
  });
  it("una frase se busca como palabras consecutivas, con cualquier separador", () => {
    expect(contieneProhibido("Quéntaro, Brisa-Norte", terminos)).toBe(true);
    expect(contieneProhibido("quentaro del norte", terminos)).toBe(false);
  });
  it("encuentra un CUIT escrito con o sin guiones o espacios", () => {
    expect(contieneProhibido("CUIT 30-99999999-1", terminos)).toBe(true);
    expect(contieneProhibido("CUIT 30 99999999 1", terminos)).toBe(true);
    expect(contieneProhibido("CUIT 30-99999998-1", terminos)).toBe(false);
  });
  it("sin términos no encuentra nada", () => {
    expect(contieneProhibido("ZORBALUX", [])).toBe(false);
  });
});

describe("lineasConProhibido", () => {
  it("devuelve los números de línea (desde 1) sin repetir el término", () => {
    const texto = "uno\r\nZorbalux aquí\ntres\nQuentaro Brisa Norte";
    expect(lineasConProhibido(texto, terminos)).toEqual([2, 4]);
  });
  it("sin hallazgos devuelve una lista vacía", () => {
    expect(lineasConProhibido("nada que ver", terminos)).toEqual([]);
  });
});

describe("letras que no son ASCII", () => {
  it("lleva a su forma ASCII las letras que no se descomponen en letra y marca", () => {
    expect(normalizar("Stra\u00DFe \u00C6sir \u0152uvre \u00D8rsted \u0141ód\u017A \u0110akovo \u00DEór \u0126al \u0131")).toBe("strasse aesir oeuvre orsted lodz dakovo thor hal i");
  });
  it("pasa los anchos completos y las ligaduras a su forma normal", () => {
    expect(normalizar("\uFF3A\uFF2F\uFF32balu\uFB01")).toBe("zorbalufi");
    expect(contieneProhibido("\uFF5A\uFF4F\uFF52\uFF42\uFF41\uFF4C\uFF55\uFF58", terminos)).toBe(true);
  });
  it("trata como la letra latina a las griegas y cirílicas que se le parecen", () => {
    // Zorbalux con zeta griega, con la o cirílica o griega y con la a cirílica.
    expect(contieneProhibido("\u0396\u043Erbalux", terminos)).toBe(true);
    expect(contieneProhibido("z\u03BFrbalux", terminos)).toBe(true);
    expect(contieneProhibido("zorb\u0430lux", terminos)).toBe(true);
  });
  it("saca los caracteres invisibles que parten una palabra", () => {
    expect(tokenizar("zor\u200Bbalux")).toEqual(["zorbalux"]);
    expect(tokenizar("zor\u00ADbalux\u2060 \uFEFFnorte")).toEqual(["zorbalux", "norte"]);
    expect(contieneProhibido("zor\u200Bbalux", terminos)).toBe(true);
  });
});

describe("búsqueda aplastada", () => {
  it("aplastar deja solo letras ASCII y números, en minúsculas y sin acentos", () => {
    expect(aplastar("Quén-taro_ Brisa / Norte 2026!")).toBe("quentarobrisanorte2026");
  });
  it("encuentra el término aunque lo partan separadores o espacios", () => {
    expect(contieneProhibido("Z o r b a l u x", terminos)).toBe(true);
    expect(contieneProhibido("zor_ba-lux", terminos)).toBe(true);
    expect(contieneProhibido("quentaro_brisanorte", terminos)).toBe(true);
    expect(contieneProhibido("QUEN TARO BRISA NORTE", terminos)).toBe(true);
  });
  it("no la aplica a términos de menos de ocho letras o números: se confundirían con texto común", () => {
    const corto = terminosDeJson(JSON.stringify({ palabras: ["abcdefg"] }));
    expect(contieneProhibido("a b c d e f g", corto)).toBe(false);
    expect(contieneProhibido("xabcdefgx", corto)).toBe(true);
  });
  it("sigue sin encontrar lo que no está", () => {
    expect(contieneProhibido("zorba lu", terminos)).toBe(false);
    expect(contieneProhibido("quentaro brisa sur", terminos)).toBe(false);
  });
  it("lineasConProhibido marca la línea donde está el término partido y no repite el término", () => {
    const texto = "uno\nZ o r b a l u x\ntres";
    expect(lineasConProhibido(texto, terminos)).toEqual([2]);
  });
});

describe("textoParaRevisar", () => {
  const bytes = (...n: number[]) => Uint8Array.from(n);
  const texto = (s: string) => new TextEncoder().encode(s);

  it("devuelve el texto de cualquier archivo, sea cual sea su extensión", () => {
    expect(textoParaRevisar("a.xyz", texto("hola"))).toBe("hola");
    expect(textoParaRevisar(".nvmrc", texto("24"))).toBe("24");
    expect(textoParaRevisar("LICENSE", texto("MIT"))).toBe("MIT");
    expect(textoParaRevisar("src/vista", texto("sin extensión"))).toBe("sin extensión");
  });
  it("un archivo con bytes nulos al comienzo es binario y no se revisa", () => {
    expect(textoParaRevisar("a.png", bytes(0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13))).toBeNull();
    expect(textoParaRevisar("sin-extension", bytes(1, 2, 0, 3))).toBeNull();
  });
  it("una imagen o fuente conocida es binaria aunque no tenga bytes nulos", () => {
    expect(textoParaRevisar("x.gif", texto("GIF89a"))).toBeNull();
    expect(textoParaRevisar("x.woff2", texto("wOF2"))).toBeNull();
  });
  it("un PDF se revisa como texto: su título y su autor viajan sin comprimir", () => {
    const pdf = bytes(...texto("%PDF-1.4 /Author (Zorbalux) "), 0, 0xff, 0x80);
    expect(textoParaRevisar("a.pdf", pdf)).toContain("Zorbalux");
  });
  it("lee el UTF-16 con marca de orden: tiene bytes nulos pero es texto", () => {
    const le = bytes(0xff, 0xfe, ...[..."Zorbalux"].flatMap((c) => [c.charCodeAt(0), 0]));
    const be = bytes(0xfe, 0xff, ...[..."Zorbalux"].flatMap((c) => [0, c.charCodeAt(0)]));
    expect(contieneProhibido(textoParaRevisar("a.txt", le) ?? "", terminos)).toBe(true);
    expect(contieneProhibido(textoParaRevisar("a.txt", be) ?? "", terminos)).toBe(true);
  });
});

describe("terminosParaExportar (falla cerrado)", () => {
  const contenido = JSON.stringify({ palabras: ["Zorbalux"] });

  it("con la lista local devuelve los términos", () => {
    expect(terminosParaExportar(contenido, false)).toEqual([["zorbalux"]]);
  });
  it("sin la lista local detiene la exportación y nombra el archivo y la bandera", () => {
    expect(() => terminosParaExportar(null, false)).toThrow(ARCHIVO_LOCAL);
    expect(() => terminosParaExportar(null, false)).toThrow("--sin-lista-local");
  });
  it("con la bandera sigue sin lista y devuelve null", () => {
    expect(terminosParaExportar(null, true)).toBeNull();
  });
  it("una lista vacía tampoco se acepta en silencio", () => {
    expect(() => terminosParaExportar("{}", false)).toThrow("--sin-lista-local");
    expect(() => terminosParaExportar(JSON.stringify({ palabras: [] }), false)).toThrow(ARCHIVO_LOCAL);
    expect(terminosParaExportar("{}", true)).toBeNull();
  });
  it("un JSON roto falla aunque se pida seguir sin lista", () => {
    expect(() => terminosParaExportar("{no es json", true)).toThrow(ARCHIVO_LOCAL);
  });
});
