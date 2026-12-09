// La «Regla de saldo» de Pagos (14.9): mide PESOS (la mordaza es lo pagado a facturas, la zona es lo que falta pagar), con la cifra «Falta pagar» encima. Cada total se puede reconstruir desde la
// pantalla (14.9.4): la planilla = lo que se concilia + lo que queda afuera. Los números son los del lote de ejemplo (21 facturas, 16 se concilian, extracto de 10 pagos).
import { describe, expect, it } from "vitest";
import { conciliarPagos, facturasDeFilas, type ConciliacionPagos, type FacturaAPagar, type FacturaOmitida } from "../src/cuentas-a-pagar.ts";
import { generarEjemplosCompletos } from "../src/ejemplos.ts";
import { extractoEjemplo } from "../src/ejemplos-pagos.ts";
import { leerExtracto, type Pago } from "../src/extracto.ts";
import { crearFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";
import { construirReglaDeSaldo, divisionesEnPesos, enPesosDeLaEscala, resumenFueraDePagos } from "../src/regla-saldo.ts";

const HOY = new Date(2026, 10, 12, 12);

function lote(): Fila[] {
  return generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
}

function pagosDeEjemplo(): Pago[] {
  const l = leerExtracto(extractoEjemplo());
  if (l instanceof Error) throw l;
  return l.pagos;
}

function ejemplo(umbral = 30): { filas: Fila[]; omitidas: FacturaOmitida[]; conciliacion: ConciliacionPagos } {
  const filas = lote();
  const { facturas, omitidas } = facturasDeFilas(filas);
  return { filas, omitidas, conciliacion: conciliarPagos(facturas, pagosDeEjemplo(), { hoy: "2026-11-12", umbralAntiguedad: umbral }) };
}

/** `n` facturas de $ 1.000 en pesos, todas del mismo proveedor, y el extracto que se diga. */
function sintetico(n: number, pagos: Pago[] = []): ConciliacionPagos {
  const facturas: FacturaAPagar[] = Array.from({ length: n }, (_, i) => ({
    id: i + 1, cuit: "30990000014", tipoCmp: 1, ptoVta: 1, nroCmp: i + 1, fecha: "2026-11-10", importe: 1000,
  }));
  return conciliarPagos(facturas, pagos, { hoy: "2026-11-12", umbralAntiguedad: 30 });
}

function pagoDe(linea: number, importe: number, nroCmp: number): Pago {
  return { linea, fecha: "2026-11-11", importe, cuit: "30990000014", referencia: `FA 0001-${String(nroCmp).padStart(8, "0")}`, concepto: "", cargo: "ana.demo", autorizo: "bruno.demo", operacion: `OP${linea}` };
}

describe("el lote de ejemplo: lo que dice la regla de saldo", () => {
  const { conciliacion } = ejemplo();
  const regla = construirReglaDeSaldo({ conciliacion, umbral: 30 });

  it("mide pesos: 16 facturas por $ 577.426,19, pagado $ 361.490,54 y faltan $ 215.935,65", () => {
    expect(regla.estado).toBe("medida");
    expect(regla.facturas).toBe(16);
    expect(regla.totalCentavos).toBe(57_742_619);
    expect(regla.pagadoCentavos).toBe(36_149_054);
    expect(regla.faltaCentavos).toBe(21_593_565);
    expect(regla.medidaPagado).toBeCloseTo(36_149_054 / 57_742_619, 10);
  });

  it("la cifra monumental es lo que falta pagar, sin tambores, y la mordaza lo pagado (E1, E5)", () => {
    expect(regla.rotuloDeLaCifra).toBe("Falta pagar");
    expect(regla.cifra).toBe("$ 215.935,65");
    expect(regla.mordaza).toEqual({ rotulo: "Pagado", importe: "$ 361.490,54" });
    expect(regla.lectura).toBe("Pagado $ 361.490,54 de $ 577.426,19 · 16 facturas en pesos · el extracto suma $ 522.961,04 en 10 pagos: la diferencia está en las excepciones");
  });

  it("la cota dice cuántas facturas faltan pagar, y es el único lugar donde se dice (E9)", () => {
    expect(regla.porPagar).toBe(9);
    expect(regla.cota).toBe("9 facturas por pagar");
  });

  it("tres tramos, cada factura en uno solo: 7 impagas recientes, 1 con pago parcial y 1 con 30 días o más", () => {
    expect(regla.tramos.map((t) => [t.material, t.cantidad])).toEqual([["impaga", 7], ["parcial", 1], ["antigua", 1]]);
    expect(regla.tramos.reduce((s, t) => s + t.cantidad, 0)).toBe(regla.porPagar);
  });

  it("los tramos miden lo que falta (su saldo) sobre el total en pesos, y suman lo que falta pagar", () => {
    const [impaga, parcial, antigua] = regla.tramos;
    expect(impaga?.saldoCentavos).toBe(18_483_540);
    expect(parcial?.saldoCentavos).toBe(2_175_000);
    expect(antigua?.saldoCentavos).toBe(935_025);
    expect(regla.tramos.reduce((s, t) => s + t.saldoCentavos, 0)).toBe(regla.faltaCentavos);
    for (const t of regla.tramos) expect(t.medida).toBeCloseTo(t.saldoCentavos / regla.totalCentavos, 10);
  });

  it("palabras y nombres de tramo, con el umbral que sale de los datos (E2)", () => {
    const [impaga, parcial, antigua] = regla.tramos;
    expect(impaga?.palabra).toBe("Impagas recientes");
    expect(impaga?.nombre).toBe("Impagas recientes: 7 facturas, $ 184.835,40. Ver en la tabla las que faltan pagar.");
    expect(parcial?.palabra).toBe("Con pago parcial");
    expect(parcial?.nombre).toBe("Con pago parcial: 1 factura, saldo $ 21.750,00. Ver en la tabla las que faltan pagar.");
    expect(antigua?.palabra).toBe("Con 30 días o más");
    expect(antigua?.nombre).toBe("Con 30 días o más: 1 factura, $ 9.350,25. Ver en la tabla las que faltan pagar.");
    expect(impaga?.importe).toBe("$ 184.835,40");
  });

  it("el umbral que se cambia mueve las facturas de un tramo a otro", () => {
    const e = ejemplo(20);
    const r = construirReglaDeSaldo({ conciliacion: e.conciliacion, umbral: 20 });
    expect(r.tramos.find((t) => t.material === "antigua")?.palabra).toBe("Con 20 días o más");
    expect(r.tramos.find((t) => t.material === "antigua")?.cantidad).toBeGreaterThan(1);
    expect(r.tramos.reduce((s, t) => s + t.cantidad, 0)).toBe(9);
  });

  it("la conclusión para lectores dice cuánto falta, de cuánto, en cuántas facturas y por qué (E7)", () => {
    expect(regla.conclusion).toBe("Falta pagar $ 215.935,65 de $ 577.426,19 en 16 facturas en pesos: 7 impagas recientes, 1 con pago parcial y 1 con 30 días o más. Se pagaron $ 361.490,54.");
    expect(regla.titulo).toBe("Resultado de los pagos");
  });

  it("la nota de monedas es la de E6: solo se concilian facturas en pesos", () => {
    expect(regla.notaDeMonedas).toBe("Solo se concilian facturas en pesos: el extracto no trae moneda.");
  });
});

describe("estados límite", () => {
  it("sin extracto cargado: no hay regla", () => {
    const r = construirReglaDeSaldo({ conciliacion: null, umbral: 30 });
    expect(r.estado).toBe("sin-extracto");
    expect(r.tramos).toEqual([]);
    expect(r.cota).toBeNull();
  });

  it("sin facturas que se puedan conciliar: no hay regla", () => {
    const r = construirReglaDeSaldo({ conciliacion: sintetico(0, [pagoDe(2, 1000, 1)]), umbral: 30 });
    expect(r.estado).toBe("sin-facturas");
    expect(r.facturas).toBe(0);
  });

  it("todo pagado: la cifra dice «Todo pagado», sin cota ni tramos", () => {
    const r = construirReglaDeSaldo({ conciliacion: sintetico(2, [pagoDe(2, 1000, 1), pagoDe(3, 1000, 2)]), umbral: 30 });
    expect(r.estado).toBe("todo-pagado");
    expect(r.cifra).toBe("Todo pagado");
    expect(r.cota).toBeNull();
    expect(r.tramos).toEqual([]);
    expect(r.medidaPagado).toBe(1);
    expect(r.conclusion).toBe("Las 2 facturas en pesos están pagadas.");
    expect(construirReglaDeSaldo({ conciliacion: sintetico(1, [pagoDe(2, 1000, 1)]), umbral: 30 }).conclusion).toBe("La factura en pesos está pagada.");
  });

  it("nada pagado: mordaza de ancho cero y la lectura dice «Pagado $ 0,00 de …»", () => {
    const r = construirReglaDeSaldo({ conciliacion: sintetico(3, []), umbral: 30 });
    expect(r.estado).toBe("medida");
    expect(r.medidaPagado).toBe(0);
    expect(r.lectura).toBe("Pagado $ 0,00 de $ 3.000,00 · 3 facturas en pesos · ningún pago en el extracto");
    expect(r.cifra).toBe("$ 3.000,00");
    expect(r.cota).toBe("3 facturas por pagar");
    expect(r.tramos.map((t) => [t.material, t.cantidad])).toEqual([["impaga", 3]]);
  });

  it("una sola factura por pagar: singular", () => {
    const r = construirReglaDeSaldo({ conciliacion: sintetico(1, []), umbral: 30 });
    expect(r.cota).toBe("1 factura por pagar");
    expect(r.lectura).toContain("· 1 factura en pesos");
    expect(r.conclusion).toBe("Falta pagar $ 1.000,00 de $ 1.000,00 en 1 factura en pesos: 1 impaga reciente. Se pagaron $ 0,00.");
  });

  it("si el extracto suma lo mismo que lo pagado a facturas, lo dice sin la nota de excepciones", () => {
    const r = construirReglaDeSaldo({ conciliacion: sintetico(3, [pagoDe(2, 1000, 1)]), umbral: 30 });
    expect(r.lectura).toBe("Pagado $ 1.000,00 de $ 3.000,00 · 3 facturas en pesos · 1 pago en el extracto");
  });

  it("300 facturas y 280 pagos: los números siguen cuadrando, con miles", () => {
    const pagos = Array.from({ length: 280 }, (_, i) => pagoDe(i + 2, 1000, i + 1));
    const r = construirReglaDeSaldo({ conciliacion: sintetico(300, pagos), umbral: 30 });
    expect(r.facturas).toBe(300);
    expect(r.totalCentavos).toBe(30_000_000);
    expect(r.pagadoCentavos).toBe(28_000_000);
    expect(r.porPagar).toBe(20);
    expect(r.cifra).toBe("$ 20.000,00");
    expect(r.lectura).toBe("Pagado $ 280.000,00 de $ 300.000,00 · 300 facturas en pesos · 280 pagos en el extracto");
    expect(r.medidaPagado + r.tramos.reduce((s, t) => s + t.medida, 0)).toBeCloseTo(1, 10);
  });
});

describe("renglón de totales y facturas que quedan afuera (14.9.4)", () => {
  const e = ejemplo();

  it("planilla = conciliadas + omitidas, en el lote de 21", () => {
    const r = resumenFueraDePagos(e.omitidas, e.filas);
    expect(r.afuera).toBe(5);
    expect(e.conciliacion.facturas.length + r.afuera).toBe(e.filas.length);
  });

  it("agrupa por motivo, con su cantidad, en el orden de E12", () => {
    const r = resumenFueraDePagos(e.omitidas, e.filas);
    expect(r.grupos.map((g) => [g.motivo, g.cantidad, g.titulo])).toEqual([
      ["otra-moneda", 1, "En dólares · 1"],
      ["copia", 2, "Copias en la planilla · 2"],
      ["sin-importe", 1, "Sin importe · 1"],
      ["faltan-datos", 1, "Faltan datos del comprobante · 1"],
    ]);
  });

  it("cada grupo conoce las filas que lo forman: el globo de la pieza y el renglón dicen el mismo número", () => {
    const r = resumenFueraDePagos(e.omitidas, e.filas);
    expect(r.grupos.reduce((s, g) => s + g.ids.length, 0)).toBe(r.afuera);
    expect(r.grupos.find((g) => g.motivo === "copia")?.ids).toEqual([5, 21]);
  });

  it("el renglón de totales cuenta la historia: 21 en la planilla, 16 se concilian y 5 quedan afuera (por cantidad, hasta tres motivos)", () => {
    const r = resumenFueraDePagos(e.omitidas, e.filas);
    expect(r.texto).toBe("21 facturas en la planilla: 16 se concilian con pagos y 5 quedan afuera (2 copias, 1 en dólares, 1 sin importe y 1 más)");
    expect(r.texto).not.toContain("Ver por qué");
    expect(r.enlace).toBe("Ver por qué");
    expect(r.nombreDelEnlace).toBe("Ver por qué quedan afuera 5 facturas");
  });

  it("sin ninguna afuera, el renglón lo dice y no hay enlace", () => {
    const r = resumenFueraDePagos([], [], 21);
    expect(r.afuera).toBe(0);
    expect(r.texto).toBe("Las 21 facturas de la planilla se concilian con pagos.");
    expect(r.enlace).toBeNull();
    expect(r.nombreDelEnlace).toBeNull();
  });

  it("una sola afuera: singular", () => {
    const una = resumenFueraDePagos([{ id: 1, motivo: "No tiene un importe mayor que cero.", codigo: "sin-importe" }], [], 3);
    expect(una.texto).toBe("3 facturas en la planilla: 2 se concilian con pagos y 1 queda afuera (1 sin importe)");
    expect(una.nombreDelEnlace).toBe("Ver por qué queda afuera 1 factura");
  });

  it("clasifica cada motivo que produce `facturasDeFilas` (si cambiara un texto, esta prueba lo avisa)", () => {
    const filas = lote();
    const base = filas[0] as Fila;
    const con = (id: number, cambios: Partial<Fila["datos"]>): Fila => ({ ...base, id, datos: { ...base.datos, nroCmp: 9000 + id, ...cambios } });
    const casos: Fila[] = [
      con(101, { tipoCmp: 3 }), // nota de crédito
      con(102, { moneda: "DOL" }),
      con(103, { importe: 0.01 }), // bajo la tolerancia
      con(104, { importe: null }),
      con(105, { ptoVta: null }),
      { ...base, id: 106 }, // copia de la primera de la lista
    ];
    const { omitidas } = facturasDeFilas([base, ...casos]);
    const r = resumenFueraDePagos(omitidas, [base, ...casos]);
    expect(r.afuera).toBe(omitidas.length);
    expect(r.grupos.map((g) => g.motivo).sort()).toEqual(["bajo-tolerancia", "copia", "faltan-datos", "nota-de-credito", "otra-moneda", "sin-importe"]);
  });

  it("el agrupado sigue al código de la omisión, no a la frase: cambiar el texto no cambia el grupo", () => {
    const r = resumenFueraDePagos([{ id: 1, motivo: "Una frase distinta de cualquiera conocida.", codigo: "copia" }], [], 1);
    expect(r.grupos).toEqual([{ motivo: "copia", cantidad: 1, titulo: "Copias en la planilla · 1", etiqueta: "1 copia", ids: [1] }]);
  });

  it("con cuatro motivos o más, el renglón nombra los tres principales y suma «y N más»: los números se reconstruyen", () => {
    const omitidas: FacturaOmitida[] = [
      { id: 1, motivo: "x", codigo: "copia" }, { id: 2, motivo: "x", codigo: "copia" }, { id: 3, motivo: "x", codigo: "otra-moneda" },
      { id: 4, motivo: "x", codigo: "sin-importe" }, { id: 5, motivo: "x", codigo: "faltan-datos" }, { id: 6, motivo: "x", codigo: "nota-de-credito" },
    ];
    const r = resumenFueraDePagos(omitidas, [], 10);
    expect(r.texto).toBe("10 facturas en la planilla: 4 se concilian con pagos y 6 quedan afuera (2 copias, 1 en otra moneda, 1 sin importe y 2 más)");
  });

  it("con tres motivos o menos no hay «y N más»", () => {
    const r = resumenFueraDePagos([{ id: 1, motivo: "x", codigo: "copia" }, { id: 2, motivo: "x", codigo: "sin-importe" }], [], 5);
    expect(r.texto).toBe("5 facturas en la planilla: 3 se concilian con pagos y 2 quedan afuera (1 copia, 1 sin importe)");
  });

  it("300 facturas: se concilian 279 y quedan 21 afuera; los miles y los números cuadran", () => {
    const omitidas: FacturaOmitida[] = Array.from({ length: 21 }, (_, i) => ({ id: i + 1, motivo: "Duplicada en la planilla: ya cuenta la primera.", codigo: "copia" }));
    const r = resumenFueraDePagos(omitidas, [], 300);
    expect(r.texto).toBe("300 facturas en la planilla: 279 se concilian con pagos y 21 quedan afuera (21 copias)");
  });
});

describe("los números de la escala no llevan «,00» cuando son redondos", () => {
  it("una marca redonda va sin centavos; el total, con los suyos", () => {
    expect(enPesosDeLaEscala(10_000_000)).toBe("$ 100.000");
    expect(enPesosDeLaEscala(50_000_000)).toBe("$ 500.000");
    expect(enPesosDeLaEscala(0)).toBe("$ 0");
    expect(enPesosDeLaEscala(57_742_619)).toBe("$ 577.426,19");
    expect(enPesosDeLaEscala(57_742_610)).toBe("$ 577.426,10");
  });
});

describe("la escala en pesos (14.9.1): marcas redondas de 1, 2 o 5 por potencia de diez", () => {
  const sinSeparacion = (d: ReturnType<typeof divisionesEnPesos>, ancho: number, total: number) =>
    d.marcas.slice(1).every((m, i) => ((m - (d.marcas[i] ?? 0)) * ancho) / total >= 6 - 1e-9);

  it("16 facturas ($ 577.426,19) a 1.148 px: una marca redonda, a 6 px o más de la anterior, y números que dejan 5 rem", () => {
    const d = divisionesEnPesos(57_742_619, 1148);
    expect([1, 2, 5]).toContain(Number(String(d.pasoCentavos)[0]));
    expect(String(d.pasoCentavos).slice(1)).toMatch(/^0*$/);
    expect(sinSeparacion(d, 1148, 57_742_619)).toBe(true);
    expect(d.marcas[0]).toBe(0);
    expect(d.marcas.at(-1)).toBeLessThanOrEqual(57_742_619);
    for (let i = 1; i < d.conNumero.length; i++) expect(((d.conNumero[i] ?? 0) - (d.conNumero[i - 1] ?? 0)) * 1148 / 57_742_619).toBeGreaterThanOrEqual(80);
    expect(d.pasoMarca).toBeCloseTo(d.pasoCentavos / 57_742_619, 10);
  });

  it("nunca se numera el $ 0 ni el total (se ven siempre) ni lo que queda a menos de 5 rem del total", () => {
    for (const [total, ancho] of [[57_742_619, 1148], [57_742_619, 316], [30_000_000, 346], [100_000, 720]] as const) {
      const d = divisionesEnPesos(total, ancho);
      for (const n of d.conNumero) {
        expect(n).toBeGreaterThan(0);
        expect(n).toBeLessThan(total);
        expect(((total - n) * ancho) / total).toBeGreaterThanOrEqual(80);
      }
    }
  });

  it("una factura de $ 1.000: marcas redondas y sin amontonarse", () => {
    const d = divisionesEnPesos(100_000, 316);
    expect(sinSeparacion(d, 316, 100_000)).toBe(true);
    expect(d.marcas.length).toBeGreaterThan(1);
  });

  it("300 facturas de $ 1.000 ($ 300.000) a 316 px: pocas marcas, nunca más de las que entran", () => {
    const d = divisionesEnPesos(30_000_000, 316);
    expect(d.marcas.length).toBeLessThanOrEqual(Math.floor(316 / 6) + 1);
    expect(sinSeparacion(d, 316, 30_000_000)).toBe(true);
  });

  it("un total de apenas 3 centavos (un centavo por encima de la tolerancia): marcas de 1 centavo, sin tirar", () => {
    const d = divisionesEnPesos(3, 316);
    expect(d.pasoCentavos).toBe(1);
    expect(d.marcas).toEqual([0, 1, 2, 3]);
  });

  it("sin total o sin ancho no hay nada que dibujar", () => {
    expect(divisionesEnPesos(0, 316).marcas).toEqual([]);
    expect(divisionesEnPesos(100, 0).marcas).toEqual([]);
    expect(divisionesEnPesos(-5, 316).marcas).toEqual([]);
    expect(divisionesEnPesos(Number.NaN, 316).marcas).toEqual([]);
  });
});
