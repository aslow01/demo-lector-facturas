// Registro corregido de ejemplo (P3, 14.7.2 y 14.7.3): lo que exportaría el sistema después de completar lo pendiente. Determinístico y ficticio. Con él, quitadas las copias y completada a
// mano la factura sin QR, las 21 del lote de ejemplo cierran.
import { describe, expect, it } from "vitest";
import { conciliar, leerRegistro, resumenConciliacion, type LecturaRegistro } from "../src/conciliacion.ts";
import { cuitValido } from "../src/cuit.ts";
import {
  CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO,
  hayDatosPropios,
  generarEjemplosCompletos,
  registroCorregidoEjemplo,
  registroEjemploCompleto,
} from "../src/ejemplos.ts";
import { crearFila, duplicadas, editarFila, quitarFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";

const HOY = new Date(2026, 10, 12, 12);

function lote(): Fila[] {
  return generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
}

function leer(texto: string): LecturaRegistro {
  const r = leerRegistro(texto);
  if (r instanceof Error) throw r;
  return r;
}

/** Completa a mano la fila sin QR con los datos de ejemplo, como lo haría el cajón. */
function completarLaSinQr(filas: Fila[]): Fila[] {
  const sinQr = filas.find((f) => f.origen === "ejemplo-11.png");
  if (sinQr === undefined) throw new Error("no está la fila sin QR");
  let actual = filas;
  for (const [campo, texto] of CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO) {
    const siguiente = editarFila(actual, sinQr.id, campo, texto);
    if (siguiente instanceof Error) throw siguiente;
    actual = siguiente;
  }
  return actual;
}

function quitarCopias(filas: Fila[]): Fila[] {
  return [...duplicadas(filas).keys()].reduce((acumulado, id) => quitarFila(acumulado, id), filas);
}

describe("registroCorregidoEjemplo", () => {
  it("se lee sin líneas inválidas y es determinístico (el mismo texto cada vez)", () => {
    const a = registroCorregidoEjemplo();
    expect(registroCorregidoEjemplo()).toBe(a);
    const lectura = leer(a);
    expect(lectura.lineasInvalidas).toEqual([]);
    expect(lectura.lineasImporteExcesivo).toEqual([]);
    expect(lectura.encabezadosDuplicados).toEqual([]);
    expect(lectura.registros.length).toBeGreaterThan(0);
  });

  it("deriva del registro de ejemplo completo: mismo encabezado, con las columnas del desglose", () => {
    const base = registroEjemploCompleto().split("\r\n")[0];
    expect(registroCorregidoEjemplo().split("\r\n")[0]).toBe(base);
  });

  it("ya no trae ningún comprobante cargado dos veces en el sistema", () => {
    expect(leer(registroCorregidoEjemplo()).clavesRepetidas).toEqual([]);
    expect(leer(registroEjemploCompleto()).clavesRepetidas).toHaveLength(1);
  });

  it("es ficticio: todos los CUIT son de la serie inventada de la demo", () => {
    for (const r of leer(registroCorregidoEjemplo()).registros) expect(r.cuit, `línea ${r.linea}`).toMatch(/^(30|33)990\d{6}$/);
  });

  it("no cambia lo que ya estaba bien: las once que cierran con el registro de ejemplo siguen cerrando", () => {
    const filas = lote();
    const antes = conciliar(filas, leer(registroEjemploCompleto()).registros, HOY);
    const despues = conciliar(filas, leer(registroCorregidoEjemplo()).registros, HOY);
    for (const f of filas) if (antes.porFila.get(f.id)?.tipo === "ya-cargada") expect(despues.porFila.get(f.id)?.tipo, `fila ${f.id}`).toBe("ya-cargada");
  });

  it("corrige lo que estaba mal: las dos mal cargadas, las dos que faltaban y las tres dudosas pasan a cerrar", () => {
    const filas = lote();
    const antes = conciliar(filas, leer(registroEjemploCompleto()).registros, HOY);
    const despues = conciliar(filas, leer(registroCorregidoEjemplo()).registros, HOY);
    const cambian = filas.filter((f) => {
      const t = antes.porFila.get(f.id)?.tipo;
      return t === "falta" || t === "otro-importe" || t === "otro-emisor" || t === "revisar";
    });
    expect(cambian).toHaveLength(7);
    for (const f of cambian) expect(despues.porFila.get(f.id)?.tipo, `fila ${f.id}`).toBe("ya-cargada");
  });

  it("lo que ninguna corrección arregla sigue igual: las copias de la planilla y la factura sin QR", () => {
    const filas = lote();
    const despues = conciliar(filas, leer(registroCorregidoEjemplo()).registros, HOY);
    const resumen = resumenConciliacion(filas, despues);
    expect(resumen.duplicadas).toBe(2);
    expect(resumen.noConciliables).toBe(1);
    expect(filas.filter((f) => despues.porFila.get(f.id)?.tipo === "duplicada")).toHaveLength(2);
  });

  it("CON EL REGISTRO CORREGIDO Y LA FACTURA 11 COMPLETADA, TODO CIERRA (quitadas las dos copias de la planilla)", () => {
    const filas = completarLaSinQr(quitarCopias(lote()));
    expect(filas).toHaveLength(19);
    const c = conciliar(filas, leer(registroCorregidoEjemplo()).registros, HOY);
    for (const f of filas) expect(c.porFila.get(f.id)?.tipo, `fila ${f.id} (${f.origen})`).toBe("ya-cargada");
  });

  it("el orden inverso da lo mismo: primero completar la factura 11 y después cruzar el registro corregido", () => {
    const completada = completarLaSinQr(lote());
    const c = conciliar(completada, leer(registroCorregidoEjemplo()).registros, HOY);
    const noCierran = completada.filter((f) => c.porFila.get(f.id)?.tipo !== "ya-cargada").map((f) => f.id);
    expect(noCierran).toEqual([5, 21]); // solo las dos copias
  });

  it("completar la 11 sin el registro corregido no la cierra: falta cargarla", () => {
    const completada = completarLaSinQr(lote());
    const c = conciliar(completada, leer(registroEjemploCompleto()).registros, HOY);
    expect(c.porFila.get(11)?.tipo).toBe("falta");
  });

  it("los datos de la factura 11 son ficticios y válidos para el cajón (cada campo se interpreta)", () => {
    const campos = CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO.map(([campo]) => campo);
    expect(campos).toEqual(expect.arrayContaining(["cuit", "tipoCmp", "ptoVta", "nroCmp", "fecha", "importe"]));
    const completada = completarLaSinQr(lote()).find((f) => f.id === 11);
    expect(completada?.datos.cuit).toHaveLength(11);
    expect(cuitValido(completada?.datos.cuit ?? "")).toBe(true);
  });

  it("el cruce con el registro corregido deja las dos líneas «no recibidas» del ejemplo, que no son facturas", () => {
    const filas = lote();
    const c = conciliar(filas, leer(registroCorregidoEjemplo()).registros, HOY);
    expect(c.soloEnRegistro.length).toBeGreaterThanOrEqual(2);
  });
});

describe("hayDatosPropios", () => {
  it("el lote de ejemplo no es propio; una fila que cargó la persona, sí; sin filas, no", () => {
    expect(hayDatosPropios(lote())).toBe(false);
    expect(hayDatosPropios([...lote(), crearFila(30, "factura-julio.pdf", null)])).toBe(true);
    expect(hayDatosPropios([crearFila(1, "ejemplo-01.png", null)])).toBe(true); // un archivo propio con ese nombre, sin el caso, no es del ejemplo (QA B4)
    expect(hayDatosPropios([])).toBe(false);
  });
});
