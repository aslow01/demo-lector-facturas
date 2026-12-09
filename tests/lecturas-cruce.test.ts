// Lecturas de la mesa de cruce que antes no tenían dueño (crítica 4): la antigüedad con umbral (plegada bajo la regla), la diferencia entre importes (la lectura que bajó de lugar, a la mesa)
// y la línea del registro de cada factura («línea 3»). Todo sale del resultado de `conciliacion.ts`, sin cifras fijas.
import { describe, expect, it } from "vitest";
import { FECHA_REFERENCIA_EJEMPLO } from "../src/antiguedad.ts";
import { conciliar, leerRegistro, type Conciliacion, type Registro } from "../src/conciliacion.ts";
import { generarEjemplosCompletos, registroEjemploCompleto } from "../src/ejemplos.ts";
import { diferenciaParaLaMesa, indiceDeRegistros, lecturaDeAntiguedad, lineaDelSistema, registroDeLaFila } from "../src/lecturas-cruce.ts";
import { crearFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";

const HOY = new Date(2026, 10, 12, 12);

function lote(): { filas: Fila[]; conciliacion: Conciliacion; registros: Registro[] } {
  const filas = generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
  const lectura = leerRegistro(registroEjemploCompleto());
  if (lectura instanceof Error) throw lectura;
  return { filas, conciliacion: conciliar(filas, lectura.registros, HOY), registros: lectura.registros };
}

describe("lecturaDeAntiguedad: lo que está plegado bajo la regla (14.6.8)", () => {
  const { filas, conciliacion } = lote();

  it("con la fecha del ejemplo y 30 días, una de las dos por cargar se marca (la 4 tiene 31 días; la 7, 28)", () => {
    const l = lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: FECHA_REFERENCIA_EJEMPLO, umbral: 30 });
    expect(l.cantidad).toBe(1);
    expect(l.texto).toBe("Antigüedad: 1 factura sin cargar con 30 días o más");
    expect(l.resumen).toBe("Antigüedad: 1 factura sin cargar con 30 días o más · cambiar");
  });

  it("el umbral se usa: con 28 días se marcan las dos, con 40 ninguna", () => {
    const con28 = lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: FECHA_REFERENCIA_EJEMPLO, umbral: 28 });
    expect(con28.cantidad).toBe(2);
    expect(con28.texto).toBe("Antigüedad: 2 facturas sin cargar con 28 días o más");
    const con40 = lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: FECHA_REFERENCIA_EJEMPLO, umbral: 40 });
    expect(con40.cantidad).toBe(0);
    expect(con40.texto).toBe("Antigüedad: ninguna factura sin cargar con 40 días o más");
  });

  it("con un día de umbral, «1 día» en singular", () => {
    const l = lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: FECHA_REFERENCIA_EJEMPLO, umbral: 1 });
    expect(l.texto).toBe("Antigüedad: 2 facturas sin cargar con 1 día o más");
  });

  it("solo cuentan las que faltan cargar: ni las duplicadas, ni las que ya cierran, ni las mal cargadas", () => {
    const l = lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: "2030-01-01", umbral: 30 });
    expect(l.cantidad).toBe(2); // las dos que faltan; las otras 19 son de otro resultado
  });

  it("sin filas, ninguna", () => {
    expect(lecturaDeAntiguedad({ filas: [], porFila: new Map(), referencia: "2026-11-12", umbral: 30 }).cantidad).toBe(0);
  });
});

describe("diferenciaParaLaMesa: la columna «Diferencia» de la mesa (14.14.2, T15)", () => {
  const { filas, conciliacion } = lote();
  const de = (id: number) => {
    const fila = filas.find((f) => f.id === id) as Fila;
    return diferenciaParaLaMesa(fila, conciliacion.porFila.get(id));
  };

  it("otro importe: la diferencia en la moneda de la factura, con su nombre accesible", () => {
    expect(de(2)).toEqual({ texto: "$ 180,00", nombre: "diferencia de $ 180,00" });
  });

  it("falta cargar y revisar: no hay línea en el registro", () => {
    expect(de(4)).toEqual({ texto: "sin línea en el registro", nombre: "sin línea en el registro" });
    expect(de(8)?.texto).toBe("sin línea en el registro");
  });

  it("ya cargada, pero el sistema la trae dos veces: «copia de más»", () => {
    expect(de(3)).toEqual({ texto: "copia de más", nombre: "copia de más en el registro" });
  });

  it("duplicada en la planilla: también es una «copia de más» (14.10.3), con su nombre propio", () => {
    expect(de(5)).toEqual({ texto: "copia de más", nombre: "copia de más en la planilla" });
  });

  it("lo que no tiene diferencia no dice nada", () => {
    for (const id of [1, 6, 11, 12]) expect(de(id), `fila ${id}`).toBeNull();
  });

  it("sin resultado (no hay cruce), nada", () => {
    expect(diferenciaParaLaMesa(filas[0] as Fila, undefined)).toBeNull();
  });

  it("otro importe sin importe en la planilla: lo dice sin inventar una diferencia", () => {
    const fila = { ...(filas[1] as Fila), datos: { ...(filas[1] as Fila).datos, importe: null } };
    expect(diferenciaParaLaMesa(fila, { tipo: "otro-importe", importeFila: null, importeRegistro: 45020 })).toEqual({ texto: "sin importe", nombre: "sin importe en la planilla" });
  });

  it("en dólares la diferencia lleva su moneda", () => {
    const base = filas[1] as Fila;
    const fila = { ...base, datos: { ...base.datos, moneda: "DOL", importe: 1300 } };
    expect(diferenciaParaLaMesa(fila, { tipo: "otro-importe", importeFila: 1300, importeRegistro: 1250 })?.texto).toBe("US$ 50,00");
  });
});

describe("la línea del registro de cada factura («línea 3»)", () => {
  const { filas, conciliacion, registros } = lote();
  const indice = indiceDeRegistros(registros);
  const linea = (id: number) => {
    const fila = filas.find((f) => f.id === id) as Fila;
    return lineaDelSistema(registroDeLaFila(fila, conciliacion.porFila.get(id), indice));
  };

  it("una que cierra apunta a su línea (el encabezado es la línea 1)", () => {
    expect(linea(1)).toBe("línea 2");
  });

  it("la mal cargada con otro importe apunta a la que tiene el sistema; la de otro emisor, a la del otro CUIT", () => {
    expect(linea(2)).toBe("línea 3");
    expect(linea(6)).toBe("línea 4");
  });

  it("las que no están en el registro, no tienen línea", () => {
    for (const id of [4, 5, 7, 8, 11]) expect(linea(id), `fila ${id}`).toBeNull();
  });

  it("sin registro, sin línea y sin romper", () => {
    expect(lineaDelSistema(undefined)).toBeNull();
    expect(registroDeLaFila(filas[0] as Fila, undefined, indice)).toBeUndefined();
  });
});
