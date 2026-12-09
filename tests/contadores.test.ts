// Contadores del menú por módulo (14.4.2): «no cierran», filas de la planilla e «impagas»; los calcula T7 de los resultados, no el maquetador. Siempre en tinta (eso es de la hoja de estilos);
// acá, el número y el nombre accesible. Con cero, el contador muestra «0» (no desaparece); sin datos, no hay contador.
import { describe, expect, it } from "vitest";
import { comprobanteVacio } from "../src/comprobante.ts";
import { conciliar, leerRegistro } from "../src/conciliacion.ts";
import { contadoresDelMenu } from "../src/contadores.ts";
import { conciliarPagos, facturasDeFilas } from "../src/cuentas-a-pagar.ts";
import { generarEjemplosCompletos, registroEjemploCompleto } from "../src/ejemplos.ts";
import { extractoEjemplo } from "../src/ejemplos-pagos.ts";
import { leerExtracto } from "../src/extracto.ts";
import { crearFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";
import { construirRegla, type ReglaDeConciliacion } from "../src/regla.ts";
import { construirReglaDeSaldo, type ReglaDeSaldo } from "../src/regla-saldo.ts";

const HOY = new Date(2026, 10, 12, 12);

function lote(): Fila[] {
  return generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
}

function reglaDeEjemplo(filas: Fila[] = lote()): ReglaDeConciliacion {
  const lectura = leerRegistro(registroEjemploCompleto());
  if (lectura instanceof Error) throw lectura;
  return construirRegla({ filas, conciliacion: conciliar(filas, lectura.registros, HOY), lineasDelRegistro: lectura.registros.length, hoy: HOY });
}

function saldoDeEjemplo(filas: Fila[] = lote(), conPagos = true): ReglaDeSaldo {
  const { facturas } = facturasDeFilas(filas);
  const extracto = leerExtracto(extractoEjemplo());
  if (extracto instanceof Error) throw extracto;
  return construirReglaDeSaldo({ conciliacion: conciliarPagos(facturas, conPagos ? extracto.pagos : [], { hoy: "2026-11-12", umbralAntiguedad: 30 }), umbral: 30 });
}

describe("con el lote de ejemplo", () => {
  const filas = lote();
  const c = contadoresDelMenu({ filas, regla: reglaDeEjemplo(filas), saldo: saldoDeEjemplo(filas) });

  it("Carga no lleva contador", () => {
    expect(c.carga).toEqual({ valor: null, nombre: "Carga" });
  });

  it("Cruce: las facturas que no cierran (10 de 21)", () => {
    expect(c.cruce).toEqual({ valor: 10, nombre: "Cruce, 10 no cierran" });
  });

  it("Planilla: las filas de la planilla", () => {
    expect(c.planilla).toEqual({ valor: 21, nombre: "Planilla, 21 comprobantes" });
  });

  it("Pagos: las facturas por pagar, impagas y parciales (9 de 16)", () => {
    expect(c.pagos).toEqual({ valor: 9, nombre: "Pagos, 9 por pagar" });
  });
});

describe("singular, cero y sin datos", () => {
  it("una sola que no cierra, una sola fila: singular", () => {
    const filas = lote().slice(3, 4); // la 4: falta cargar
    const c = contadoresDelMenu({ filas, regla: reglaDeEjemplo(filas), saldo: saldoDeEjemplo(filas, false) });
    expect(c.cruce).toEqual({ valor: 1, nombre: "Cruce, 1 no cierra" });
    expect(c.planilla).toEqual({ valor: 1, nombre: "Planilla, 1 comprobante" });
  });

  it("todas cierran: el contador muestra «0» y el nombre dice «todas cierran»", () => {
    const filas = lote().filter((f) => [1, 3, 12, 13].includes(f.id));
    const c = contadoresDelMenu({ filas, regla: reglaDeEjemplo(filas), saldo: null });
    expect(c.cruce).toEqual({ valor: 0, nombre: "Cruce, todas cierran" });
  });

  it("todo pagado: «0» y «todo pagado»", () => {
    const filas = [crearFila(1, "ejemplo-01.png", { ...comprobanteVacio(), cuit: "30990000014", tipoCmp: 1, ptoVta: 1, nroCmp: 5, fecha: "2026-11-10", importe: 1000, moneda: "PES" })];
    const { facturas } = facturasDeFilas(filas);
    const pago = { linea: 2, fecha: "2026-11-11", importe: 1000, cuit: "30990000014", referencia: "FA 0001-00000005", concepto: "", cargo: "a", autorizo: "b", operacion: "1" };
    const saldo = construirReglaDeSaldo({ conciliacion: conciliarPagos(facturas, [pago], { hoy: "2026-11-12", umbralAntiguedad: 30 }), umbral: 30 });
    expect(contadoresDelMenu({ filas, regla: null, saldo }).pagos).toEqual({ valor: 0, nombre: "Pagos, todo pagado" });
  });

  it("sin datos no hay contador de nada y los nombres son los del destino", () => {
    const c = contadoresDelMenu({ filas: [], regla: reglaDeEjemplo([]), saldo: null });
    expect(c.cruce).toEqual({ valor: null, nombre: "Cruce" });
    expect(c.planilla).toEqual({ valor: null, nombre: "Planilla" });
    expect(c.pagos).toEqual({ valor: null, nombre: "Pagos" });
  });

  it("facturas sin registro: Cruce sin contador (no hay cruce), pero la Planilla cuenta sus filas", () => {
    const filas = lote();
    const regla = construirRegla({ filas, conciliacion: null, lineasDelRegistro: null });
    const c = contadoresDelMenu({ filas, regla, saldo: null });
    expect(c.cruce).toEqual({ valor: null, nombre: "Cruce" });
    expect(c.planilla.valor).toBe(21);
  });

  it("con un extracto sin facturas que se concilien: Pagos sin contador", () => {
    const saldo = construirReglaDeSaldo({ conciliacion: conciliarPagos([], [], { hoy: "2026-11-12" }), umbral: 30 });
    expect(contadoresDelMenu({ filas: lote(), regla: null, saldo }).pagos).toEqual({ valor: null, nombre: "Pagos" });
  });

  it("sin extracto: «Pagos», sin contador (decir «todas por pagar» sería un dato falso)", () => {
    expect(contadoresDelMenu({ filas: lote(), regla: null, saldo: null }).pagos).toEqual({ valor: null, nombre: "Pagos" });
  });

  it("el nombre accesible dice el número entero, con miles", () => {
    const filas = Array.from({ length: 1250 }, (_, i) => crearFila(i + 1, `ejemplo-${i}.png`, null));
    expect(contadoresDelMenu({ filas, regla: null, saldo: null }).planilla).toEqual({ valor: 1250, nombre: "Planilla, 1.250 comprobantes" });
  });
});
