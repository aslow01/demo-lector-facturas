// Llamada ① «Acción del día» y escena (la especificación de la interfaz, 14.7). Funciones puras, sin DOM: arman los pasos según lo que queda pendiente en la regla, con sus textos. La llamada muestra UN
// paso por vez (el primero que queda) y nunca hay un paso sin trabajo. Habla de copiar y completar datos para volver a cruzar; NUNCA de «preparar la carga» en un sistema (14.7.4).
//
// Los cuatro pasos del catálogo, en orden:
//   1. copiar     — hay facturas por cargar y todavía no se copiaron sus datos.
//   2. quitar-copias — hay copias de la planilla (filas repetidas).
//   3. registro   — hay facturas por cargar, mal cargadas o para revisar (o un comprobante cargado dos veces en el sistema). Con el ejemplo cruza el registro corregido de ejemplo;
//                   con datos propios, el botón lleva a cargar el registro actualizado (D10: el corregido es ficticio y no tiene nada que ver con lo suyo).
//   4. completar  — hay facturas sin QR legible.
// «Copiar» no cambia la regla, así que lo pendiente de ese paso no se deduce de los datos: lo dice `copiado`. Los otros tres se deducen solos, y por eso se pueden hacer en cualquier orden
// y desde cualquier lugar (el cajón, la Planilla): la llamada siempre muestra el primero que queda.

import { conMiles, formatearFecha, formatearImporte, listarMontos } from "./comprobante.ts";
import type { Escena } from "./enrutador.ts";
import type { Fila } from "./planilla.ts";
import { plural, unir, type Material, type ReglaDeConciliacion } from "./regla.ts";

export type IdDePaso = "copiar" | "quitar-copias" | "registro" | "completar";
/** Qué hace el botón: copiar al portapapeles, quitar las copias (con confirmación), cruzar el registro corregido de ejemplo, ir a cargar el registro propio o abrir el cajón de la factura. */
export type AccionDelPaso = "copiar" | "quitar" | "cruzar-ejemplo" | "cargar-registro" | "abrir-cajon";

export interface PasoDeLaLlamada {
  id: IdDePaso;
  /** Su lugar entre los pendientes, desde 1: el primero pendiente es siempre «1». */
  numero: number;
  accion: AccionDelPaso;
  /** Renglón 1 de la llamada, con sus cifras. */
  descripcion: string;
  /** Texto del botón (verbo y objeto). */
  boton: string;
  /** El paso dentro de «Después: 2. …», en minúscula y sin punto. */
  breve: string;
  /** Solo «quitar-copias»: el segundo paso del botón y el aviso que lo acompaña. */
  confirmar?: string;
  avisoDeConfirmar?: string;
  /** Nota de ejemplo (P3), solo en el paso del registro con el ejemplo. */
  nota: string | null;
  /** Solo «completar»: el `id` de la primera fila sin QR (el cajón que abre el botón). */
  fila?: number;
}

export interface LlamadaDeCruce {
  /** Los pasos que quedan, en orden y numerados desde 1. */
  pendientes: PasoDeLaLlamada[];
  /** El que se muestra: el primero que queda, o `null` si no queda ninguno. */
  actual: PasoDeLaLlamada | null;
  /** Los que siguen al actual (para «Después», solo desde 45 rem). */
  despues: PasoDeLaLlamada[];
  /** Nombre de la nota para lectores: «Acción del día, paso 1 de 3». */
  nombre: string;
  /** Lo que dice el globo: «1 de 3» (el paso y cuántos quedan), o «1» si es el único. */
  etiqueta: string;
  /** Con todo cerrado: lo que se dice en lugar de un paso. */
  nada: { texto: string; boton: string; /** Quedan renglones del registro que no son facturas recibidas: se ofrece verlos («Solo en el sistema»). */ quedanEnElSistema: boolean } | null;
}

export interface EntradaDeLaLlamada {
  regla: ReglaDeConciliacion;
  /** Las filas de la planilla (los números de fila de la regla son posiciones en esta lista). */
  filas: readonly Fila[];
  /** Ya se copiaron los datos de lo que falta cargar (paso 1). */
  copiado: boolean;
  /** Hay datos que no son del ejemplo. */
  datosPropios: boolean;
  /** Cuántos comprobantes tiene el registro cargados dos veces. */
  cargadasDosVeces: number;
  /** Cuántas líneas del registro no tienen factura recibida (cargadas en el sistema y no recibidas). Sin dato, ninguna. */
  sinFacturaRecibida?: number;
}

export const NOTA_DEL_REGISTRO_CORREGIDO =
  "En la demo, este paso cruza un registro corregido de ejemplo: el que exportaría su sistema después de completar lo pendiente.";
export const NOTA_DEL_REGISTRO_CORREGIDO_BREVE = "Ejemplo: el registro corregido es ficticio.";
export const TEXTO_NADA_PENDIENTE = "Nada pendiente. Puede exportar la planilla.";

/**
 * Lo que dice la llamada cuando ningún paso queda. Si el registro todavía trae líneas sin factura recibida o comprobantes cargados dos veces, NO dice «Nada pendiente»: dice qué queda,
 * con los mismos números que la mesa («Solo en el sistema») y que el aviso de la escena.
 */
export function textoDeNadaPendiente(sinFacturaRecibida: number, cargadasDosVeces: number): string {
  const quedan = [
    sinFacturaRecibida > 0 ? `${plural(sinFacturaRecibida, "línea", "líneas")} sin factura recibida` : "",
    cargadasDosVeces > 0 ? `${plural(cargadasDosVeces, "comprobante cargado", "comprobantes cargados")} dos veces` : "",
  ].filter((x) => x !== "");
  if (quedan.length === 0) return TEXTO_NADA_PENDIENTE;
  const total = sinFacturaRecibida + cargadasDosVeces;
  return `Todas las facturas recibidas cierran. En su sistema ${total === 1 ? "queda" : "quedan"} ${unir(quedan)}. Puede exportar la planilla.`;
}
export const AVISO_PORTAPAPELES_NEGADO = "El navegador no permitió copiar al portapapeles. Los datos están en la planilla: use «Exportar CSV».";
export const ENLACE_PORTAPAPELES_NEGADO = "Ver en la planilla las facturas por cargar";

/** «N.º 1251 y 77»: una lista de comprobantes lleva el «N.º» una sola vez (el renglón de la llamada es corto en el celular); los nombres de archivo van tal cual. */
function listaDeReferencias(referencias: readonly string[]): string {
  const numeros = referencias.every((r) => r.startsWith("N.º "));
  return numeros && referencias.length > 1 ? `N.º ${unir(referencias.map((r) => r.slice(4)))}` : unir(referencias);
}

/** «la factura N.º 1251» o, si no se leyó el número, «la factura del archivo ejemplo-11.png». Ninguna de las dos cambia al quitar copias (el número del globo sí). */
function laFactura(referencia: string): string {
  return referencia.startsWith("N.º ") ? `la factura ${referencia}` : `la factura del archivo ${referencia}`;
}

/** Hasta tres facturas se nombran por su número; con más, no se lista (14.14.2, T11). */
const MAXIMO_DE_NUMEROS_NOMBRADOS = 3;

function tramo(regla: ReglaDeConciliacion, material: Material) {
  return regla.tramos.find((t) => t.material === material);
}

function pasosPendientes(e: EntradaDeLaLlamada): Omit<PasoDeLaLlamada, "numero">[] {
  const { regla } = e;
  const pasos: Omit<PasoDeLaLlamada, "numero">[] = [];
  const falta = tramo(regla, "falta");
  const duplicada = tramo(regla, "duplicada");
  const sinQr = tramo(regla, "sinqr");

  if (falta !== undefined && !e.copiado) {
    const n = falta.cantidad;
    const montos = listarMontos(falta.importes);
    const lista = n <= MAXIMO_DE_NUMEROS_NOMBRADOS ? ` (${listaDeReferencias(falta.referencias)})` : "";
    pasos.push({
      id: "copiar",
      accion: "copiar",
      descripcion: `Falta cargar ${plural(n, "factura", "facturas")}${lista}${montos === "" ? "" : ` por ${montos}`}.`,
      boton: n === 1 ? `Copiar los datos de ${laFactura(falta.referencias[0] ?? "")}` : `Copiar los datos de ${n} facturas`,
      breve: n === 1 ? `copiar los datos de ${laFactura(falta.referencias[0] ?? "")}` : `copiar los datos de ${n} facturas`,
      nota: null,
    });
  }

  if (duplicada !== undefined) {
    const n = duplicada.cantidad;
    pasos.push({
      id: "quitar-copias",
      accion: "quitar",
      descripcion: n === 1 ? "Hay 1 factura repetida en la planilla." : `Hay ${conMiles(n)} facturas repetidas en la planilla.`,
      boton: n === 1 ? "Quitar la copia de la planilla" : `Quitar las ${conMiles(n)} copias de la planilla`,
      breve: n === 1 ? "quitar la copia de la planilla" : `quitar las ${conMiles(n)} copias de la planilla`,
      confirmar: n === 1 ? "Confirmar: quitar la copia" : `Confirmar: quitar las ${conMiles(n)} copias`,
      avisoDeConfirmar: n === 1 ? "Vuelva a presionar el botón para quitar la copia." : `Vuelva a presionar el botón para quitar las ${conMiles(n)} copias.`,
      nota: null,
    });
  }

  const porCorregir = (falta?.cantidad ?? 0) + (tramo(regla, "mal")?.cantidad ?? 0) + (tramo(regla, "revisar")?.cantidad ?? 0);
  // Con todo cerrado (`conciliado`) no hay nada pendiente: un comprobante cargado dos veces en el sistema no desmiente al «Conciliado» (se avisa en su lista).
  const dosVeces = regla.estado === "medida" ? e.cargadasDosVeces : 0;
  if (porCorregir > 0 || dosVeces > 0) {
    const descripcion =
      porCorregir > 0
        ? `Hay ${plural(porCorregir, "factura", "facturas")} por cargar o corregir en su sistema.`
        : `Hay ${plural(dosVeces, "comprobante cargado", "comprobantes cargados")} dos veces en su sistema.`;
    pasos.push(
      e.datosPropios
        ? { id: "registro", accion: "cargar-registro", descripcion, boton: "Cargar el registro actualizado", breve: "cargar el registro actualizado", nota: null }
        : { id: "registro", accion: "cruzar-ejemplo", descripcion, boton: "Cruzar el registro corregido de ejemplo", breve: "cruzar el registro corregido de ejemplo", nota: NOTA_DEL_REGISTRO_CORREGIDO },
    );
  }

  if (sinQr !== undefined) {
    const n = sinQr.cantidad;
    const primera = laFactura(sinQr.referencias[0] ?? "");
    pasos.push({
      id: "completar",
      accion: "abrir-cajon",
      descripcion:
        n === 1
          ? `${primera[0]?.toUpperCase() ?? ""}${primera.slice(1)} no tiene un QR legible.`
          : n <= MAXIMO_DE_NUMEROS_NOMBRADOS
            ? `Hay ${n} facturas sin QR legible: ${listaDeReferencias(sinQr.referencias)}.`
            : `Hay ${conMiles(n)} facturas sin QR legible.`,
      boton: `Completar a mano ${primera}`,
      breve: `completar a mano ${primera}`,
      nota: null,
      fila: sinQr.filas[0],
    });
  }
  return pasos;
}

/**
 * La llamada de Cruce. `null` si no hay cruce todavía (sin datos, facturas sin registro o registro sin facturas): en esos estados la lámina muestra su vacío y no hay nada que hacer
 * con el cruce. Con todo cerrado, ningún paso y el texto «Nada pendiente».
 */
export function armarLlamada(e: EntradaDeLaLlamada): LlamadaDeCruce | null {
  if (e.regla.estado !== "medida" && e.regla.estado !== "conciliado") return null;
  const pendientes: PasoDeLaLlamada[] = pasosPendientes(e).map((p, i) => ({ ...p, numero: i + 1 }));
  const actual = pendientes[0] ?? null;
  const sinFactura = e.sinFacturaRecibida ?? 0;
  const dosVeces = e.regla.estado === "conciliado" ? e.cargadasDosVeces : 0;
  return {
    pendientes,
    actual,
    despues: pendientes.slice(1),
    nombre: `Acción del día, paso 1 de ${Math.max(pendientes.length, 1)}`,
    etiqueta: pendientes.length > 1 ? `1 de ${pendientes.length}` : "1",
    nada: actual === null ? { texto: textoDeNadaPendiente(sinFactura, dosVeces), boton: "Ir a la planilla", quedanEnElSistema: sinFactura + dosVeces > 0 } : null,
  };
}

// ---------------------------------------------------------------- Anuncios al terminar cada paso (14.7.2)

/** Paso 1. `referencia` es la de la factura (`referenciaDeLaFactura`) cuando se copió una sola. */
export function anuncioDeDatosCopiados(cantidad: number, referencia: string): string {
  const que = cantidad === 1 ? laFactura(referencia) : `${conMiles(cantidad)} facturas`;
  return `Se copiaron los datos de ${que}. Péguelos donde los necesite y, con su registro al día, vuelva a cruzar.`;
}

function cuantasNoCierran(n: number): string {
  return `${n === 1 ? "No cierra" : "No cierran"} ${conMiles(n)}.`;
}

/** Paso 2: «Se quitaron 2 copias. No cierran 8.» */
export function anuncioDeCopiasQuitadas(quitadas: number, noCierran: number): string {
  const quitado = quitadas === 1 ? "Se quitó 1 copia." : `Se quitaron ${conMiles(quitadas)} copias.`;
  return `${quitado} ${noCierran === 0 ? "Todas cierran con el sistema." : cuantasNoCierran(noCierran)}`;
}

/** Paso 3: `total` es lo que se cruzó después del paso. */
export function anuncioDelRegistroCorregido(total: number, noCierran: number): string {
  const base = "Registro corregido de ejemplo cruzado:";
  if (noCierran > 0) return `${base} ${cuantasNoCierran(noCierran).toLowerCase()}`;
  return total === 1 ? `${base} cierra la factura.` : `${base} cierran las ${conMiles(total)}.`;
}

/** Paso 4. */
export function anuncioDeFacturaCompletada(referencia: string, total: number, noCierran: number): string {
  if (noCierran > 0) return `Factura ${referencia} completada. ${cuantasNoCierran(noCierran)}`;
  return total === 1 ? `Factura ${referencia} completada: la factura cierra con el sistema.` : `Factura ${referencia} completada: las ${conMiles(total)} cierran con el sistema.`;
}

/** Al llegar a cero: el sello de goma estampado. */
export function anuncioDeConciliado(total: number): string {
  return total === 1 ? "Conciliado: la factura cierra con el sistema." : `Conciliado: las ${conMiles(total)} facturas cierran con el sistema.`;
}

/** La nota de ejemplo según la escena: la larga en el paso, la breve en los estados que siguen al registro corregido (D6). */
export function notaDelRegistroCorregido(escena: Escena | undefined): string | null {
  return escena === "corregido" || escena === "completada" || escena === "conciliado" ? NOTA_DEL_REGISTRO_CORREGIDO_BREVE : null;
}

// ---------------------------------------------------------------- Escenas

/** Los pasos que ya se dieron cuando se abre una escena por su dirección (se aplican de una vez, sin animación). «Conciliado» es el final de «completada». */
export function pasosDeLaEscena(escena: Escena): IdDePaso[] {
  const ORDEN: IdDePaso[] = ["copiar", "quitar-copias", "registro", "completar"];
  const hasta = { copiado: 1, "sin-copias": 2, corregido: 3, completada: 4, conciliado: 4 }[escena];
  return ORDEN.slice(0, hasta);
}

/** Los pasos que ya están dados y la escena pedida NO incluye: si hay alguno, la dirección manda y hay que volver al ejemplo antes de aplicar la escena. */
export function pasosDeMas(hechos: readonly IdDePaso[], escena: Escena): IdDePaso[] {
  const pedidos = pasosDeLaEscena(escena);
  return hechos.filter((p) => !pedidos.includes(p));
}

// ---------------------------------------------------------------- Lo que se copia

/** Un dato que va al portapapeles se limpia: solo dígitos y los separadores de una fecha. */
function soloFechaSegura(fecha: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? formatearFecha(fecha) : "";
}

/**
 * El texto que va al portapapeles en el paso 1: una línea de encabezado y un renglón por factura (CUIT, tipo, punto de venta, número, fecha, importe), separados por punto y coma y con
 * saltos de línea CRLF. Solo números y fechas: ningún texto libre de la factura sale de acá. Lo que falta o no es una fecha válida queda vacío.
 */
export function datosParaCopiar(filas: readonly Fila[]): string {
  const encabezado = "CUIT;Tipo;Punto de venta;Número;Fecha;Importe";
  const renglones = filas.map((f) => {
    const d = f.datos;
    const numero = (n: number | null): string => (n === null ? "" : String(n));
    return [d.cuit.replace(/\D/g, ""), numero(d.tipoCmp), numero(d.ptoVta), numero(d.nroCmp), soloFechaSegura(d.fecha), d.importe === null ? "" : formatearImporte(d.importe)].join(";");
  });
  return [encabezado, ...renglones].join("\r\n") + "\r\n";
}
