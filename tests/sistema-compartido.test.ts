// Sistema compartido con la flota (`scripts/traer-sistema.mjs`): qué archivos se copian, cómo se calcula la huella, qué lleva `ORIGEN.json` y cómo se detecta una copia editada.
// Los archivos de estas pruebas son inventados (no se lee la flota). La última prueba recalcula las huellas del sistema real del repositorio: se activa cuando T6 lo trae.
import { describe, expect, it } from "vitest";
import {
  NOTA_ORIGEN_PENDIENTE,
  REPOSITORIO_DE_ORIGEN,
  armarManifiesto,
  compararHuellas,
  contieneRutaLocal,
  huella,
  planDeCopia,
  validarCommitPublico,
  verificarSistema,
} from "../scripts/traer-sistema.mjs";
import { correrScript } from "./ayuda/correr-script.mjs";

const codificar = (t: string) => new TextEncoder().encode(t);
const FUENTES = ["bricolage-grotesque-latin.woff2", "red-hat-mono-latin.woff2", "schibsted-grotesk-latin.woff2", "OFL-bricolage-grotesque.txt", "LEEME.txt"];
const TEXTURAS = ["exposicion.svg", "grano-claro.svg", "grano-oscuro.svg", "registro.svg"];

/** Los archivos de una flota de mentira, con la forma de la real (rutas relativas a su raíz). */
function flotaDeMentira(): Record<string, string | Uint8Array> {
  const f: Record<string, string | Uint8Array> = {
    "flota/src/estilos/tokens.css": ":root { --c-papel: #ffffff; }\n",
    "flota/src/estilos/base.css": "body { margin: 0; }\n",
    "flota/src/estilos/fuentes.css": '@font-face { src: url("./fuentes/a.woff2"); }\n',
    "flota/src/componentes/teclado-llaves.ts": "export const x = 1;\n",
    // Archivos que NO se copian:
    "flota/src/estilos/otra-hoja.css": "a { color: red; }\n",
    "flota/src/estilos/fuentes/sin-importar.psd": "no",
    "flota/src/estilos/texturas/borrador.png": "no",
  };
  for (const n of FUENTES) f[`flota/src/estilos/fuentes/${n}`] = n.endsWith(".woff2") ? new Uint8Array([0, 1, 2, 3, 13, 10, 4]) : `texto de ${n}\n`;
  for (const n of TEXTURAS) f[`flota/src/estilos/texturas/${n}`] = `<svg>${n}</svg>\n`;
  return f;
}

describe("huella", () => {
  it("es el SHA-256 en hexadecimal", () => {
    expect(huella("a.css", codificar("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("en los archivos de texto no cuenta la diferencia entre CRLF y LF (Git la cambia al bajar el repositorio en Windows)", () => {
    expect(huella("a.css", codificar("a\r\nb\r\n"))).toBe(huella("a.css", codificar("a\nb\n")));
    expect(huella("a.ts", codificar("x\r\n"))).toBe(huella("a.ts", codificar("x\n")));
  });
  it("en los archivos binarios (woff2) cuenta cada byte", () => {
    expect(huella("a.woff2", new Uint8Array([13, 10]))).not.toBe(huella("a.woff2", new Uint8Array([10])));
  });
  it("un byte distinto cambia la huella", () => {
    expect(huella("a.css", codificar("a"))).not.toBe(huella("a.css", codificar("b")));
  });
});

describe("planDeCopia", () => {
  const origenes = Object.keys(flotaDeMentira())
    .filter((r) => r.startsWith("flota/"))
    .map((r) => r.slice("flota/".length));
  const plan = planDeCopia(origenes);

  it("lleva tokens, base y fuentes a `src/estilos/sistema/` y el teclado a `src/sistema/teclado.ts`", () => {
    const destinos = Object.fromEntries(plan.map((p) => [p.origen, p.destino]));
    expect(destinos["src/estilos/tokens.css"]).toBe("src/estilos/sistema/tokens.css");
    expect(destinos["src/estilos/base.css"]).toBe("src/estilos/sistema/base.css");
    expect(destinos["src/estilos/fuentes.css"]).toBe("src/estilos/sistema/fuentes.css");
    expect(destinos["src/componentes/teclado-llaves.ts"]).toBe("src/sistema/teclado.ts");
  });
  it("copia todo `fuentes/` y solo los `.svg` de `texturas/`, conservando las rutas relativas (así fuentes.css encuentra sus woff2)", () => {
    const destinos = plan.map((p) => p.destino);
    for (const n of FUENTES) expect(destinos).toContain(`src/estilos/sistema/fuentes/${n}`);
    for (const n of TEXTURAS) expect(destinos).toContain(`src/estilos/sistema/texturas/${n}`);
    expect(destinos).not.toContain("src/estilos/sistema/texturas/borrador.png");
    expect(destinos).not.toContain("src/estilos/sistema/otra-hoja.css");
  });
  it("son 4 + 5 + 4 archivos, ordenados y sin repetir", () => {
    expect(plan).toHaveLength(13);
    expect(plan.map((p) => p.destino)).toEqual([...plan.map((p) => p.destino)].sort());
    expect(new Set(plan.map((p) => p.destino)).size).toBe(13);
  });
  it("si la flota no trae un archivo fijo, lo dice con su nombre", () => {
    expect(() => planDeCopia(origenes.filter((r) => r !== "src/estilos/base.css"))).toThrow(/src\/estilos\/base\.css/);
  });
  it("si no hay ninguna fuente, tampoco hay sistema", () => {
    expect(() => planDeCopia(origenes.filter((r) => !r.startsWith("src/estilos/fuentes/")))).toThrow(/fuentes/);
  });
});

describe("armarManifiesto", () => {
  const archivos = [
    { ruta: "src/sistema/teclado.ts", huella: "b".repeat(64) },
    { ruta: "src/estilos/sistema/base.css", huella: "a".repeat(64) },
  ];
  it("con commit público lo anota, sin nota", () => {
    const m = armarManifiesto({ commitPublico: "0123abc", archivos });
    expect(m.repositorio).toBe(REPOSITORIO_DE_ORIGEN);
    expect(REPOSITORIO_DE_ORIGEN).toBe("demo-control-flota");
    expect(m.commitPublico).toBe("0123abc");
    expect(m).not.toHaveProperty("nota");
  });
  it("sin commit público dice que el origen está pendiente de publicar", () => {
    const m = armarManifiesto({ commitPublico: null, archivos });
    expect(m.commitPublico).toBeNull();
    expect(m.nota).toBe(NOTA_ORIGEN_PENDIENTE);
    expect(NOTA_ORIGEN_PENDIENTE).toBe("origen pendiente de publicar");
  });
  it("las huellas salen ordenadas por ruta (el archivo no cambia de orden entre corridas)", () => {
    expect(Object.keys(armarManifiesto({ commitPublico: null, archivos }).archivos)).toEqual(["src/estilos/sistema/base.css", "src/sistema/teclado.ts"]);
  });
  it("rechaza un manifiesto con rutas locales (D:\\wt\\…, /home/…) y dice dónde", () => {
    expect(() => armarManifiesto({ commitPublico: null, archivos: [{ ruta: "D:/wt/flota/x.css", huella: "a".repeat(64) }] })).toThrow(/ruta local/);
    expect(() => armarManifiesto({ commitPublico: "D:\\wt\\flota", archivos })).toThrow(/ruta local/);
    expect(() => armarManifiesto({ commitPublico: null, archivos: [{ ruta: "/home/x/a.css", huella: "a".repeat(64) }] })).toThrow(/ruta local/);
  });
});

describe("contieneRutaLocal y validarCommitPublico", () => {
  it("detecta letras de unidad, barras iniciales y carpetas de usuario", () => {
    for (const t of ["D:\\wt\\flota", "c:/Users/x", "\\\\servidor\\carpeta", "/home/x", "/Users/x/a", "ver D:/wt/flota-etapa2 ahora"]) expect(contieneRutaLocal(t), t).toBe(true);
  });
  it("no se confunde con rutas relativas del repositorio ni con texto común", () => {
    for (const t of ["src/estilos/sistema/tokens.css", "demo-control-flota", "origen pendiente de publicar", "0123abc", "a: b", "https://ejemplo.org/a"]) expect(contieneRutaLocal(t), t).toBe(false);
  });
  it("el commit público es un hash hexadecimal de 7 a 40 caracteres", () => {
    expect(validarCommitPublico("0123abc")).toBe("0123abc");
    expect(validarCommitPublico("0123456789abcdef0123456789abcdef01234567")).toBe("0123456789abcdef0123456789abcdef01234567");
    for (const malo of ["", "abc", "xyz1234", "D:\\wt\\flota", "0123abc; rm -rf", "0123456789abcdef0123456789abcdef012345678"]) expect(() => validarCommitPublico(malo), malo).toThrow(/commit/);
  });
});

describe("compararHuellas", () => {
  const contenidos = new Map<string, Uint8Array>([
    ["src/a.css", codificar("a")],
    ["src/b.css", codificar("b")],
  ]);
  const manifiesto = armarManifiesto({
    commitPublico: null,
    archivos: [...contenidos].map(([ruta, c]) => ({ ruta, huella: huella(ruta, c) })),
  });
  const leer = (ruta: string) => contenidos.get(ruta) ?? null;

  it("sin cambios no hay problemas", () => {
    expect(compararHuellas(manifiesto, leer)).toEqual([]);
  });
  it("un archivo editado se nombra", () => {
    const editado = (ruta: string) => (ruta === "src/b.css" ? codificar("b editado") : leer(ruta));
    expect(compararHuellas(manifiesto, editado)).toEqual([{ ruta: "src/b.css", problema: "editado" }]);
  });
  it("un archivo que falta se nombra", () => {
    expect(compararHuellas(manifiesto, (ruta) => (ruta === "src/a.css" ? null : leer(ruta)))).toEqual([{ ruta: "src/a.css", problema: "falta" }]);
  });
});

describe("scripts/traer-sistema.mjs como proceso", () => {
  const correr = (extra: string[] = [], archivos: Record<string, string | Uint8Array> = flotaDeMentira(), leer: string[] = []) =>
    correrScript("traer-sistema.mjs", { archivos, args: ["{RAIZ}/flota", "--destino", "{RAIZ}/demo", ...extra], leer: ["demo/src/estilos/sistema/ORIGEN.json", ...leer] });

  it("copia los 13 archivos, escribe ORIGEN.json con sus huellas y avisa que el origen está pendiente", () => {
    const r = correr([], flotaDeMentira(), ["demo/src/estilos/sistema/tokens.css", "demo/src/sistema/teclado.ts", "demo/src/estilos/sistema/fuentes/LEEME.txt"]);
    expect(r.status).toBe(0);
    expect(r.leidos["demo/src/estilos/sistema/tokens.css"]).toBe(":root { --c-papel: #ffffff; }\n");
    expect(r.leidos["demo/src/sistema/teclado.ts"]).toBe("export const x = 1;\n");
    expect(r.leidos["demo/src/estilos/sistema/fuentes/LEEME.txt"]).toBe("texto de LEEME.txt\n");
    const m = JSON.parse(r.leidos["demo/src/estilos/sistema/ORIGEN.json"] ?? "null") as ReturnType<typeof armarManifiesto>;
    expect(m.repositorio).toBe("demo-control-flota");
    expect(m.commitPublico).toBeNull();
    expect(m.nota).toBe("origen pendiente de publicar");
    expect(Object.keys(m.archivos)).toHaveLength(13);
    expect(m.archivos["src/estilos/sistema/tokens.css"]).toBe(huella("tokens.css", codificar(":root { --c-papel: #ffffff; }\n")));
  });
  it("ORIGEN.json no lleva ninguna ruta local (viaja a la copia pública) y la salida no lo repite como dato del manifiesto", () => {
    const r = correr();
    expect(r.status).toBe(0);
    expect(contieneRutaLocal(r.leidos["demo/src/estilos/sistema/ORIGEN.json"] ?? "")).toBe(false);
  });
  it("con --commit-publico lo anota y sin nota", () => {
    const r = correr(["--commit-publico", "0123abc"]);
    expect(r.status).toBe(0);
    const m = JSON.parse(r.leidos["demo/src/estilos/sistema/ORIGEN.json"] ?? "null") as ReturnType<typeof armarManifiesto>;
    expect(m.commitPublico).toBe("0123abc");
    expect(m).not.toHaveProperty("nota");
  });
  it("rechaza un --commit-publico que es una ruta local y no escribe nada", () => {
    const r = correr(["--commit-publico", "D:\\wt\\flota-etapa2"]);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/commit/);
    expect(r.leidos["demo/src/estilos/sistema/ORIGEN.json"]).toBeNull();
  });
  it("si falta un archivo en la flota, falla diciendo cuál y no escribe nada", () => {
    const { ["flota/src/estilos/base.css"]: _, ...sinBase } = flotaDeMentira();
    const r = correr([], sinBase);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/src\/estilos\/base\.css/);
    expect(r.leidos["demo/src/estilos/sistema/ORIGEN.json"]).toBeNull();
  });
  it("borra del destino lo que la flota ya no tiene (una fuente retirada no queda de resto)", () => {
    const viejo = { ...flotaDeMentira(), "demo/src/estilos/sistema/fuentes/vieja.woff2": new Uint8Array([1]) };
    const r = correr([], viejo, ["demo/src/estilos/sistema/fuentes/vieja.woff2"]);
    expect(r.status).toBe(0);
    expect(r.leidos["demo/src/estilos/sistema/fuentes/vieja.woff2"]).toBeNull();
  });
  it("sin la ruta de la flota explica cómo se usa", () => {
    const r = correrScript("traer-sistema.mjs");
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Uso: .*traer-sistema/);
  });
  it("--verificar sale con 0 si las copias coinciden con sus huellas y con 1 si alguien editó una", () => {
    const tokens = ":root { --c-papel: #ffffff; }\n";
    const base = "body { margin: 0; }\n";
    const manifiesto = JSON.stringify(
      armarManifiesto({
        commitPublico: null,
        archivos: [
          { ruta: "src/estilos/sistema/tokens.css", huella: huella("tokens.css", codificar(tokens)) },
          { ruta: "src/estilos/sistema/base.css", huella: huella("base.css", codificar(base)) },
        ],
      }),
    );
    const verificar = (baseEnLaCopia: string) =>
      correrScript("traer-sistema.mjs", {
        archivos: { "demo/src/estilos/sistema/ORIGEN.json": manifiesto, "demo/src/estilos/sistema/tokens.css": tokens, "demo/src/estilos/sistema/base.css": baseEnLaCopia },
        args: ["--verificar", "--destino", "{RAIZ}/demo"],
      });
    expect(verificar(base).status).toBe(0);
    const mal = verificar("body { margin: 8px; }\n");
    expect(mal.status).toBe(1);
    expect(mal.stderr).toMatch(/src\/estilos\/sistema\/base\.css.*editado/);
  });
});

describe("el sistema compartido del repositorio", () => {
  const real = verificarSistema();
  // Hasta que T6 traiga el sistema no hay `ORIGEN.json` y esta prueba no corre; desde entonces falla si alguien edita una copia a mano.
  it.skipIf(!real.hay)("cada archivo copiado coincide con su huella de ORIGEN.json (las copias no se editan: se vuelve a correr traer-sistema)", () => {
    expect(real.problemas).toEqual([]);
  });
});
