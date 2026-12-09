import { describe, expect, it } from "vitest";
import { comprobanteVacio } from "../src/comprobante.ts";
import type { ClaveRepetida, Conciliacion, Registro, Resultado } from "../src/conciliacion.ts";
import { conteosDeLaMesa, filtroVisible, pasaElFiltroDeCruce, renglonesSoloDelSistema } from "../src/mesa.ts";
import { crearFila } from "../src/planilla.ts";
import { VER_DE_CRUCE } from "../src/enrutador.ts";

const filas = Array.from({ length: 6 }, (_, i) => crearFila(i + 1, "f.pdf", { ...comprobanteVacio(), nroCmp: i + 1 }));
const resultados: Resultado[] = [
  { tipo: "ya-cargada" },
  { tipo: "falta" },
  { tipo: "otro-importe", importeFila: 1, importeRegistro: 2 },
  { tipo: "otro-emisor", cuitRegistro: "27123456780" },
  { tipo: "duplicada", original: 1 },
  { tipo: "no-conciliable" },
];
const registro = (linea: number): Registro => ({ cuit: "30990001010", tipoCmp: 1, ptoVta: 1, nroCmp: linea, importe: 10, linea });
const conciliacion: Conciliacion = {
  porFila: new Map(filas.map((f, i) => [f.id, resultados[i] as Resultado])),
  soloEnRegistro: [registro(7), registro(8)],
};
const repetida: ClaveRepetida = { registro: registro(9), veces: 2, lineas: [9, 10] };

describe("mesa de cruce: conteos de los filtros", () => {
  const c = conteosDeLaMesa(filas, conciliacion, [repetida]);

  it("«Todas» cuenta las facturas recibidas y vale lo mismo que la regla (T3c)", () => {
    expect(c.todas).toBe(6);
    expect(c.cierran + c.abiertas).toBe(c.todas);
  });

  it("los materiales suman las que no cierran", () => {
    expect(c.falta + c.duplicada + c.mal + c.revisar + c.sinqr).toBe(c.abiertas);
    expect(c).toMatchObject({ cierran: 1, abiertas: 5, falta: 1, duplicada: 1, mal: 2, revisar: 0, sinqr: 1 });
  });

  it("los renglones del registro que no son facturas van aparte y no suman a «Todas»", () => {
    expect(c.sistema).toBe(3);
    expect(c.todas).toBe(6);
  });

  it("sin cruce todo es cero", () => {
    expect(conteosDeLaMesa(filas, null)).toMatchObject({ todas: 0, abiertas: 0, sistema: 0 });
  });
});

describe("mesa de cruce: qué muestra cada filtro", () => {
  const pasan = (ver: (typeof VER_DE_CRUCE)[number]): number[] => filas.filter((f) => pasaElFiltroDeCruce(ver, conciliacion.porFila.get(f.id))).map((f) => f.id);

  it("todas, no cierran y cierran", () => {
    expect(pasan("todas")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(pasan("abiertas")).toEqual([2, 3, 4, 5, 6]);
    expect(pasan("cierran")).toEqual([1]);
  });

  it("cada material muestra las suyas (mal cargadas junta otro importe y otro emisor)", () => {
    expect(pasan("falta")).toEqual([2]);
    expect(pasan("mal")).toEqual([3, 4]);
    expect(pasan("duplicada")).toEqual([5]);
    expect(pasan("sinqr")).toEqual([6]);
    expect(pasan("revisar")).toEqual([]);
  });

  it("«Solo en el sistema» no muestra facturas", () => {
    expect(pasan("sistema")).toEqual([]);
  });

  it("una fila sin resultado no pasa ningún filtro", () => {
    for (const ver of VER_DE_CRUCE) expect(pasaElFiltroDeCruce(ver, undefined)).toBe(false);
  });
});

describe("renglones solo del sistema", () => {
  it("primero los no recibidos y después los cargados dos veces", () => {
    const r = renglonesSoloDelSistema(conciliacion, [repetida]);
    expect(r.map((x) => x.tipo)).toEqual(["no-recibido", "no-recibido", "dos-veces"]);
  });
  it("sin cruce no hay renglones", () => expect(renglonesSoloDelSistema(null, [repetida])).toEqual([]));
});

describe("filtroVisible: con cero, el filtro se oculta (14.10.3), salvo Todas, Cierran y el que está elegido", () => {
  it("con facturas de ese tipo, se ve", () => {
    expect(filtroVisible("mal", 2, "todas")).toBe(true);
  });
  it("sin ninguna, se oculta: en «Conciliado» no quedan seis filtros en 0", () => {
    for (const clave of ["abiertas", "falta", "duplicada", "mal", "revisar", "sinqr", "sistema"] as const) expect(filtroVisible(clave, 0, "todas"), clave).toBe(false);
  });
  it("«Todas» y «Cierran» se ven siempre", () => {
    expect(filtroVisible("todas", 0, "todas")).toBe(true);
    expect(filtroVisible("cierran", 0, "todas")).toBe(true);
  });
  it("el filtro elegido se ve aunque esté en cero: quien llegó por una dirección no pierde dónde está", () => {
    expect(filtroVisible("mal", 0, "mal")).toBe(true);
  });
});
