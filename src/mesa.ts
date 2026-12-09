// La mesa de cruce (la especificación de la interfaz, 14.10.3): qué filas muestra cada filtro (`?ver=`) y cuántas hay de cada tipo. Funciones puras, sin DOM.
//
// Totales que cuadran (T3c, regla 21): «Todas» cuenta FACTURAS RECIBIDAS y vale lo mismo que el total de la regla. Los renglones del registro que no son facturas (los que el sistema tiene
// y no se recibieron, y los cargados dos veces) van en su propio filtro, «Solo en el sistema», y nunca se suman a «Todas».

import type { ClaveRepetida, Conciliacion, Registro, Resultado } from "./conciliacion.ts";
import type { VerDeCruce } from "./enrutador.ts";
import { materialDe, type Material } from "./regla.ts";
import type { Fila } from "./planilla.ts";

/** El nombre de cada filtro como lo dice la interfaz (los de «Planilla» conservan los de hoy: «Falta cargar», «Mal cargadas»). */
export const NOMBRE_DEL_FILTRO_DE_CRUCE: Readonly<Record<VerDeCruce, string>> = {
  todas: "Todas",
  abiertas: "No cierran",
  cierran: "Cierran",
  falta: "Falta cargar",
  duplicada: "Duplicadas",
  mal: "Mal cargadas",
  revisar: "Revisar",
  sinqr: "Sin QR",
  sistema: "Solo en el sistema",
};

/** `true` si la factura con ese resultado entra en el filtro. «Solo en el sistema» no muestra facturas. */
export function pasaElFiltroDeCruce(ver: VerDeCruce, resultado: Resultado | undefined): boolean {
  if (resultado === undefined) return false;
  const material: Material | null = materialDe(resultado);
  switch (ver) {
    case "todas":
      return true;
    case "abiertas":
      return material !== null;
    case "cierran":
      return material === null;
    case "sistema":
      return false;
    default:
      return material === ver;
  }
}

/**
 * Si el filtro se dibuja. Con cero el filtro es ruido, justo cuando todo cierra (14.10.3): se oculta, salvo «Todas», «Cierran» y el que la persona tiene elegido (una dirección puede llevar a uno vacío:
 * ahí se ve, para poder salir de él).
 */
export function filtroVisible(clave: VerDeCruce, cantidad: number, elegido: VerDeCruce): boolean {
  return cantidad > 0 || clave === "todas" || clave === "cierran" || clave === elegido;
}

export interface ConteosDeLaMesa {
  todas: number;
  abiertas: number;
  cierran: number;
  falta: number;
  duplicada: number;
  mal: number;
  revisar: number;
  sinqr: number;
  /** Renglones del registro que no son facturas: los no recibidos y los cargados dos veces. */
  sistema: number;
}

/** Los conteos de los filtros. Una fila sin resultado (todavía no cruzada) no cuenta. */
export function conteosDeLaMesa(filas: readonly Fila[], conciliacion: Conciliacion | null, clavesRepetidas: readonly ClaveRepetida[] = []): ConteosDeLaMesa {
  const c: ConteosDeLaMesa = { todas: 0, abiertas: 0, cierran: 0, falta: 0, duplicada: 0, mal: 0, revisar: 0, sinqr: 0, sistema: 0 };
  if (conciliacion === null) return c;
  for (const fila of filas) {
    const resultado = conciliacion.porFila.get(fila.id);
    if (resultado === undefined) continue;
    c.todas++;
    const material = materialDe(resultado);
    if (material === null) c.cierran++;
    else {
      c.abiertas++;
      c[material]++;
    }
  }
  c.sistema = conciliacion.soloEnRegistro.length + clavesRepetidas.length;
  return c;
}

/** Los renglones del registro que muestra «Solo en el sistema»: primero los no recibidos y después los cargados dos veces. */
export interface RenglonDelSistema {
  tipo: "no-recibido" | "dos-veces";
  /** El renglón del registro (para «no recibido») o el de la primera línea de la clave repetida. */
  registro: Registro | null;
  clave: ClaveRepetida | null;
}

export function renglonesSoloDelSistema(conciliacion: Conciliacion | null, clavesRepetidas: readonly ClaveRepetida[]): RenglonDelSistema[] {
  if (conciliacion === null) return [];
  return [
    ...conciliacion.soloEnRegistro.map((registro): RenglonDelSistema => ({ tipo: "no-recibido", registro, clave: null })),
    ...clavesRepetidas.map((clave): RenglonDelSistema => ({ tipo: "dos-veces", registro: null, clave })),
  ];
}
