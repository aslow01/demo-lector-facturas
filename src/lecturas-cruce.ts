// Lecturas de la mesa de cruce que antes no tenían dueño (crítica 4 del plan): la antigüedad con umbral (plegada bajo la regla, 14.6.8), la diferencia entre importes (la lectura que bajó de lugar:
// ahora es una columna de la mesa, 14.14.2 T15) y la línea del registro de cada factura («línea 3»). Funciones puras, sin DOM; todo sale del resultado de `conciliacion.ts`, sin cifras fijas.

import { contarAntiguas, textoDias } from "./antiguedad.ts";
import { claveDeLinea, claveDuplicado, formatearMonto } from "./comprobante.ts";
import { diferenciaImporte, type Registro, type Resultado } from "./conciliacion.ts";
import type { Fila } from "./planilla.ts";
import { plural } from "./regla.ts";

// ---------------------------------------------------------------- Antigüedad con umbral

export interface LecturaDeAntiguedad {
  /** Cuántas facturas que faltan cargar tienen `umbral` días o más. */
  cantidad: number;
  /** «Antigüedad: 3 facturas sin cargar con 30 días o más». */
  texto: string;
  /** El texto del `summary` plegado: «… · cambiar». */
  resumen: string;
}

/**
 * La única lectura que queda en Cruce, plegada bajo la regla. Cuenta las filas que faltan cargar (las duplicadas, las que cierran y las mal cargadas no entran) con `umbral` días o más
 * desde su emisión hasta `referencia` (`AAAA-MM-DD`). El umbral llega ya validado (`?umbral=` lo sanea el enrutador, el campo lo valida `antiguedad.ts`).
 */
export function lecturaDeAntiguedad(e: { filas: readonly Fila[]; porFila: ReadonlyMap<number, Resultado>; referencia: string; umbral: number }): LecturaDeAntiguedad {
  const cantidad = contarAntiguas(e.filas, e.porFila, e.referencia, e.umbral);
  const quienes = cantidad === 0 ? "ninguna factura" : plural(cantidad, "factura", "facturas");
  const texto = `Antigüedad: ${quienes} sin cargar con ${textoDias(e.umbral)} o más`;
  return { cantidad, texto, resumen: `${texto} · cambiar` };
}

// ---------------------------------------------------------------- Diferencia para la mesa

export interface DiferenciaDeLaMesa {
  /** Lo que se ve en la columna «Diferencia». */
  texto: string;
  /** El nombre accesible de la celda. */
  nombre: string;
}

/**
 * La columna «Diferencia» de la mesa: «$ 180,00» (nombre «diferencia de $ 180,00») cuando el importe es otro; «sin línea en el registro» cuando la factura no figura en el sistema
 * (falta cargar o para revisar); «copia de más» cuando cierra pero el sistema la trae dos veces o cuando es una copia dentro de la planilla. `null` si no hay nada que decir (cierra sin más, otro emisor, sin QR).
 */
export function diferenciaParaLaMesa(fila: Fila, resultado: Resultado | undefined): DiferenciaDeLaMesa | null {
  if (resultado === undefined) return null;
  switch (resultado.tipo) {
    case "otro-importe": {
      const d = diferenciaImporte(resultado.importeFila, resultado.importeRegistro, fila.datos.tipoCmp);
      if (d === null) return { texto: "sin importe", nombre: "sin importe en la planilla" };
      const monto = formatearMonto(fila.datos.moneda === "" ? "PES" : fila.datos.moneda, d);
      return { texto: monto, nombre: `diferencia de ${monto}` };
    }
    case "falta":
    case "revisar":
      return { texto: "sin línea en el registro", nombre: "sin línea en el registro" };
    case "ya-cargada":
      return resultado.copias !== undefined && resultado.copias.length > 1 ? { texto: "copia de más", nombre: "copia de más en el registro" } : null;
    case "duplicada":
      return { texto: "copia de más", nombre: "copia de más en la planilla" };
    default:
      return null;
  }
}

// ---------------------------------------------------------------- Línea del registro

/** Los renglones del registro por su clave (CUIT, tipo, punto de venta y número). Si una clave se repite, vale la primera. */
export function indiceDeRegistros(registros: readonly Registro[]): Map<string, Registro> {
  const indice = new Map<string, Registro>();
  for (const r of registros) {
    const clave = claveDeLinea(r);
    if (!indice.has(clave)) indice.set(clave, r);
  }
  return indice;
}

/** El renglón del registro con el que la fila se cruzó: el suyo si cierra o tiene otro importe; el del otro CUIT si es otro emisor; ninguno en el resto. */
export function registroDeLaFila(fila: Fila, resultado: Resultado | undefined, indice: ReadonlyMap<string, Registro>): Registro | undefined {
  if (resultado === undefined) return undefined;
  if (resultado.tipo === "ya-cargada" || resultado.tipo === "otro-importe") {
    const clave = claveDuplicado(fila.datos);
    return clave === null ? undefined : indice.get(clave);
  }
  if (resultado.tipo === "otro-emisor") {
    const clave = claveDuplicado({ ...fila.datos, cuit: resultado.cuitRegistro });
    return clave === null ? undefined : indice.get(clave);
  }
  return undefined;
}

/** «línea 3» (la del archivo; el encabezado es la línea 1), o `null` si no hay renglón. */
export function lineaDelSistema(registro: Registro | undefined): string | null {
  return registro === undefined ? null : `línea ${registro.linea}`;
}
