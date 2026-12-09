// El cajón de la factura (la especificación de la interfaz, 14.8): qué dice el veredicto, qué casillas tiene la regla de tres contra el renglón del sistema, qué sección se abre y qué se le dice a quien lo
// abre. Funciones puras, sin DOM: `vista-cajon.ts` las dibuja. Nada de lo que se muestra se inventa: todo sale de la fila, del resultado de `conciliacion.ts` y de las observaciones del control.

import {
  ACCION_MAL_CARGADA,
  diferenciaImporte,
  type Registro,
  type Resultado,
} from "./conciliacion.ts";
import { formatearCuit } from "./cuit.ts";
import { formatearFecha, formatearMonto, formatearNumeroCmp, nombreTipo } from "./comprobante.ts";
import type { NombreIcono } from "./iconos.ts";
import type { Fila } from "./planilla.ts";
import { plural, unir } from "./regla.ts";
import type { ObservacionVista } from "./vista-control.ts";

export type IdDeVeredicto = "cierra" | "otro-importe" | "otro-emisor" | "falta" | "duplicada" | "revisar" | "sin-qr";
export type TonoDelVeredicto = "ok" | "atencion" | "critico" | "neutro";

export interface VeredictoDelCajon {
  id: IdDeVeredicto;
  /** «Cierra», «Otro importe»… o, con observaciones del control, «Cierra, con 1 error de control» (T3c). */
  texto: string;
  tono: TonoDelVeredicto;
  /** La forma que acompaña a la palabra (el color nunca va solo). */
  icono: NombreIcono;
  /** `true` si dice las dos cosas en una frase (el veredicto y el control): va más bajo (28 px). */
  compuesto: boolean;
  /** `data-observaciones` del veredicto: la gravedad más alta del control, o `null`. */
  observaciones: "error" | "aviso" | null;
}

const BASE: Record<IdDeVeredicto, { texto: string; tono: TonoDelVeredicto; icono: NombreIcono }> = {
  cierra: { texto: "Cierra", tono: "ok", icono: "check" },
  "otro-importe": { texto: "Otro importe", tono: "critico", icono: "distinto" },
  "otro-emisor": { texto: "Otro emisor", tono: "critico", icono: "distinto" },
  falta: { texto: "Falta cargar", tono: "neutro", icono: "punto" },
  duplicada: { texto: "Duplicada", tono: "atencion", icono: "copias" },
  revisar: { texto: "Revisar", tono: "atencion", icono: "alerta" },
  "sin-qr": { texto: "Sin QR", tono: "critico", icono: "sin-qr" },
};

function idDelVeredicto(fila: Fila, resultado: Resultado | undefined): IdDeVeredicto {
  if (!fila.conQr || resultado?.tipo === "no-conciliable") return "sin-qr";
  switch (resultado?.tipo) {
    case "ya-cargada":
      return "cierra";
    case "otro-importe":
      return "otro-importe";
    case "otro-emisor":
      return "otro-emisor";
    case "duplicada":
      return "duplicada";
    case "revisar":
      return "revisar";
    default:
      return "falta";
  }
}

function conteoDeObservaciones(observaciones: readonly ObservacionVista[], severidad: "error" | "aviso"): number {
  return observaciones.filter((o) => o.severidad === severidad).length;
}

/** El aviso de un renglón que el registro trae más de una vez: en qué líneas está y qué hacer. */
export function avisoDeLineaRepetida(lineas: readonly number[]): string {
  return `Está en las líneas ${unir(lineas.map(String))} del registro. Dé de baja la copia que sobra.`;
}

/** El aviso de una factura que cierra pero que el sistema tiene cargada dos veces: el riesgo es pagarla dos veces. */
export function avisoDeFacturaCargadaDosVeces(lineas: readonly number[]): string {
  return `El sistema tiene este comprobante cargado dos veces, en las líneas ${unir(lineas.map(String))} del registro. Dé de baja la copia que sobra antes de pagarlo.`;
}

/** El título de la sección «Control del comprobante»: cuántas observaciones tiene; sin QR no hay control, y no se dice «sin observaciones» (la Planilla dice «sin controlar»). */
export function resumenDelControl(observaciones: readonly ObservacionVista[], conQr: boolean): string {
  if (!conQr && observaciones.length === 0) return "Control del comprobante · sin controlar (no se leyó el QR)";
  if (observaciones.length === 0) return "Control del comprobante · sin observaciones";
  const errores = conteoDeObservaciones(observaciones, "error");
  const avisos = observaciones.length - errores;
  const partes = [errores > 0 ? plural(errores, "error", "errores") : "", avisos > 0 ? plural(avisos, "aviso", "avisos") : ""].filter((p) => p !== "");
  return `Control del comprobante · ${partes.join(" y ")}`;
}

/**
 * El veredicto. Sin observaciones del control es simple (la palabra sola). Con observaciones dice las dos cosas en una frase y toma la forma y el color del más grave: así una factura que
 * «cierra» pero tiene un error de control no da una tranquilidad falsa (T3c).
 */
export function veredictoDeLaFila(fila: Fila, resultado: Resultado | undefined, observaciones: readonly ObservacionVista[]): VeredictoDelCajon {
  const id = idDelVeredicto(fila, resultado);
  const base = BASE[id];
  const errores = conteoDeObservaciones(observaciones, "error");
  const avisos = conteoDeObservaciones(observaciones, "aviso");
  if (errores === 0 && avisos === 0) return { id, ...base, compuesto: false, observaciones: null };
  const gravedad: "error" | "aviso" = errores > 0 ? "error" : "aviso";
  const cuantas = gravedad === "error" ? plural(errores, "error", "errores") : plural(avisos, "aviso", "avisos");
  return {
    id,
    texto: `${base.texto}, con ${cuantas} de control`,
    tono: gravedad === "error" ? "critico" : "atencion",
    icono: gravedad === "error" ? "rombo" : "alerta",
    compuesto: true,
    observaciones: gravedad,
  };
}

// ---------------------------------------------------------------- Regla de tres casillas

export type CampoDeLaCasilla = "emisor" | "numero" | "importe";

export interface CasillaDeLaRegla {
  campo: CampoDeLaCasilla;
  etiqueta: string;
  /** `true` coincide, `false` traba, `null` no hay con qué comparar. */
  coincide: boolean | null;
  /** Lo que dice la factura. */
  factura: string;
  /** Lo que dice el sistema; `null` si no hay renglón. */
  sistema: string | null;
}

export interface ReglaDeTres {
  casillas: CasillaDeLaRegla[];
  /** Cuántas coinciden; `null` si no hay renglón con el que comparar. */
  coinciden: number | null;
  /** «2 de 3 datos coinciden», «Sin línea en el sistema» o «No se leyó el QR». */
  texto: string;
  /** El nombre accesible: «Coinciden 2 de 3 datos: emisor y número. Importe: la factura dice $ 45.200,00 y el sistema $ 45.020,00.» */
  nombre: string;
  /** La diferencia de importe si el importe es lo que traba. */
  diferencia: string | null;
}

function monedaDe(fila: Fila): string {
  return fila.datos.moneda === "" ? "PES" : fila.datos.moneda;
}

/** Las tres casillas (emisor, número, importe) de la factura contra su renglón del sistema. */
export function reglaDeTres(fila: Fila, resultado: Resultado | undefined, registro: Registro | undefined): ReglaDeTres {
  const d = fila.datos;
  const moneda = monedaDe(fila);
  const emisor = formatearCuit(d.cuit);
  const numero = `${nombreTipo(d.tipoCmp)} ${formatearNumeroCmp(d.ptoVta, d.nroCmp)}`.trim();
  const importe = d.importe === null ? "" : formatearMonto(moneda, d.importe);
  const vacia = (texto: string): ReglaDeTres => ({
    casillas: (["emisor", "numero", "importe"] as const).map((campo, i) => ({
      campo,
      etiqueta: ["Emisor", "Número", "Importe"][i] ?? campo,
      coincide: null,
      factura: [emisor, numero, importe][i] ?? "",
      sistema: null,
    })),
    coinciden: null,
    texto,
    nombre: texto,
    diferencia: null,
  });
  if (!fila.conQr || resultado?.tipo === "no-conciliable") return { ...vacia("No se leyó el QR"), casillas: [] };
  if (registro === undefined || resultado === undefined || (resultado.tipo !== "ya-cargada" && resultado.tipo !== "otro-importe" && resultado.tipo !== "otro-emisor")) {
    return vacia("Sin línea en el sistema");
  }
  const emisorCoincide = resultado.tipo !== "otro-emisor";
  const importeCoincide = resultado.tipo !== "otro-importe";
  const importeSistema = formatearMonto(moneda, registro.importe);
  const casillas: CasillaDeLaRegla[] = [
    { campo: "emisor", etiqueta: "Emisor", coincide: emisorCoincide, factura: emisor, sistema: formatearCuit(registro.cuit) },
    { campo: "numero", etiqueta: "Número", coincide: true, factura: numero, sistema: `${nombreTipo(registro.tipoCmp)} ${formatearNumeroCmp(registro.ptoVta, registro.nroCmp)}`.trim() },
    { campo: "importe", etiqueta: "Importe", coincide: importeCoincide, factura: importe, sistema: importeSistema },
  ];
  const coinciden = casillas.filter((c) => c.coincide === true).length;
  const dif = resultado.tipo === "otro-importe" ? diferenciaImporte(resultado.importeFila, resultado.importeRegistro, d.tipoCmp) : null;
  const diferencia = dif === null ? null : formatearMonto(moneda, dif);
  const quienes = casillas.filter((c) => c.coincide === true).map((c) => c.etiqueta.toLowerCase());
  const trabadas = casillas
    .filter((c) => c.coincide === false)
    .map((c) => `${c.etiqueta}: la factura dice ${c.factura === "" ? "nada" : c.factura} y el sistema ${c.sistema ?? "nada"}.`);
  const lista = quienes.length === 0 ? "ninguno" : quienes.length === 1 ? (quienes[0] ?? "") : `${quienes.slice(0, -1).join(", ")} y ${quienes[quienes.length - 1] ?? ""}`;
  return {
    casillas,
    coinciden,
    texto: `${coinciden} de 3 datos coinciden`,
    nombre: `Coinciden ${coinciden} de 3 datos: ${lista}.${trabadas.length === 0 ? "" : ` ${trabadas.join(" ")}`}`,
    diferencia,
  };
}

// ---------------------------------------------------------------- Secciones

export type SeccionDelCajon = "cotejo" | "control" | "desglose" | "editar";

/**
 * Qué sección se abre al abrir el cajón: una sola, la que tiene algo que decidir (14.8.1). La primera fila de la tabla que se cumpla manda. Una factura que cierra sin observaciones no
 * abre ninguna (veredicto solo donde hay algo que decidir); una duplicada tampoco (el aviso dice de cuál es copia).
 */
export function seccionAbierta(fila: Fila, resultado: Resultado | undefined, observaciones: readonly ObservacionVista[]): SeccionDelCajon | null {
  if (!fila.conQr || resultado?.tipo === "no-conciliable") return "editar";
  if (observaciones.length > 0) return "control";
  switch (resultado?.tipo) {
    case "otro-importe":
    case "otro-emisor":
    case "falta":
    case "revisar":
      return "cotejo";
    default:
      return null;
  }
}

// ---------------------------------------------------------------- Aviso con qué hacer

/**
 * Un aviso, el de qué hacer. `null` cuando no hace falta (la factura cierra, o el veredicto compuesto ya lo dice). `numeroDelOriginal` es el número de fila de la que repite una duplicada.
 */
export function avisoDelCajon(fila: Fila, resultado: Resultado | undefined, registro: Registro | undefined, numeroDelOriginal: number | null, compuesto: boolean): string | null {
  if (compuesto || resultado === undefined) return null;
  const moneda = monedaDe(fila);
  switch (resultado.tipo) {
    case "ya-cargada":
      return null;
    case "falta":
      return "Falta cargar: el sistema no tiene este comprobante. Copie sus datos para volver a cruzar.";
    case "revisar":
      return "Tiene datos dudosos. Revíselos antes de cargarla.";
    case "duplicada":
      return numeroDelOriginal === null ? "Es una copia de otra factura de la planilla." : `Es una copia de la factura ${numeroDelOriginal}.`;
    case "otro-importe": {
      const dif = diferenciaImporte(resultado.importeFila, resultado.importeRegistro, fila.datos.tipoCmp);
      const dice = resultado.importeFila === null ? "no trae importe" : `dice ${formatearMonto(moneda, resultado.importeFila)}`;
      return `La factura ${dice} y el sistema ${formatearMonto(moneda, resultado.importeRegistro)}.${dif === null ? "" : ` Diferencia de ${formatearMonto(moneda, dif)}.`} ${ACCION_MAL_CARGADA}`;
    }
    case "otro-emisor":
      return `El sistema tiene este comprobante con otro CUIT${registro === undefined ? "" : ` (${formatearCuit(registro.cuit)})`}. ${ACCION_MAL_CARGADA}`;
    case "no-conciliable":
      return "No se encontró el código QR. Complete los datos a mano.";
  }
}

// ---------------------------------------------------------------- Cotejo campo por campo

export interface FilaDelCotejo {
  campo: string;
  factura: string;
  sistema: string;
  /** `true` si el dato es distinto: va marcado con «≠». */
  distinto: boolean;
}

/** La tabla de dos columnas (factura · QR / sistema · línea N). Sin renglón, no hay tabla. */
export function filasDelCotejo(fila: Fila, registro: Registro | undefined): FilaDelCotejo[] {
  if (registro === undefined) return [];
  const d = fila.datos;
  const moneda = monedaDe(fila);
  const par = (campo: string, factura: string, sistema: string): FilaDelCotejo => ({ campo, factura, sistema, distinto: factura !== sistema });
  return [
    par("CUIT", formatearCuit(d.cuit), formatearCuit(registro.cuit)),
    par("Tipo", nombreTipo(d.tipoCmp), nombreTipo(registro.tipoCmp)),
    par("Punto de venta", d.ptoVta === null ? "" : String(d.ptoVta).padStart(4, "0"), String(registro.ptoVta).padStart(4, "0")),
    par("Número", d.nroCmp === null ? "" : String(d.nroCmp).padStart(8, "0"), String(registro.nroCmp).padStart(8, "0")),
    par("Fecha", formatearFecha(d.fecha), "—"),
    par("Importe", d.importe === null ? "" : formatearMonto(moneda, d.importe), formatearMonto(moneda, registro.importe)),
  ].map((f) => (f.campo === "Fecha" ? { ...f, distinto: false } : f));
}
