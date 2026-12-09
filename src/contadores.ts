// Contadores del menú por módulo (la especificación de la interfaz, 14.4.2 y 14.14.1, A5 a A7). Los calcula esta lógica a partir de la regla de conciliación y de la regla de saldo: el maquetador no cuenta
// nada. Siempre se muestran en tinta (nunca en rojo: el único rojo de la pantalla es el de la regla); con cero muestran «0» y no desaparecen; sin datos, no hay contador.

import { conMiles } from "./comprobante.ts";
import type { Fila } from "./planilla.ts";
import type { ReglaDeConciliacion } from "./regla.ts";
import type { ReglaDeSaldo } from "./regla-saldo.ts";

export interface ContadorDelMenu {
  /** El número que se ve; `null` si el destino no lleva contador (o no hay datos). El número visible va `aria-hidden`. */
  valor: number | null;
  /** El nombre accesible del enlace del destino, que dice todo: «Cruce, 10 no cierran». */
  nombre: string;
}

export interface ContadoresDelMenu {
  carga: ContadorDelMenu;
  cruce: ContadorDelMenu;
  planilla: ContadorDelMenu;
  pagos: ContadorDelMenu;
}

export interface EntradaDeLosContadores {
  filas: readonly Fila[];
  /** `null` si todavía no se calculó (sin datos). */
  regla: ReglaDeConciliacion | null;
  /** `null` si no hay extracto. */
  saldo: ReglaDeSaldo | null;
}

/**
 * - Carga: ninguno.
 * - Cruce: facturas que no cierran («Cruce, 9 no cierran», «Cruce, 1 no cierra», «Cruce, todas cierran»). Sin cruce (sin datos, sin registro o sin facturas): sin contador.
 * - Planilla: filas de la planilla («Planilla, 21 comprobantes»). Sin filas: sin contador.
 * - Pagos: facturas por pagar, impagas y con pago parcial («Pagos, 9 por pagar», «Pagos, todo pagado»). Sin extracto o sin facturas que se concilien: sin contador (decir «todas por pagar»
 *   sin extracto sería un dato falso).
 */
export function contadoresDelMenu(e: EntradaDeLosContadores): ContadoresDelMenu {
  const { filas, regla, saldo } = e;

  let cruce: ContadorDelMenu = { valor: null, nombre: "Cruce" };
  if (regla !== null && (regla.estado === "medida" || regla.estado === "conciliado")) {
    const n = regla.noCierran;
    cruce = { valor: n, nombre: n === 0 ? "Cruce, todas cierran" : `Cruce, ${conMiles(n)} ${n === 1 ? "no cierra" : "no cierran"}` };
  }

  const n = filas.length;
  const planilla: ContadorDelMenu = n === 0 ? { valor: null, nombre: "Planilla" } : { valor: n, nombre: `Planilla, ${conMiles(n)} ${n === 1 ? "comprobante" : "comprobantes"}` };

  let pagos: ContadorDelMenu = { valor: null, nombre: "Pagos" };
  if (saldo !== null && (saldo.estado === "medida" || saldo.estado === "todo-pagado")) {
    pagos = saldo.porPagar === 0 ? { valor: 0, nombre: "Pagos, todo pagado" } : { valor: saldo.porPagar, nombre: `Pagos, ${conMiles(saldo.porPagar)} por pagar` };
  }

  return { carga: { valor: null, nombre: "Carga" }, cruce, planilla, pagos };
}
