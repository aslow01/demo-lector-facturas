// Enrutador por dirección (la especificación de la interfaz, 14.4.6). Puro: recibe y devuelve texto y datos, no toca la ventana ni el DOM (el cableado es de T9). El enrutador solo MUESTRA Y OCULTA láminas que
// ya están en `index.html`: acá se decide QUÉ lámina y con qué parámetros.
//
// El hash es entrada externa (cualquiera puede escribirlo en la barra): se acota, se valida y NUNCA se repite tal cual en la interfaz. Un valor que no está en la lista, o que está fuera de
// rango, se descarta en silencio y la dirección se reescribe sin él (`reescribir`). Una dirección que no existe vuelve a la entrada por defecto y lo dice con un texto fijo (sin repetir lo
// que se escribió).

import { UMBRAL_ANTIGUEDAD_POR_DEFECTO, interpretarUmbral } from "./antiguedad.ts";

export const VISTAS = ["como-funciona", "carga", "cruce", "planilla", "pagos"] as const;
export type Vista = (typeof VISTAS)[number];

export const CODIGOS_DE_LAMINA: Readonly<Record<Vista, string>> = {
  "como-funciona": "FA-00",
  carga: "FA-01",
  cruce: "FA-02",
  planilla: "FA-03",
  pagos: "FA-04",
};

/** Nombre del módulo en el lateral, en la barra de lámina y en el código («FA-02 · Cruce»). */
export const NOMBRES_DE_MODULO: Readonly<Record<Vista, string>> = {
  "como-funciona": "Cómo funciona",
  carga: "Carga",
  cruce: "Cruce",
  planilla: "Planilla",
  pagos: "Pagos",
};

const SUFIJO_DEL_TITULO = "Lector y conciliador de facturas";
const TITULO_DE_VISTA: Readonly<Record<Vista, string>> = {
  "como-funciona": "Cómo funciona",
  carga: "Carga",
  cruce: "Cruce",
  planilla: "Planilla",
  pagos: "Conciliador de pagos",
};

/** `<title>` de la página en cada vista. */
export function tituloDePagina(vista: Vista): string {
  return `${TITULO_DE_VISTA[vista]} · ${SUFIJO_DEL_TITULO}`;
}

/** «FA-02 · Cruce»: el código nunca va solo (regla 25). */
export function etiquetaDeLamina(vista: Vista): string {
  return `${CODIGOS_DE_LAMINA[vista]} · ${NOMBRES_DE_MODULO[vista]}`;
}

// ---------------------------------------------------------------- Valores de los parámetros

/** `?ver=` de Cruce: «todas» es el valor por defecto y no viaja. */
export const VER_DE_CRUCE = ["todas", "abiertas", "cierran", "falta", "duplicada", "mal", "revisar", "sinqr", "sistema"] as const;
/** `?ver=` de Planilla: los cuatro filtros de hoy. */
export const VER_DE_PLANILLA = ["todas", "faltan", "duplicadas", "diferencias", "revisar", "sinqr"] as const;
/** `?ver=` de Pagos: los filtros de hoy de la tabla de facturas. */
export const VER_DE_PAGOS = ["todas", "falta", "pagadas"] as const;
export const ORDENES_DE_PLANILLA = ["planilla", "fecha", "importe"] as const;
export const ESCENAS = ["copiado", "sin-copias", "corregido", "completada", "conciliado"] as const;

export type VerDeCruce = (typeof VER_DE_CRUCE)[number];
export type VerDePlanilla = (typeof VER_DE_PLANILLA)[number];
export type VerDePagos = (typeof VER_DE_PAGOS)[number];
/** Cualquiera de los `?ver=` válidos (según la vista vale uno de los tres grupos). */
export type VerDeRuta = VerDeCruce | VerDePlanilla | VerDePagos;
export type OrdenDePlanilla = (typeof ORDENES_DE_PLANILLA)[number];
export type Escena = (typeof ESCENAS)[number];

/** La ruta ya leída y saneada. Los parámetros que valen en su vista y no son el valor por defecto; el resto no existe. */
export interface Ruta {
  vista: Vista;
  ver?: VerDeRuta;
  fila?: number;
  linea?: number;
  q?: string;
  orden?: OrdenDePlanilla;
  umbral?: number;
  escena?: Escena;
}

const VER_POR_VISTA: Readonly<Partial<Record<Vista, readonly VerDeRuta[]>>> = { cruce: VER_DE_CRUCE, planilla: VER_DE_PLANILLA, pagos: VER_DE_PAGOS };

/**
 * La dirección más larga que la propia aplicación arma: «#/planilla?ver=diferencias&fila=…&linea=…&q=» (hasta 150 caracteres ya codificados) «&orden=importe&umbral=3650&escena=conciliado» son ~230.
 * El tope deja margen sobre eso: una dirección canónica propia nunca se toma por desconocida.
 */
export const LARGO_MAXIMO_HASH = 256;
/** `true` si el valor es uno de los filtros de Cruce. */
export function esVerDeCruce(valor: string | undefined): valor is VerDeCruce {
  return VER_DE_CRUCE.some((v) => v === valor);
}
/** El `?ver=` que corresponde a un valor de la interfaz (un radio, por ejemplo), o `undefined` si es «todas» o no es de esa vista. */
export function verDeLaVista(vista: Vista, valor: string): VerDeRuta | undefined {
  if (valor === "todas") return undefined;
  return VER_POR_VISTA[vista]?.find((v) => v === valor);
}
/** Una ruta nueva a partir de `ruta` con `cambios`: un valor `undefined` quita ese parámetro. No modifica la original. */
export function aplicarCambios(ruta: Ruta, cambios: Partial<Ruta>): Ruta {
  const m = { ...ruta, ...cambios };
  const nueva: Ruta = { vista: m.vista };
  if (m.ver !== undefined) nueva.ver = m.ver;
  if (m.fila !== undefined) nueva.fila = m.fila;
  if (m.linea !== undefined) nueva.linea = m.linea;
  if (m.q !== undefined) nueva.q = m.q;
  if (m.orden !== undefined) nueva.orden = m.orden;
  if (m.umbral !== undefined) nueva.umbral = m.umbral;
  if (m.escena !== undefined) nueva.escena = m.escena;
  return nueva;
}
/** Lo que se lee de `?q=`: más largo se corta. El buscador de la Planilla debería tener este `maxlength`. */
export const LARGO_MAXIMO_BUSQUEDA = 60;
/** `q` ya codificado nunca pasa de esto, para que la dirección entera no supere `LARGO_MAXIMO_HASH`. */
const LARGO_MAXIMO_BUSQUEDA_CODIFICADA = 150;

export const AVISO_ESCENA_SOLO_DEL_EJEMPLO = "La escena es solo del ejemplo: con sus datos no se muestra.";

/** La consulta (lo que va antes del `#`) más larga que se lee; más que eso se descarta sin mirarla. */
const LARGO_MAXIMO_CONSULTA = 256;

/**
 * Entrada desde el portafolio: `?ejemplo=1` (antes del `#`) pide abrir con el lote de ejemplo ya cargado. Solo vale ese parámetro, con el valor «1», una sola vez; todo lo demás
 * (otro valor, otro nombre, una consulta enorme) se ignora y la página arranca como siempre. `consulta` es `location.search`.
 */
export function pideElEjemplo(consulta: string): boolean {
  if (consulta.length > LARGO_MAXIMO_CONSULTA) return false;
  const valores = new URLSearchParams(consulta).getAll("ejemplo");
  return valores.length === 1 && valores[0] === "1";
}

/** Entrada por defecto: sin datos, Carga; con datos (al menos una factura en la planilla), Cruce. */
export function entradaPorDefecto(hayDatos: boolean): Vista {
  return hayDatos ? "cruce" : "carga";
}

/** Lo que el enrutador necesita saber de la aplicación para sanear. Nada de esto viene de la dirección. */
export interface ContextoDeRuta {
  /** Hay al menos una factura en la planilla. */
  hayDatos: boolean;
  /** Hay datos y alguno no es del ejemplo (la escena es solo del ejemplo). Si se omite, no se descarta la escena. */
  datosPropios?: boolean;
  /** Si se pasa, `?fila=N` solo vale para números que existen. */
  existeFila?: (numero: number) => boolean;
  /** Si se pasa, `?linea=N` solo vale para renglones del registro que existen. */
  existeLinea?: (numero: number) => boolean;
}

export interface LecturaDeHash {
  ruta: Ruta;
  /** La dirección canónica de esa ruta. */
  hash: string;
  /** `true` si lo que llegó no es la forma canónica: hay que reemplazar la dirección (`replaceState`, sin historial). */
  reescribir: boolean;
  /** Texto fijo para el aviso efímero (nunca incluye lo escrito en la dirección), o `null` si no hay nada que decir. */
  aviso: string | null;
  /** La dirección pide una escena y todavía no hay datos: hay que cargar el ejemplo completo primero. */
  cargarEjemplo: boolean;
}

function decodificar(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return "";
  }
}

/** El texto de `q` acotado: sin caracteres de control (`Cc`), de formato (`Cf`: U+202E, U+200B…) ni de reemplazo (U+FFFD), hasta 60 caracteres y codificable en 150. */
function acotarBusqueda(texto: string): string {
  const letras = Array.from(texto.replace(/[\p{Cc}\p{Cf}�]/gu, "")).slice(0, LARGO_MAXIMO_BUSQUEDA);
  while (letras.length > 0 && encodeURIComponent(letras.join("")).length > LARGO_MAXIMO_BUSQUEDA_CODIFICADA) letras.pop();
  return letras.join("");
}

/** Un número entero positivo escrito solo con dígitos (hasta 6), o `null`. */
function enteroPositivo(texto: string | null): number | null {
  if (texto === null || !/^\d{1,6}$/.test(texto)) return null;
  const n = Number(texto);
  return n >= 1 ? n : null;
}

function vistaDe(segmento: string): Vista | null {
  const s = segmento.toLowerCase();
  return VISTAS.find((v) => v === s) ?? null;
}

function sanearParametros(vista: Vista, consulta: URLSearchParams, contexto: ContextoDeRuta): { ruta: Ruta; avisoDeEscena: boolean } {
  const ruta: Ruta = { vista };
  const lista = VER_POR_VISTA[vista];
  const ver = consulta.get("ver");
  const valido = ver === null || ver === "todas" ? undefined : lista?.find((v) => v === ver);
  if (valido !== undefined) ruta.ver = valido;

  if (vista === "carga" || vista === "cruce" || vista === "planilla") {
    const fila = enteroPositivo(consulta.get("fila"));
    if (fila !== null && (contexto.existeFila?.(fila) ?? true)) ruta.fila = fila;
  }
  if (vista === "cruce" && ruta.fila === undefined) {
    const linea = enteroPositivo(consulta.get("linea"));
    if (linea !== null && (contexto.existeLinea?.(linea) ?? true)) ruta.linea = linea;
  }
  if (vista === "planilla") {
    const q = acotarBusqueda(consulta.get("q") ?? "");
    if (q !== "") ruta.q = q;
    const orden = ORDENES_DE_PLANILLA.find((o) => o === consulta.get("orden"));
    if (orden !== undefined && orden !== "planilla") ruta.orden = orden;
  }
  if (vista === "cruce" || vista === "planilla" || vista === "pagos") {
    const texto = consulta.get("umbral");
    const umbral = texto === null || texto.length > 6 ? null : interpretarUmbral(texto);
    if (umbral !== null && umbral !== UMBRAL_ANTIGUEDAD_POR_DEFECTO) ruta.umbral = umbral;
  }
  let avisoDeEscena = false;
  if (vista === "cruce") {
    const escena = ESCENAS.find((e) => e === consulta.get("escena"));
    if (escena !== undefined) {
      if (contexto.datosPropios === true) avisoDeEscena = true;
      else ruta.escena = escena;
    }
  }
  return { ruta, avisoDeEscena };
}

/** La dirección canónica de una ruta: parámetros en un orden fijo y sin los valores por defecto. */
export function construirHash(ruta: Ruta): string {
  const partes: string[] = [];
  if (ruta.ver !== undefined && ruta.ver !== "todas") partes.push(`ver=${encodeURIComponent(ruta.ver)}`);
  if (ruta.fila !== undefined) partes.push(`fila=${ruta.fila}`);
  if (ruta.linea !== undefined) partes.push(`linea=${ruta.linea}`);
  // La búsqueda se acota acá también: lo que la aplicación escribe en la barra tiene que poder leerse de vuelta (el buscador deja 60 caracteres y, codificados, pueden pasar el tope).
  const q = ruta.q === undefined ? "" : acotarBusqueda(ruta.q);
  if (q !== "") partes.push(`q=${encodeURIComponent(q)}`);
  if (ruta.orden !== undefined && ruta.orden !== "planilla") partes.push(`orden=${ruta.orden}`);
  if (ruta.umbral !== undefined && ruta.umbral !== UMBRAL_ANTIGUEDAD_POR_DEFECTO) partes.push(`umbral=${ruta.umbral}`);
  if (ruta.escena !== undefined) partes.push(`escena=${ruta.escena}`);
  return `#/${ruta.vista}${partes.length === 0 ? "" : `?${partes.join("&")}`}`;
}

function nombreDeEntrada(vista: Vista): string {
  return NOMBRES_DE_MODULO[vista];
}

/**
 * Lee un hash. Una dirección vacía (`""`, `#`, `#/`) va a la entrada por defecto sin aviso; una que no existe, con el aviso fijo «La dirección no existe: se muestra Carga.» (o Cruce).
 * `#pagos` y `#planilla` (las de hoy) se reescriben a `#/pagos` y `#/planilla`.
 */
export function leerHash(hash: string, contexto: ContextoDeRuta): LecturaDeHash {
  const entrada = entradaPorDefecto(contexto.hayDatos);
  const aEntrada = (aviso: string | null): LecturaDeHash => ({ ruta: { vista: entrada }, hash: construirHash({ vista: entrada }), reescribir: true, aviso, cargarEjemplo: false });
  const desconocida = (): LecturaDeHash => aEntrada(`La dirección no existe: se muestra ${nombreDeEntrada(entrada)}.`);

  if (hash.length > LARGO_MAXIMO_HASH) return desconocida();
  const sinNumeral = hash.startsWith("#") ? hash.slice(1) : hash;
  if (sinNumeral === "" || sinNumeral === "/") return aEntrada(null);

  const signo = sinNumeral.indexOf("?");
  const ruta = signo === -1 ? sinNumeral : sinNumeral.slice(0, signo);
  const textoConsulta = signo === -1 ? "" : sinNumeral.slice(signo + 1);
  // Con barra inicial es la forma de hoy; sin barra, solo las cinco direcciones viejas (`#pagos`, `#planilla`).
  const segmento = decodificar(ruta.startsWith("/") ? ruta.slice(1) : ruta).replace(/\/$/, "");
  const vista = vistaDe(segmento);
  if (vista === null) return desconocida();

  const { ruta: saneada, avisoDeEscena } = sanearParametros(vista, new URLSearchParams(textoConsulta), contexto);
  const canonico = construirHash(saneada);
  return {
    ruta: saneada,
    hash: canonico,
    reescribir: canonico !== hash,
    aviso: avisoDeEscena ? AVISO_ESCENA_SOLO_DEL_EJEMPLO : null,
    cargarEjemplo: saneada.escena !== undefined && !contexto.hayDatos,
  };
}

// ---------------------------------------------------------------- Qué hace el navegador al cambiar

/**
 * - `vista`: otra lámina. Agrega historial, el foco va al `h1`, cambia el título y el destino actual.
 * - `cajon`: abrir, cambiar o cerrar un cajón (`?fila=` o `?linea=`). Agrega historial; el foco lo maneja el cajón.
 * - `consulta`: filtro, orden, búsqueda, umbral o escena. Reemplaza el historial y el foco NO se mueve.
 * - `nada`: la misma ruta.
 */
export type TipoDeCambio = "vista" | "cajon" | "consulta" | "nada";

export function tipoDeCambio(antes: Ruta, despues: Ruta): TipoDeCambio {
  if (antes.vista !== despues.vista) return "vista";
  // En Carga `?fila=` elige la factura de la lectora: no es un cajón.
  if (antes.vista !== "carga" && (antes.fila !== despues.fila || antes.linea !== despues.linea)) return "cajon";
  return construirHash(antes) === construirHash(despues) ? "nada" : "consulta";
}

/** Atrás y adelante recorren vistas y cajones; los filtros, el orden, la búsqueda y el umbral reemplazan la entrada. */
export function usaHistorial(tipo: TipoDeCambio): boolean {
  return tipo === "vista" || tipo === "cajon";
}
