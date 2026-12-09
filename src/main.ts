// Interfaz. Todo el texto que viene de datos del usuario se inserta con textContent / value, nunca como HTML.
// Qué se dice y con qué tono lo decide `vista.ts` (puro, con tests); aquí solo se arman y se actualizan los elementos.
// Los ids, clases y atributos que se usan acá son los de `index.html` y los estilos.

import "./estilos.css";
import {
  UMBRAL_ANTIGUEDAD_POR_DEFECTO,
  diasDeFila,
  ordenarPorAntiguedad,
  resolverReferencia,
  textoReferencia,
  contarAntiguas,
  type Referencia,
  validarFechaReferencia,
  validarUmbral,
} from "./antiguedad.ts";
import {
  NOMBRES_TIPO,
  formatearFecha,
  formatearMonto,
  formatearNumeroCmp,
  nombreTipo,
  simboloMoneda,
  formatearImporte,
  type Campo,
  type Comprobante,
} from "./comprobante.ts";
import {
  LIMITE_BYTES,
  conciliar,
  filasCargadasDosVeces,
  lineasLeidas,
  partesClaveRepetida,
  describirDesgloseIlegible,
  describirEncabezadosDuplicados,
  describirImportesExcesivos,
  describirLineasInvalidas,
  partesRegistro,
  itemsAtencion,
  leerRegistro,
  lineaMenor,
  resumenConciliacion,
  type Conciliacion,
  FILTROS_CON_CONTEO,
  type FiltroFilas,
  type LecturaRegistro,
} from "./conciliacion.ts";
import { aCsv } from "./csv.ts";
import { formatearCuit } from "./cuit.ts";
import { conConfirmacion as confirmarAccion } from "./confirmar-accion.ts";
import { crearEtiqueta, elemento, hijo, marcaSinDato, pintarMensaje, textoDeAccion, type TonoMensaje } from "./dom.ts";
import {
  CAMPOS_DESGLOSE,
  conDesgloseDelRegistro,
  editarDesglose,
  hayDesglose,
  origenDesglose,
  textoDeDesglose,
  textoOrigenDesglose,
  type CampoDesglose,
} from "./desglose.ts";
import {
  CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO,
  esFilaDeEjemplo,
  generarEjemplosCompletos,
  hayDatosPropios,
  registroCorregidoEjemplo,
  registroEjemploCompleto,
} from "./ejemplos.ts";
import { extractoEjemplo } from "./ejemplos-pagos.ts";
import { iniciarGuia } from "./guia.ts";
import { icono } from "./iconos.ts";
import { ErrorLectura, cancelarLecturas, textosQrDeArchivo } from "./lectura.ts";
import { procesarLote, type Lectura } from "./lote.ts";
import { desplazarA, irA } from "./navegacion.ts";
import { acomodarNodos } from "./orden-dom.ts";
import type { ControlPagos, VistaDeSaldo } from "./pagos-modulo.ts";
import {
  agregarFila,
  crearFila,
  duplicadas,
  editarFila,
  estadoFila,
  quitarFila,
  resumen,
  siguienteId,
  totalesPorMoneda,
  type Fila,
} from "./planilla.ts";
import { ErrorQr, leerUrlQr } from "./qr-arca.ts";
import { decodificarTexto } from "./texto.ts";
import {
  ETIQUETA_EDITADA,
  anuncioConciliacion,
  anuncioOrden,
  anuncioReferencia,
  anuncioUmbral,
  avisosConControl,
  conteosFiltros,
  detalleFilaPartes,
  estadoDeZona,
  etiquetaConciliacion,
  etiquetaAntigua,
  etiquetaDuplicada,
  etiquetaLectura,
  limitarLista,
  metaComprobantes,
  metaPlanilla,
  metaRegistro,
  metaResultado,
  monedaDeRegistro,
  nombreBotonEditar,
  presentarAtencion,
  protagonista,
  resumenAntiguedad,
  textoErrorRegistro,
  textoFinalLote,
  textoLectura,
  textoMostrando,
  textosZonaComprobantes,
  textosZonaRegistro,
  tituloComprobante,
  totalesVista,
  type EstadoZona,
  describedbyConError,
  textoPlanillaVaciada,
  textoRegistroCargado,
  type ParteDetalle,
  type TextosZona,
} from "./vista.ts";
import {
  anuncioFilaAbierta,
  etiquetaControl,
  filaVisible,
  nombreSeveridad,
  observacionesDeFila,
  presentacionResumenControl,
  resumenControl,
  textoDetalleResumenControl,
  textoResumenControl,
  tituloObservaciones,
  type ObservacionVista,
  type ResumenControl,
} from "./vista-control.ts";
import { desplegarSiHaceFalta } from "./ventanas.ts";
import { buscarEnLaPlanilla } from "./buscar.ts";
import { contadoresDelMenu } from "./contadores.ts";
import { type Escena, type Ruta, type TipoDeCambio, type Vista, type VerDeCruce, aplicarCambios, construirHash, esVerDeCruce, pideElEjemplo, verDeLaVista } from "./enrutador.ts";
import { entrada as entradaDeLasVistas } from "./entrada.ts";
import {
  AVISO_PORTAPAPELES_NEGADO,
  anuncioDeCopiasQuitadas,
  anuncioDeDatosCopiados,
  anuncioDeFacturaCompletada,
  anuncioDelRegistroCorregido,
  armarLlamada,
  datosParaCopiar,
  pasosDeLaEscena,
  pasosDeMas,
  type IdDePaso,
  type PasoDeLaLlamada,
} from "./llamada.ts";
import { lecturaDeAntiguedad } from "./lecturas-cruce.ts";
import { type Marco, iniciarMarco } from "./marco.ts";
import { construirRegla, referenciaDeLaFactura, type Material, type ReglaDeConciliacion } from "./regla.ts";
import { sincronizar } from "./sincronizar.ts";
import { conteosDeLaMesa } from "./mesa.ts";
import { anuncioDeLaBusqueda, anuncioDeLaMesa, tituloDePlanillaSinResultados, textoDeLaFechaDeReferencia } from "./textos-marco.ts";
import { crearVistaDeCajon } from "./vista-cajon.ts";
import { crearVistaDeCarga } from "./vista-carga.ts";
import { crearVistaDeMesa } from "./vista-mesa.ts";
import { crearVistaDeRegla } from "./vista-regla.ts";

// ------------------------------------------------------------------ Configuración

/**
 * D5: mientras el repositorio sea privado el enlace "Código fuente" da 404, así que se oculta.
 * Al publicarlo hay que cambiar solo estas dos líneas: la dirección del repositorio público y este interruptor.
 */
const URL_REPOSITORIO_PUBLICO = "https://github.com/aslow01/demo-lector-facturas";
const REPOSITORIO_PUBLICO = true;
const DESTELLO_FILA_NUEVA_EN_MS = 1200;

// ------------------------------------------------------------------ Estado y elementos

let filas: Fila[] = [];
/** Registro de lo ya cargado en el sistema de gestión (opcional) y el cruce con la planilla actual. */
let registro: LecturaRegistro | null = null;
let origenRegistro = "";
let conciliacion: Conciliacion | null = null;
let cola: Promise<void> = Promise.resolve();
/** Cuántas filas deja ver el filtro actual (para anunciar "Mostrando N de M"). */
let visiblesEnPlanilla = 0;
/** "Ver solo estos" del resumen del control: deja en la planilla solo los comprobantes con observaciones (se combina con los filtros de conciliación). */
let soloConObservaciones = false;
/**
 * Se incrementa cada vez que la planilla se vacía o se reemplaza. Cada tanda de archivos guarda el número con el que nació y
 * se corta sola si ya no coincide: así "Vaciar" durante la lectura no deja que la planilla se vuelva a llenar.
 */
let generacion = 0;
/** Antigüedad de lo que falta cargar (ver `antiguedad.ts`). La fecha manual vacía = la de referencia por defecto. */
let fechaReferenciaManual = "";
let umbralAntiguedad = UMBRAL_ANTIGUEDAD_POR_DEFECTO;
type OrdenDeLaPlanilla = "numero" | "antiguedad" | "fecha" | "importe";
let ordenPlanilla: OrdenDeLaPlanilla = "numero";
/** La búsqueda de la Planilla (`?q=`). */
let busqueda = "";
/** Ya se copiaron los datos de lo que falta cargar (paso 1 de la llamada): copiar no cambia la regla, así que se recuerda acá. */
let copiado = false;
/** La ruta que se está viendo; la mantiene el marco. */
let rutaActual: Ruta = { vista: "carga" };
let marco: Marco | null = null;
/** Mensaje de un valor inválido en el campo (vacío si el valor es válido). Mientras hay uno, el campo conserva lo que se escribió. */
// Lo último que se escribió y no era válido (`null` si el campo está bien). El mensaje se arma al pintar, con el valor que se sigue
// usando en ese momento: si guardara el texto armado, "Se sigue usando 12/11/2026" quedaría viejo al cambiar la planilla.
let invalidoUmbral: string | null = null;
let invalidoFecha: string | null = null;
let referenciaVigente: Referencia = { fecha: "", origen: "hoy" };

/** Lo que cada zona de carga necesita para saber en qué estado está. */
const zonaFacturas = { arrastrando: false, procesando: false, error: "", actual: 0, total: 0, archivo: "" };
const zonaCsv = { arrastrando: false, error: "" };

const zona = elemento<HTMLDivElement>("zona");
const entradaArchivos = elemento<HTMLInputElement>("archivos");
const formularioUrl = elemento<HTMLFormElement>("form-url");
const areaUrl = elemento<HTMLTextAreaElement>("url-qr");
const botonEjemplos = elemento<HTMLButtonElement>("ejemplos");
const mensajes = elemento<HTMLParagraphElement>("mensajes");
const textoEstadoZona = elemento<HTMLElement>("estado-zona");
const barraProgreso = elemento<HTMLProgressElement>("progreso");
const ventanaComprobantes = elemento<HTMLElement>("fuente-comprobantes");
const metaComprobantesEl = elemento<HTMLElement>("meta-comprobantes");
const metaRegistroEl = elemento<HTMLElement>("meta-registro");
const metaResultadoEl = elemento<HTMLElement>("meta-resultado");
const metaPlanillaEl = elemento<HTMLElement>("meta-planilla");

const resumenResultado = elemento<HTMLElement>("resultado-resumen");
const vacioResultado = elemento<HTMLElement>("vacio-resultado");
const pasoSiguiente = elemento<HTMLElement>("siguiente-paso");
const principalConcilia = elemento<HTMLElement>("concilia-principal");
const tarjetaAtencion = elemento<HTMLElement>("concilia-resumen");
const atencionConcilia = elemento<HTMLElement>("concilia-atencion");
const menorConcilia = elemento<HTMLElement>("concilia-menor");
const lecturaResumen = elemento<HTMLElement>("lectura-resumen");
const avisosConcilia = elemento<HTMLElement>("concilia-avisos");
const bloqueDosVeces = elemento<HTMLElement>("dos-veces");
const listaDosVeces = elemento<HTMLUListElement>("lista-dos-veces");
const bloqueNoRecibidas = elemento<HTMLElement>("no-recibidas");
const listaNoRecibidas = elemento<HTMLUListElement>("lista-no-recibidas");

const grupoFiltros = elemento<HTMLElement>("filtros");
const planillaSeccion = elemento<HTMLElement>("planilla");
const envoltorio = elemento<HTMLDivElement>("envoltorio");
const tabla = elemento<HTMLTableElement>("tabla");
const cuerpo = elemento<HTMLTableSectionElement>("cuerpo");
const notaEjemplo = elemento<HTMLElement>("nota-ejemplo");
const bloqueTotales = elemento<HTMLElement>("totales");
const listaTotales = elemento<HTMLUListElement>("lista-totales");
const resumenDelControl = elemento<HTMLElement>("control-resumen");
const iconoDelControl = elemento<HTMLElement>("control-icono");
const titularDelControl = elemento<HTMLElement>("control-titular");
const detalleDelControl = elemento<HTMLElement>("control-detalle");
const botonFiltrarControl = elemento<HTMLButtonElement>("control-filtrar");
const botonExportar = elemento<HTMLButtonElement>("exportar");
const botonVaciar = elemento<HTMLButtonElement>("vaciar");

const zonaRegistro = elemento<HTMLDivElement>("zona-registro");
const entradaRegistro = elemento<HTMLInputElement>("archivo-registro");
const textoEstadoZonaRegistro = elemento<HTMLElement>("estado-zona-registro");
const botonRegistroEjemplo = elemento<HTMLButtonElement>("registro-ejemplo");
const botonRegistroEjemplo2 = elemento<HTMLButtonElement>("registro-ejemplo-2");
const botonQuitarRegistro = elemento<HTMLButtonElement>("quitar-registro");
const mensajesRegistro = elemento<HTMLParagraphElement>("mensajes-registro");
const botonEjemploCompleto = elemento<HTMLButtonElement>("ejemplo-completo");
const botonEjemploCompleto2 = elemento<HTMLButtonElement>("ejemplo-completo-2");

/** Id viejo del texto de "sin filas"; si la maquetación todavía lo conserva, se muestra y oculta junto con el estado vacío. */
const textoVacioViejo = document.getElementById("vacio");

function avisar(texto: string, tono: TonoMensaje = "info"): void {
  pintarMensaje(mensajes, texto, tono);
}

function avisarRegistro(texto: string, tono: TonoMensaje = "info"): void {
  pintarMensaje(mensajesRegistro, texto, tono);
}

/**
 * Región de estado solo para lectores de pantalla (A1): "Mostrando N de M comprobantes" al filtrar y el resumen al terminar
 * de conciliar. Existe desde el arranque (si aparece junto con el texto, los lectores no la anuncian) y se vacía antes de
 * escribir para que un texto repetido vuelva a anunciarse.
 */
const regionAnuncios = document.createElement("p");
regionAnuncios.id = "anuncios";
regionAnuncios.className = "solo-lectores";
regionAnuncios.setAttribute("role", "status");
regionAnuncios.setAttribute("aria-live", "polite");
document.body.appendChild(regionAnuncios);

let relojDeLosAnuncios: number | undefined;
let relojDeLaEscrituraDelAnuncio: number | undefined;
/** Cuánto queda escrito un anuncio: después se vacía la región, para no dejar en el árbol una frase vieja que ya no es cierta. */
const VISIBLE_DEL_ANUNCIO_MS = 15_000;
function anunciar(texto: string): void {
  window.clearTimeout(relojDeLosAnuncios);
  window.clearTimeout(relojDeLaEscrituraDelAnuncio);
  regionAnuncios.textContent = "";
  if (texto === "") return;
  relojDeLaEscrituraDelAnuncio = window.setTimeout(() => (regionAnuncios.textContent = texto), 60);
  relojDeLosAnuncios = window.setTimeout(() => (regionAnuncios.textContent = ""), VISIBLE_DEL_ANUNCIO_MS);
}

/**
 * Pestaña «Pagos»: concilia un extracto de pagos con las facturas de la planilla. Comparte con la planilla la fecha de referencia y el
 * umbral de antigüedad; `actualizarEstados` le avisa cada vez que la planilla cambia.
 */
interface ModuloDePagos {
  pagos: ControlPagos;
  vistaSaldo: VistaDeSaldo;
}
/** El conciliador de pagos ya cargado (`null` hasta que se abre «Pagos» o se pide el ejemplo de pagos). Pesa aparte: no entra en la carga inicial. */
let moduloDePagos: ModuloDePagos | null = null;
let cargandoPagos: Promise<ModuloDePagos> | null = null;

/** Baja el conciliador de pagos (una sola vez), lo cablea y lo pinta con lo que ya hay en la planilla. */
function cargarPagos(): Promise<ModuloDePagos> {
  cargandoPagos ??= import("./pagos-modulo.ts").then((m) => {
    const vistaSaldo = m.crearVistaDeSaldo();
    const pagos = m.iniciarPagos({
      filas: () => filas,
      referencia: () => referenciaVigente,
      umbral: () => umbralAntiguedad,
      anunciar,
      alPintar: (estado) => vistaSaldo.pintar(estado, filas, rutaActual.vista === "pagos" ? rutaActual : { vista: "pagos" }),
    });
    moduloDePagos = { pagos, vistaSaldo };
    // Lo que la dirección pedía de Pagos (el filtro) y la entrada de la lámina se aplican ahora que existe; `actualizarEstados` lo pinta todo, contadores del menú incluidos.
    aplicarElFiltroDePagos(rutaActual, true);
    actualizarEstados();
    vistaSaldo.alMostrar(rutaActual.vista === "pagos");
    return moduloDePagos;
  });
  return cargandoPagos;
}

/** Apaga «Ver solo estos» y lo dice en voz alta: el cambio no lo hizo la persona, y la lista cambia sola. */
function quitarFiltroDeControl(anuncio: string): void {
  if (!soloConObservaciones) return;
  soloConObservaciones = false;
  anunciar(anuncio);
}

function tituloPlanilla(): HTMLElement | null {
  return document.getElementById("titulo-planilla") ?? planillaSeccion.querySelector<HTMLElement>("h2");
}

function esTactil(): boolean {
  return window.matchMedia("(hover: none)").matches;
}

/** La confirmación en dos pasos de siempre (`confirmar-accion.ts`): por defecto el aviso va a la región de estado de «Facturas recibidas». */
function conConfirmacion(
  boton: HTMLButtonElement,
  opciones: { necesita: () => boolean; textoConfirmar: string | (() => string); aviso: string | (() => string); accion: () => void; destino?: HTMLElement },
): void {
  confirmarAccion(boton, { ...opciones, destino: opciones.destino ?? mensajes });
}

// ------------------------------------------------------------------ Texto de cada campo

function textoDeCampo(d: Comprobante, campo: Campo): string {
  switch (campo) {
    case "cuit":
      return formatearCuit(d.cuit);
    case "tipoCmp":
      return d.tipoCmp === null ? "" : String(d.tipoCmp);
    case "ptoVta":
      return d.ptoVta === null ? "" : String(d.ptoVta).padStart(4, "0");
    case "nroCmp":
      return d.nroCmp === null ? "" : String(d.nroCmp).padStart(8, "0");
    case "fecha":
      return formatearFecha(d.fecha);
    case "moneda":
      return simboloMoneda(d.moneda);
    case "importe":
      return formatearImporte(d.importe);
    case "codAut":
      return d.codAut;
  }
}

/** El texto de una celda, o la marca de "sin dato" si no hay. */
function ponerCelda(celda: HTMLElement, texto: string): void {
  if (texto === "") celda.replaceChildren(marcaSinDato());
  else celda.textContent = texto;
}

/** Pinta el detalle de una línea: el CUIT y los importes en su propio `span`, para que nunca se corten entre renglones (E7). */
function pintarDetalle(destino: HTMLElement, partes: readonly ParteDetalle[]): void {
  if (partes.length === 0) return;
  agregarPartes(hijo(destino, "p", "detalle"), partes);
}

/** Agrega los trozos a un elemento: el texto suelto como texto y los códigos y montos en su `span` (con `textContent`, nunca `innerHTML`). */
function agregarPartes(destino: HTMLElement, partes: readonly ParteDetalle[]): void {
  for (const parte of partes) {
    if (parte.tipo === "texto") destino.append(parte.texto);
    else hijo(destino, "span", parte.tipo, parte.texto);
  }
}

// ------------------------------------------------------------------ Etiquetas y filas

interface Control {
  entrada: HTMLInputElement | HTMLSelectElement;
  marcaEditado: HTMLElement;
  error: HTMLElement;
  textoError: HTMLElement;
}

/** El panel de edición que se inserta debajo de la fila mientras se edita. */
interface Panel {
  tr: HTMLTableRowElement;
  celda: HTMLTableCellElement;
  titulo: HTMLElement;
  controles: Map<Campo, Control>;
  listaAvisos: HTMLElement;
  bloqueAvisos: HTMLElement;
  /** Neto, IVA, otros conceptos y vencimiento del CAE: lo que el QR no trae. */
  controlesDesglose: Map<CampoDesglose, Control>;
  /** De dónde sale el desglose que se ve ahora (registro, escrito a mano o ninguno). */
  origenDesglose: HTMLElement;
  /** Observaciones del control del comprobante, antes de los campos. */
  bloqueControl: HTMLElement;
  tituloControl: HTMLElement;
  listaControl: HTMLElement;
}

interface Celdas {
  tr: HTMLTableRowElement;
  numero: HTMLElement;
  concilia: HTMLElement;
  linea1: HTMLElement;
  linea2: HTMLElement;
  meta: HTMLElement;
  emisor: HTMLElement;
  fecha: HTMLElement;
  importe: HTMLElement;
  lectura: HTMLElement;
  botonEditar: HTMLButtonElement;
  panel: Panel | null;
}
const celdasPorFila = new Map<number, Celdas>();
/** Filas que se están editando (por id). */
const enEdicion = new Set<number>();
/** La fila cuya edición está montada en el cajón (y no en la Planilla), si hay una. */
let edicionEnCajon: number | null = null;

function filtroActual(): FiltroFilas {
  const marcado = grupoFiltros.querySelector<HTMLInputElement>('input[name="filtro"]:checked');
  const v = marcado?.value;
  return FILTROS_CON_CONTEO.find((f) => f === v) ?? "todas";
}

function marcarFiltro(filtro: FiltroFilas): void {
  for (const radio of grupoFiltros.querySelectorAll<HTMLInputElement>('input[name="filtro"]')) radio.checked = radio.value === filtro;
}

function construirFila(fila: Fila): Celdas {
  const tr = document.createElement("tr");
  tr.setAttribute("role", "row");
  const celda = (clase: string, etiqueta: string): HTMLTableCellElement => {
    const td = hijo(tr, "td", clase);
    td.setAttribute("role", "cell");
    td.dataset.etiqueta = etiqueta;
    return td;
  };

  const numero = celda("c-num", "N.º");
  const concilia = celda("c-concilia", "Conciliación");
  const comprobante = celda("c-comprobante", "Comprobante");
  // A5: el comprobante nombra la fila ("Factura A 0003-00001245"), así que es su cabecera. Rol explícito, como el resto de la tabla.
  comprobante.setAttribute("role", "rowheader");
  const emisor = celda("c-emisor", "CUIT emisor");
  const fecha = celda("c-fecha", "Fecha");
  const importe = celda("c-importe", "Importe");
  const lectura = celda("c-lectura", "Lectura");
  const acciones = celda("c-acciones", "Acciones");

  const botonEditar = hijo(acciones, "button", "boton boton-chico boton-secundario", "Editar");
  botonEditar.type = "button";
  botonEditar.setAttribute("aria-expanded", "false");
  botonEditar.addEventListener("click", () => {
    if (enEdicion.has(fila.id)) cerrarEdicion(fila.id);
    else abrirEdicion(fila.id);
  });

  const celdas: Celdas = {
    tr,
    numero,
    concilia,
    linea1: hijo(comprobante, "span", "linea-1"),
    linea2: hijo(comprobante, "span", "linea-2"),
    meta: hijo(comprobante, "span", "meta-compacta"),
    emisor,
    fecha,
    importe,
    lectura,
    botonEditar,
    panel: null,
  };
  tr.classList.add("fila-nueva");
  window.setTimeout(() => tr.classList.remove("fila-nueva"), DESTELLO_FILA_NUEVA_EN_MS);
  return celdas;
}

// ------------------------------------------------------------------ Panel de edición

const CAMPOS_EDICION: ReadonlyArray<{ campo: Campo; etiqueta: string; mono?: boolean; modo?: HTMLInputElement["inputMode"] }> = [
  { campo: "importe", etiqueta: "Importe", modo: "decimal" },
  { campo: "moneda", etiqueta: "Moneda" },
  { campo: "cuit", etiqueta: "CUIT emisor", mono: true, modo: "numeric" },
  { campo: "tipoCmp", etiqueta: "Tipo" },
  { campo: "ptoVta", etiqueta: "Punto de venta", mono: true, modo: "numeric" },
  { campo: "nroCmp", etiqueta: "Número", mono: true, modo: "numeric" },
  { campo: "fecha", etiqueta: "Fecha" },
  { campo: "codAut", etiqueta: "CAE", mono: true, modo: "numeric" },
];

function crearSelectorTipo(fila: Fila): HTMLSelectElement {
  const select = document.createElement("select");
  select.add(new Option("(sin dato)", ""));
  const codigos = Object.keys(NOMBRES_TIPO).map(Number);
  const actual = fila.datos.tipoCmp;
  if (actual !== null && !codigos.includes(actual)) codigos.push(actual);
  for (const codigo of codigos) select.add(new Option(nombreTipo(codigo), String(codigo)));
  select.value = actual === null ? "" : String(actual);
  return select;
}

function construirPanel(fila: Fila): Panel {
  const tr = document.createElement("tr");
  tr.className = "fila-edicion";
  tr.id = `panel-edicion-${fila.id}`;
  tr.setAttribute("role", "row");
  const celda = hijo(tr, "td");
  celda.setAttribute("role", "cell");
  celda.colSpan = columnasVisibles();

  const titulo = hijo(celda, "h3", "solo-lectores");
  // Lo que hay que mirar va antes de los campos: se lee primero y es lo que se corrige después.
  const bloqueControl = hijo(celda, "div", "edicion-control");
  bloqueControl.hidden = true;
  const tituloControl = hijo(bloqueControl, "h4", "edicion-control-titulo");
  tituloControl.id = `control-titulo-${fila.id}`;
  bloqueControl.setAttribute("role", "group");
  bloqueControl.setAttribute("aria-labelledby", tituloControl.id);
  const listaControl = hijo(bloqueControl, "ul", "control-lista");
  const rejilla = hijo(celda, "div", "campos-edicion");
  const controles = new Map<Campo, Control>();
  for (const def of CAMPOS_EDICION) {
    const id = `campo-${fila.id}-${def.campo}`;
    const grupo = hijo(rejilla, "div", "campo");
    grupo.dataset.campo = def.campo;
    const etiqueta = hijo(grupo, "label", "campo-etiqueta", def.etiqueta);
    etiqueta.htmlFor = id;

    let entrada: HTMLInputElement | HTMLSelectElement;
    if (def.campo === "tipoCmp") {
      entrada = crearSelectorTipo(fila);
      entrada.className = "entrada";
    } else {
      const input = document.createElement("input");
      input.type = "text";
      input.value = textoDeCampo(fila.datos, def.campo);
      input.autocomplete = "off";
      input.spellcheck = false;
      if (def.modo) input.inputMode = def.modo;
      input.className = def.mono ? "entrada entrada-mono" : "entrada";
      entrada = input;
    }
    entrada.id = id;
    grupo.appendChild(entrada);

    const marcaEditado = hijo(grupo, "span", "campo-editado", "Editado");
    marcaEditado.hidden = true;
    const error = hijo(grupo, "p", "error-campo");
    error.id = `error-${id}`;
    error.hidden = true;
    error.appendChild(icono("alerta"));
    const textoError = hijo(error, "span");

    entrada.addEventListener("change", () => alEditar(fila.id, def.campo));
    controles.set(def.campo, { entrada, marcaEditado, error, textoError });
  }

  // Desglose: el QR no lo trae. Sale del registro (si trae esas columnas) o se escribe acá; lo escrito manda.
  const controlesDesglose = new Map<CampoDesglose, Control>();
  const bloqueDesglose = hijo(celda, "div", "edicion-lectura edicion-desglose");
  bloqueDesglose.setAttribute("role", "group");
  const tituloDesglose = hijo(bloqueDesglose, "p", "edicion-avisos-titulo", "Desglose del comprobante");
  tituloDesglose.id = `desglose-titulo-${fila.id}`;
  bloqueDesglose.setAttribute("aria-labelledby", tituloDesglose.id);
  const origenDelDesglose = hijo(bloqueDesglose, "p", "edicion-desglose-origen");
  origenDelDesglose.id = `desglose-origen-${fila.id}`;
  // La nota de origen ("Sin desglose: el QR no trae…") se lee al entrar al grupo.
  bloqueDesglose.setAttribute("aria-describedby", origenDelDesglose.id);
  const rejillaDesglose = hijo(bloqueDesglose, "div", "campos-edicion");
  for (const def of CAMPOS_DESGLOSE) {
    const id = `desglose-${fila.id}-${def.campo}`;
    const grupo = hijo(rejillaDesglose, "div", "campo");
    grupo.dataset.campo = def.campo;
    hijo(grupo, "label", "campo-etiqueta", def.etiqueta).htmlFor = id;
    const input = document.createElement("input");
    input.type = "text";
    input.id = id;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.inputMode = def.campo === "vencimientoCae" ? "numeric" : "decimal";
    input.className = "entrada entrada-mono";
    grupo.appendChild(input);
    if (def.campo === "vencimientoCae") {
      // El formato se dice antes de equivocarse, no solo en el mensaje de error (WCAG 3.3.2).
      const ayuda = hijo(grupo, "p", "campo-ayuda", "Formato DD/MM/AAAA");
      ayuda.id = `ayuda-${id}`;
      input.setAttribute("aria-describedby", ayuda.id);
    }
    const marcaEditado = hijo(grupo, "span", "campo-editado", "Editado");
    marcaEditado.hidden = true;
    const error = hijo(grupo, "p", "error-campo");
    error.id = `error-${id}`;
    error.hidden = true;
    error.appendChild(icono("alerta"));
    const textoError = hijo(error, "span");
    input.addEventListener("change", () => alEditarDesglose(fila.id, def.campo));
    controlesDesglose.set(def.campo, { entrada: input, marcaEditado, error, textoError });
  }

  const lectura = hijo(celda, "div", "edicion-lectura");
  const archivo = hijo(lectura, "p", "edicion-archivo", "Archivo: ");
  hijo(archivo, "span", "mono", fila.origen);
  if (fila.detalle !== "") hijo(lectura, "p", "edicion-caso", `Caso de ejemplo: ${fila.detalle}`);
  const bloqueAvisos = hijo(lectura, "div", "edicion-avisos");
  hijo(bloqueAvisos, "p", "edicion-avisos-titulo", "Avisos de la lectura");
  const listaAvisos = hijo(bloqueAvisos, "ul", "motivos");

  const acciones = hijo(celda, "div", "edicion-acciones");
  const listo = hijo(acciones, "button", "boton boton-chico", "Listo");
  listo.type = "button";
  listo.addEventListener("click", () => cerrarEdicion(fila.id));
  const quitar = hijo(acciones, "button", "boton boton-chico boton-secundario", "Quitar fila");
  quitar.type = "button";
  conConfirmacion(quitar, {
    necesita: () => true,
    textoConfirmar: "Confirmar: quitar la fila",
    aviso: "Vuelva a presionar el botón para quitar la fila.",
    accion: () => quitarDePlanilla(fila.id),
  });

  tr.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cerrarEdicion(fila.id);
    }
  });
  return { tr, celda, titulo, controles, controlesDesglose, origenDesglose: origenDelDesglose, listaAvisos, bloqueAvisos, bloqueControl, tituloControl, listaControl };
}

/** Cantidad de columnas que se ven ahora (la maquetación oculta algunas según el ancho de la planilla). */
function columnasVisibles(): number {
  let n = 0;
  for (const th of tabla.querySelectorAll<HTMLElement>("thead th")) if (window.getComputedStyle(th).display !== "none") n++;
  return Math.max(1, n);
}

function ajustarPaneles(): void {
  const n = columnasVisibles();
  for (const celdas of celdasPorFila.values()) if (celdas.panel) celdas.panel.celda.colSpan = n;
}

function abrirEdicion(id: number): void {
  const celdas = celdasPorFila.get(id);
  const fila = filasConDesglose().find((f) => f.id === id);
  if (!celdas || !fila || celdas.panel) return;
  enEdicion.add(id);
  celdas.panel = construirPanel(fila);
  celdas.tr.after(celdas.panel.tr);
  actualizarEstados();
  celdas.panel.controles.get("importe")?.entrada.focus();
  // El foco va al primer campo: si la fila tiene observaciones, se dicen en voz alta (el detalle está justo antes de los campos).
  const numero = filas.findIndex((f) => f.id === id) + 1;
  const dicho = anuncioFilaAbierta(numero, observacionesDeFila(fila));
  if (dicho !== "") anunciar(dicho);
}

/** Cierra el panel y devuelve el foco al botón "Editar" de esa fila. */
function cerrarEdicion(id: number): void {
  // La edición está dentro del cajón: «Listo» lo cierra (y con él, la edición).
  if (edicionEnCajon === id) {
    elemento<HTMLDialogElement>("cajon").close();
    return;
  }
  const celdas = celdasPorFila.get(id);
  enEdicion.delete(id);
  if (!celdas) return;
  celdas.panel?.tr.remove();
  celdas.panel = null;
  actualizarEstados();
  celdas.botonEditar.focus();
}

/**
 * Aplica lo que se escribió en un campo. Si no es válido (A3), el texto **queda en el campo** con `aria-invalid` y su
 * mensaje hasta que se corrija o se cierre el panel con Esc: borrarlo obligaría a tipear todo de nuevo. La planilla
 * conserva el valor anterior mientras tanto.
 */
function alEditar(id: number, campo: Campo): void {
  const panel = celdasPorFila.get(id)?.panel;
  const control = panel?.controles.get(campo);
  if (!panel || !control) return;
  const resultado = editarFila(filas, id, campo, control.entrada.value);
  if (resultado instanceof Error) {
    // El mensaje queda hasta el siguiente cambio válido: uno que desaparece solo no lo alcanza a leer todo el mundo (WCAG 2.2.1).
    control.entrada.setAttribute("aria-invalid", "true");
    control.entrada.setAttribute("aria-describedby", control.error.id);
    control.textoError.textContent = resultado.message;
    control.error.hidden = false;
    avisar(`${resultado.message} La planilla conserva el valor anterior hasta que lo corrija.`, "error");
    return;
  }
  const antes = conciliacion?.porFila.get(id)?.tipo;
  filas = resultado;
  control.entrada.removeAttribute("aria-invalid");
  control.entrada.removeAttribute("aria-describedby");
  control.error.hidden = true;
  control.textoError.textContent = "";
  const nueva = filas.find((f) => f.id === id);
  if (nueva) control.entrada.value = textoDeCampo(nueva.datos, campo);
  // El aviso general solo se limpia si ya no queda otro campo de este panel con error.
  if (!Array.from(panel.controles.values()).some((c) => c.entrada.hasAttribute("aria-invalid"))) avisar("");
  actualizarEstados();
  // Una factura sin QR que se completa a mano y por fin se puede cruzar (el campo que faltaba era el último): se anuncia; si además cierra con el sistema, el cajón se cierra solo.
  const despues = conciliacion?.porFila.get(id)?.tipo;
  if (edicionEnCajon === id && nueva !== undefined && !nueva.conQr && despues !== undefined && despues !== "no-conciliable") {
    if (despues === "ya-cargada" && antes !== "ya-cargada") facturaCompletadaDesdeElCajon(id, true);
    else if (antes === "no-conciliable") facturaCompletadaDesdeElCajon(id, false);
  }
}

/**
 * Aplica lo que se escribió en un campo del desglose. Igual que `alEditar`: si no es válido, el texto queda en el campo con su mensaje y
 * la planilla conserva el valor anterior. El desglose escrito parte del que la fila ya tiene (el del registro, si no escribió el suyo).
 */
function alEditarDesglose(id: number, campo: CampoDesglose): void {
  const panel = celdasPorFila.get(id)?.panel;
  const control = panel?.controlesDesglose.get(campo);
  if (!panel || !control) return;
  const vigente = filasConDesglose().find((f) => f.id === id)?.desglose;
  const resultado = editarDesglose(filas, id, campo, control.entrada.value, vigente);
  // Con error, su id va primero; sin error, queda solo la ayuda fija del campo (si la tiene).
  const describir = (hayError: boolean): void => {
    const d = describedbyConError(control.entrada.getAttribute("aria-describedby"), control.error.id, hayError);
    if (d === null) control.entrada.removeAttribute("aria-describedby");
    else control.entrada.setAttribute("aria-describedby", d);
  };
  if (resultado instanceof Error) {
    control.entrada.setAttribute("aria-invalid", "true");
    describir(true);
    control.textoError.textContent = resultado.message;
    control.error.hidden = false;
    avisar(`${resultado.message} La planilla conserva el valor anterior hasta que lo corrija.`, "error");
    return;
  }
  filas = resultado;
  control.entrada.removeAttribute("aria-invalid");
  describir(false);
  control.error.hidden = true;
  control.textoError.textContent = "";
  if (!Array.from(panel.controlesDesglose.values()).some((c) => c.entrada.hasAttribute("aria-invalid"))) avisar("");
  // Lo que quedó escrito se vuelve a mostrar con su formato ("1000" pasa a "1.000,00").
  control.entrada.value = textoDeDesglose(filasConDesglose().find((f) => f.id === id)?.desglose, campo);
  actualizarEstados();
}

/** Las filas con el desglose que se ve ahora: el escrito a mano o, si no hay, el del registro. Lo usa todo lo que controla o exporta. */
function filasConDesglose(): Fila[] {
  return conDesgloseDelRegistro(filas, registro?.registros ?? []);
}

/** Quita la fila y lleva el foco al "Editar" de la siguiente fila visible o, si no hay, al título de la planilla. */
function quitarDePlanilla(id: number): void {
  if (edicionEnCajon === id) elemento<HTMLDialogElement>("cajon").close();
  const posicion = filas.findIndex((f) => f.id === id);
  filas = quitarFila(filas, id);
  enEdicion.delete(id);
  renderTodo();
  avisar("Fila quitada.");
  const siguiente = filas.slice(posicion).find((f) => celdasPorFila.get(f.id)?.tr.hidden === false);
  const boton = siguiente ? celdasPorFila.get(siguiente.id)?.botonEditar : undefined;
  if (boton) boton.focus();
  else irA(tituloPlanilla());
}

// ------------------------------------------------------------------ Refresco

/** Sincroniza las filas del DOM con la lista: reutiliza las que ya existen (así no se pierde lo que se está tipeando). */
function renderTodo(): void {
  const vigentes = new Set(filas.map((f) => f.id));
  for (const [id, celdas] of celdasPorFila) {
    if (vigentes.has(id)) continue;
    celdas.tr.remove();
    celdas.panel?.tr.remove();
    celdasPorFila.delete(id);
    enEdicion.delete(id);
  }
  for (const fila of filas) if (!celdasPorFila.has(fila.id)) celdasPorFila.set(fila.id, construirFila(fila));
  acomodarFilasEnDom(filas);
  actualizarEstados();
}

/** Pone las filas (y sus paneles de edición) en el DOM en el orden dado. Solo mueve lo que no está en su lugar. */
function acomodarFilasEnDom(ordenadas: readonly Fila[]): void {
  const deseados: HTMLElement[] = [];
  for (const fila of ordenadas) {
    const celdas = celdasPorFila.get(fila.id);
    if (!celdas) continue;
    deseados.push(celdas.tr);
    // La edición del cajón no es una fila de la tabla: su formulario vive dentro del diálogo.
    if (celdas.panel && edicionEnCajon !== fila.id) deseados.push(celdas.panel.tr);
  }
  // QA A1: mover una fila que contiene el campo enfocado lo desenfocaría; `acomodarNodos` le devuelve el foco (sin desplazar).
  acomodarNodos<Element, HTMLElement>(cuerpo, deseados, {
    actual: () => (document.activeElement instanceof HTMLElement ? document.activeElement : null),
    enfocar: (e) => e.focus({ preventScroll: true }),
    sigueEnLaPagina: (e) => e.isConnected,
    // QA M2 (etapa 3): `nearest` no mueve nada si el campo ya se ve; si la fila saltó de lugar, lo trae sin tocar el foco.
    traerALaVista: (e) => e.scrollIntoView({ block: "nearest" }),
  });
}

function actualizarEstados(): void {
  const hoy = new Date();
  // El control del comprobante trabaja sobre las filas con su desglose (el del registro o el escrito a mano); la planilla guarda solo lo escrito.
  const conDesglose = filasConDesglose();
  conciliacion = registro === null ? null : conciliar(conDesglose, registro.registros, hoy);
  const filtro: FiltroFilas = conciliacion === null ? "todas" : filtroActual();
  const coincideLaBusqueda = new Set(buscarEnLaPlanilla(filas, busqueda).map((f) => f.id));
  let filasQueCumplen = 0;
  const repetidas = duplicadas(filas);
  const indicePorId = new Map(filas.map((f, i) => [f.id, i + 1] as const));
  tabla.classList.toggle("sin-conciliar", conciliacion === null);
  const cargadasDosVeces = registro === null || conciliacion === null ? new Set<number>() : filasCargadasDosVeces(filas, conciliacion, registro.clavesRepetidas);
  const referencia = resolverReferencia({ manual: fechaReferenciaManual, soloEjemplo: filas.length > 0 && filas.every(esFilaDeEjemplo), hoy });

  // Control del comprobante: observaciones de cada fila y cuántas filas las tienen. Sin ninguna, "Ver solo estos" se apaga solo.
  const observacionesPorFila = new Map(conDesglose.map((f) => [f.id, observacionesDeFila(f, hoy)] as const));
  const control = resumenControl(
    conDesglose.map((f) => ({ controlada: f.conQr, duplicada: repetidas.has(f.id), conDesglose: hayDesglose(f.desglose), observaciones: observacionesPorFila.get(f.id) ?? [] })),
  );
  if (control.conObservaciones === 0) quitarFiltroDeControl(`Ya no hay comprobantes con observaciones: se muestran todos (${filas.length}).`);

  conDesglose.forEach((fila, i) => {
    const celdas = celdasPorFila.get(fila.id);
    if (!celdas) return;
    const numero = i + 1;
    const observaciones = observacionesPorFila.get(fila.id) ?? [];
    const { estado, motivos } = estadoFila(fila, hoy);
    const original = repetidas.get(fila.id);
    const resultado = conciliacion?.porFila.get(fila.id);
    // Con observaciones del control, la línea de la fila dice primero lo más grave (los errores) y con las mismas palabras que el detalle.
    const avisos = avisosConControl(fila, motivos, observaciones);
    const dias = diasDeFila(fila, resultado, referencia.fecha);
    const detalle = detalleFilaPartes(resultado, fila, avisos, dias, referencia.origen);
    const antigua = etiquetaAntigua(dias, umbralAntiguedad);
    const d = fila.datos;
    const editando = enEdicion.has(fila.id);

    // Atributos que la maquetación usa para pintar la franja de la fila (una sola señal de color por fila).
    const tr = celdas.tr;
    if (resultado) tr.dataset.concilia = resultado.tipo;
    else delete tr.dataset.concilia;
    tr.dataset.lectura = estado;
    if (antigua) tr.dataset.antigua = "true";
    else delete tr.dataset.antigua;
    if (original !== undefined) tr.dataset.duplicada = String(indicePorId.get(original) ?? "");
    else delete tr.dataset.duplicada;
    // "Ya cargada" pero el sistema la tiene dos veces: se pinta como la duplicada (tono "revisar"), no en verde.
    const dosVeces = cargadasDosVeces.has(fila.id);
    if (dosVeces) tr.dataset.dosVeces = "true";
    else delete tr.dataset.dosVeces;
    tr.classList.toggle("fila-editando", editando);

    celdas.numero.textContent = String(numero);

    // Etiquetas de lectura: "Revisar" / "Sin QR", "Duplicada de la fila N" y "Editada a mano". Con registro, el sello de
    // duplicada es el de conciliación (C1: estado propio, no "Ya cargada"), así que no se repite en la columna Lectura.
    const numeroDelOriginal = original === undefined ? undefined : (indicePorId.get(original) ?? "?");
    const etiquetasLectura: HTMLElement[] = [];
    // Con QR y observaciones, la etiqueta dice la gravedad ("1 error", "2 avisos"); sin observaciones, "Leída" queda como texto suave.
    const lectura = observaciones.length > 0 ? etiquetaControl(observaciones) : etiquetaLectura(estado);
    if (lectura) etiquetasLectura.push(crearEtiqueta(lectura, observaciones.length > 0 ? "etiqueta-control" : ""));
    if (numeroDelOriginal !== undefined && resultado === undefined) etiquetasLectura.push(crearEtiqueta(etiquetaDuplicada(numeroDelOriginal)));
    if (fila.editados.length > 0) etiquetasLectura.push(crearEtiqueta(ETIQUETA_EDITADA, "etiqueta-editada"));

    // Conciliación: etiqueta, una línea de detalle y, para la disposición compacta, las etiquetas de lectura repetidas.
    celdas.concilia.replaceChildren();
    if (resultado) celdas.concilia.appendChild(crearEtiqueta(etiquetaConciliacion(resultado, numeroDelOriginal, dosVeces)));
    if (antigua) celdas.concilia.appendChild(crearEtiqueta(antigua, "etiqueta-antigua"));
    pintarDetalle(celdas.concilia, detalle);
    if (etiquetasLectura.length > 0) {
      const compacta = hijo(celdas.concilia, "div", "lectura-compacta");
      for (const e of etiquetasLectura) compacta.appendChild(e.cloneNode(true));
    }

    // Lectura: "Leída" en texto suave o las etiquetas; sin registro, aquí va también el detalle.
    celdas.lectura.replaceChildren();
    if (estado === "leida") hijo(celdas.lectura, "span", "lectura-ok", "Leída");
    for (const e of etiquetasLectura) celdas.lectura.appendChild(e);
    if (resultado === undefined) pintarDetalle(celdas.lectura, detalle);

    celdas.linea1.textContent = tituloComprobante(fila);
    celdas.linea2.textContent = formatearNumeroCmp(d.ptoVta, d.nroCmp);
    // Línea de datos de la disposición compacta: el CUIT en su propio `span` para que no se corte.
    const cuitFormateado = formatearCuit(d.cuit);
    const fechaFormateada = formatearFecha(d.fecha);
    celdas.meta.replaceChildren();
    if (cuitFormateado !== "") hijo(celdas.meta, "span", "codigo", cuitFormateado);
    if (cuitFormateado !== "" && fechaFormateada !== "") celdas.meta.append(" · ");
    if (fechaFormateada !== "") celdas.meta.append(fechaFormateada);
    ponerCelda(celdas.emisor, cuitFormateado);
    ponerCelda(celdas.fecha, fechaFormateada);
    ponerCelda(celdas.importe, d.importe === null ? "" : formatearMonto(d.moneda, d.importe));

    const mostrar = filaVisible({ filtro, resultado, duplicada: original !== undefined, soloConObservaciones, observaciones }) && coincideLaBusqueda.has(fila.id);
    if (mostrar) filasQueCumplen++;
    // Una fila que se está editando no desaparece aunque el cambio la saque del filtro: se perdería el foco y el panel.
    celdas.tr.hidden = !mostrar && !editando;

    celdas.botonEditar.textContent = editando ? "Editando" : "Editar";
    // A4: el nombre dice de qué comprobante es ("Editar la fila 3: Factura A 0003-00001245"), no solo el número.
    celdas.botonEditar.setAttribute("aria-label", nombreBotonEditar(editando, numero, fila));
    celdas.botonEditar.setAttribute("aria-expanded", String(editando));
    if (celdas.panel) {
      celdas.botonEditar.setAttribute("aria-controls", celdas.panel.tr.id);
      actualizarPanel(celdas.panel, fila, numero, avisos, observaciones, origenDesglose(filas.find((f) => f.id === fila.id) ?? fila, registro?.registros ?? []), celdas.tr.hidden);
    } else {
      celdas.botonEditar.removeAttribute("aria-controls");
    }
  });
  // Orden de la planilla: por número (el de siempre) o por antigüedad de lo que falta cargar. El N.º de cada fila no cambia.
  acomodarFilasEnDom(filasEnElOrdenElegido(referencia.fecha));
  ajustarPaneles();
  pintarControlesDeAntiguedad(referencia);

  const hay = filas.length > 0;
  const r = resumen(conDesglose, hoy);
  const hayRegistro = registro !== null && conciliacion !== null;

  document.body.toggleAttribute("data-hay-datos", hay);
  document.body.toggleAttribute("data-conciliado", hayRegistro);

  // Sin filas: estado vacío en lugar del resultado y la ventana de la planilla no existe. Plegar una ventana oculta solo su
  // barra de herramientas y su interior, nunca elementos que se muestran u ocultan aquí: no se pisan entre sí.
  visiblesEnPlanilla = filasQueCumplen;
  vacioResultado.hidden = hay;
  if (textoVacioViejo) textoVacioViejo.hidden = hay;
  resumenResultado.hidden = !hay;
  planillaSeccion.hidden = !hay;
  envoltorio.hidden = !hay;
  botonVaciar.hidden = !hay;
  notaEjemplo.hidden = !filas.some(esFilaDeEjemplo);

  const totales = totalesPorMoneda(filas);
  listaTotales.replaceChildren();
  for (const t of totalesVista(totales)) {
    const li = hijo(listaTotales, "li");
    hijo(li, "strong", undefined, t.nombre);
    li.append(" ");
    hijo(li, "span", "monto", t.monto);
    li.append(" ");
    hijo(li, "span", "nota", `· ${t.cantidad}`);
  }
  bloqueTotales.hidden = totales.length === 0;

  lecturaResumen.textContent = textoLectura(r);
  metaPlanillaEl.textContent = metaPlanilla(filasQueCumplen, filas.length);
  pintarResultado(filasQueCumplen, filtro);
  pintarFiltros();
  pintarControl(control, hay);
  pintarZonas();
  moduloDePagos?.pagos.actualizar();
  actualizarVistas(referencia);
}

/** Resumen del control sobre la tabla: una línea que dice cuántos tienen observaciones y, si hay, el botón para verlos solos. */
function pintarControl(r: ResumenControl, hay: boolean): void {
  const titular = textoResumenControl(r);
  resumenDelControl.hidden = !hay || titular === "";
  if (resumenDelControl.hidden) return;
  const hayObservaciones = r.conObservaciones > 0;
  const { tono, icono: nombreIcono } = presentacionResumenControl(r);
  resumenDelControl.dataset.tono = tono;
  iconoDelControl.replaceChildren(icono(nombreIcono));
  titularDelControl.textContent = titular;
  detalleDelControl.textContent = textoDetalleResumenControl(r);
  botonFiltrarControl.hidden = !hayObservaciones;
  botonFiltrarControl.setAttribute("aria-pressed", String(soloConObservaciones));
}

/** Una observación en el detalle de la fila: la gravedad escrita ("Error", "Aviso") con su ícono, y la frase que dice qué mirar. */
function pintarObservacion(lista: HTMLElement, o: ObservacionVista): void {
  const li = hijo(lista, "li");
  li.dataset.severidad = o.severidad;
  const tipo = hijo(li, "span", "control-tipo");
  tipo.append(icono(o.severidad === "error" ? "error" : "alerta"), nombreSeveridad(o.severidad));
  hijo(tipo, "span", "solo-lectores", ":");
  hijo(li, "span", "control-mensaje", o.mensaje);
}

function actualizarPanel(
  panel: Panel,
  fila: Fila,
  numero: number,
  avisos: readonly string[],
  observaciones: readonly ObservacionVista[],
  origen: ReturnType<typeof origenDesglose>,
  oculto: boolean,
): void {
  panel.tr.hidden = oculto;
  panel.titulo.textContent = `Editar la fila ${numero}`;
  panel.origenDesglose.textContent = textoOrigenDesglose(origen);
  for (const [campo, control] of panel.controlesDesglose) {
    // Lo que se está escribiendo (o está mal) no se pisa: solo se refrescan los campos quietos, por si llegó un registro mientras tanto.
    const texto = textoDeDesglose(fila.desglose, campo);
    if (document.activeElement !== control.entrada && !control.entrada.hasAttribute("aria-invalid")) control.entrada.value = texto;
    const escrito = origen.tipo === "manual" && texto !== "";
    control.entrada.classList.toggle("editada", escrito);
    control.marcaEditado.hidden = !escrito;
  }
  for (const [campo, control] of panel.controles) {
    const editado = fila.editados.includes(campo);
    control.entrada.classList.toggle("editada", editado);
    control.marcaEditado.hidden = !editado;
  }
  // Con observaciones del control, ellas dicen todo lo que había que mirar (con su gravedad): "Avisos de la lectura" solo conserva la nota propia de la fila.
  panel.listaControl.replaceChildren();
  for (const o of observaciones) pintarObservacion(panel.listaControl, o);
  panel.bloqueControl.hidden = observaciones.length === 0;
  panel.tituloControl.textContent = observaciones.length === 0 ? "" : tituloObservaciones(observaciones);
  const restantes = observaciones.length > 0 ? [fila.nota].filter((a) => a !== "") : avisos;
  panel.listaAvisos.replaceChildren();
  for (const aviso of restantes) hijo(panel.listaAvisos as HTMLElement, "li", undefined, aviso);
  panel.bloqueAvisos.hidden = restantes.length === 0;
}

// ------------------------------------------------------------------ Antigüedad (controles opcionales)

// Los controles no son parte de la maquetación actual: si existen en la página, se conectan (los ids son los de esos controles en la página);
// si no, la antigüedad se calcula igual con los valores por defecto. Se usa delegación de eventos para que
// funcionen aunque se agreguen después de cargar el script.

/** Muestra (o quita) el mensaje de un valor inválido junto al campo: `aria-invalid` y el mensaje asociado con `aria-describedby`. */
function ponerErrorDeCampo(campo: HTMLInputElement, mensaje: string): void {
  const id = `error-${campo.id}`;
  let aviso = document.getElementById(id);
  if (!aviso) {
    aviso = document.createElement("p");
    aviso.id = id;
    aviso.className = "error-campo";
    aviso.hidden = true;
    aviso.append(icono("alerta"), document.createElement("span"));
    campo.insertAdjacentElement("afterend", aviso);
  }
  const hayError = mensaje !== "";
  // Accesibilidad m1: con error, su id va primero en `aria-describedby` (el lector dice antes lo que está mal que la nota del campo).
  const descripcion = describedbyConError(campo.getAttribute("aria-describedby"), id, hayError);
  if (descripcion === null) campo.removeAttribute("aria-describedby");
  else campo.setAttribute("aria-describedby", descripcion);
  if (hayError) campo.setAttribute("aria-invalid", "true");
  else campo.removeAttribute("aria-invalid");
  // El texto también se vacía al corregir: un mensaje viejo no debe quedar escondido en el DOM.
  const texto = aviso.querySelector("span");
  if (texto) texto.textContent = mensaje;
  aviso.hidden = !hayError;
}

function mensajeUmbral(): string {
  if (invalidoUmbral === null) return "";
  const r = validarUmbral(invalidoUmbral, umbralAntiguedad);
  return r.ok ? "" : r.mensaje;
}

function mensajeFecha(referencia: Referencia): string {
  if (invalidoFecha === null) return "";
  const r = validarFechaReferencia(invalidoFecha, referencia.fecha);
  return r.ok ? "" : r.mensaje;
}

function pintarControlesDeAntiguedad(referencia: Referencia): void {
  referenciaVigente = referencia;
  const texto = document.getElementById("referencia-antiguedad");
  if (texto) texto.textContent = textoReferencia(referencia);
  // Con un valor inválido el campo conserva lo que se escribió (y su mensaje): borrarlo obligaría a tipear todo de nuevo.
  const fecha = document.getElementById("fecha-referencia");
  if (fecha instanceof HTMLInputElement) {
    if (invalidoFecha === null && document.activeElement !== fecha) fecha.value = referencia.fecha;
    ponerErrorDeCampo(fecha, mensajeFecha(referencia));
  }
  const umbral = document.getElementById("umbral-antiguedad");
  if (umbral instanceof HTMLInputElement) {
    if (invalidoUmbral === null && document.activeElement !== umbral) umbral.value = String(umbralAntiguedad);
    ponerErrorDeCampo(umbral, mensajeUmbral());
  }
  const orden = document.getElementById("orden-planilla");
  if (orden instanceof HTMLSelectElement) orden.value = ordenPlanilla;
  // Con el bloque plegado, el rótulo dice lo que está activo (el CSS lo muestra solo plegado).
  const activo = document.getElementById("antiguedad-activo");
  // Accesibilidad m3: si quedó un campo con error, plegar el bloque no lo esconde sin avisar.
  if (activo) activo.textContent = resumenAntiguedad(umbralAntiguedad, ordenPlanilla === "antiguedad" ? "antiguedad" : "numero", invalidoUmbral !== null || invalidoFecha !== null);
}

/** Cuántos comprobantes por cargar llegan al umbral con la referencia vigente (para el anuncio). */
function marcadasPorAntiguedad(): number {
  return conciliacion === null ? 0 : contarAntiguas(filas, conciliacion.porFila, referenciaVigente.fecha, umbralAntiguedad);
}

document.addEventListener("change", (e) => {
  const destino = e.target;
  if (destino instanceof HTMLInputElement && destino.id === "fecha-referencia") {
    const r = validarFechaReferencia(destino.value, referenciaVigente.fecha);
    if (r.ok) {
      invalidoFecha = null;
      fechaReferenciaManual = r.manual; // vacía: se vuelve a la fecha por defecto, y la nota de la referencia dice cuál es
    } else {
      invalidoFecha = destino.value;
    }
    actualizarEstados();
    anunciar(r.ok ? anuncioReferencia(referenciaVigente, umbralAntiguedad, marcadasPorAntiguedad()) : r.mensaje);
  } else if (destino instanceof HTMLInputElement && destino.id === "umbral-antiguedad") {
    const r = validarUmbral(destino.value, umbralAntiguedad);
    if (r.ok) {
      invalidoUmbral = null;
      umbralAntiguedad = r.valor;
    } else {
      invalidoUmbral = destino.value;
    }
    if (r.ok) cambiarLaRuta({ umbral: umbralAntiguedad });
    actualizarEstados();
    anunciar(r.ok ? anuncioUmbral(umbralAntiguedad, marcadasPorAntiguedad()) : r.mensaje);
  } else if (destino instanceof HTMLSelectElement && destino.id === "orden-planilla") {
    ordenPlanilla = destino.value === "antiguedad" || destino.value === "fecha" || destino.value === "importe" ? destino.value : "numero";
    cambiarLaRuta({ orden: ordenPlanilla === "fecha" || ordenPlanilla === "importe" ? ordenPlanilla : undefined });
    actualizarEstados();
    anunciar(ordenPlanilla === "fecha" ? "Orden: por fecha, de la más nueva a la más antigua" : ordenPlanilla === "importe" ? "Orden: por importe, de mayor a menor" : anuncioOrden(ordenPlanilla)); // las filas cambian de lugar sin mover el foco: se dice en voz alta (accesibilidad M2)
  }
});

// ------------------------------------------------------------------ Filtros, resultado y zonas

function pintarFiltros(): void {
  const hayRegistro = registro !== null && conciliacion !== null;
  grupoFiltros.hidden = !hayRegistro;
  const cuentas = conteosFiltros(filas, conciliacion);
  for (const filtro of ["todas", ...FILTROS_CON_CONTEO] as const) {
    const conteo = document.getElementById(`conteo-${filtro}`);
    if (!conteo) continue;
    conteo.textContent = String(cuentas[filtro]);
    if (cuentas[filtro] === 0) conteo.dataset.cero = "true";
    else delete conteo.dataset.cero;
  }
}

/** La parte de conciliación de la línea menor ("Ya cargadas: 2 · No se pueden conciliar: 1"); sin registro queda vacía. */
function textoMenor(texto: string): void {
  menorConcilia.textContent = texto;
  menorConcilia.hidden = texto === "";
}

/** Lista de "Requieren atención": se crea una vez dentro de `#concilia-atencion` (el título y la tarjeta son de la maquetación). */
function listaDeAtencion(): HTMLUListElement {
  return atencionConcilia.querySelector<HTMLUListElement>("ul") ?? hijo(atencionConcilia, "ul", "lista-atencion");
}

function pintarResultado(filasQueCumplen: number, filtro: FiltroFilas): void {
  const hay = filas.length > 0;
  const activa = registro !== null && conciliacion !== null;
  listaNoRecibidas.replaceChildren();
  listaDosVeces.replaceChildren();
  bloqueNoRecibidas.hidden = true;
  bloqueDosVeces.hidden = true;
  botonQuitarRegistro.hidden = !activa;
  pasoSiguiente.hidden = !hay || activa;
  tarjetaAtencion.hidden = !activa;

  const r = registro !== null && conciliacion !== null ? resumenConciliacion(filas, conciliacion, registro.clavesRepetidas) : null;
  metaResultadoEl.textContent = metaResultado(filas.length, r);
  pintarProtagonista(r);
  textoMenor(r === null ? "" : lineaMenor(r));

  if (registro === null || conciliacion === null || r === null) {
    avisosConcilia.textContent = "";
    avisosConcilia.hidden = true;
    return;
  }

  const items = presentarAtencion(itemsAtencion(r));
  const lista = listaDeAtencion();
  lista.replaceChildren();
  if (items.length === 0) {
    const li = hijo(lista, "li", "atencion-nada");
    li.append(icono("check"), document.createTextNode("Nada requiere atención."));
  }
  for (const item of items) {
    const li = hijo(lista, "li", "atencion-item");
    li.dataset.tono = item.tono;
    li.appendChild(icono(item.icono));
    hijo(li, "strong", "atencion-cifra", String(item.cifra));
    hijo(li, "span", "atencion-texto", item.texto);
    const accion = item.accion;
    if (accion.tipo === "detalle") {
      const enlace = hijo(li, "a", "boton-enlace atencion-accion");
      enlace.href = `#${accion.destino}`;
      textoDeAccion(enlace, accion.texto);
      enlace.setAttribute("aria-label", `Ver detalle: ${item.cifra} ${item.texto}`);
      enlace.addEventListener("click", (e) => {
        e.preventDefault();
        irA(document.getElementById(accion.destino)?.querySelector<HTMLElement>("h3") ?? null);
      });
    } else {
      const boton = hijo(li, "button", "boton-enlace atencion-accion");
      boton.type = "button";
      textoDeAccion(boton, accion.texto);
      boton.setAttribute("aria-label", `Ver en la planilla: ${item.cifra} ${item.texto}`);
      boton.addEventListener("click", () => (accion.tipo === "filtro" ? verFiltro(accion.filtro) : verPrimeraDuplicada()));
    }
  }

  if (registro.clavesRepetidas.length > 0) {
    bloqueDosVeces.hidden = false;
    const lista = limitarLista(registro.clavesRepetidas);
    for (const c of lista.visibles) {
      agregarPartes(hijo(listaDosVeces, "li"), partesClaveRepetida(c, monedaDeRegistro(filas, c.registro)));
    }
    if (lista.resto > 0) hijo(listaDosVeces, "li", "lista-resto", lista.textoResto);
  }
  if (conciliacion.soloEnRegistro.length > 0) {
    bloqueNoRecibidas.hidden = false;
    const lista = limitarLista(conciliacion.soloEnRegistro);
    for (const solo of lista.visibles) agregarPartes(hijo(listaNoRecibidas, "li"), partesRegistro(solo, monedaDeRegistro(filas, solo)));
    if (lista.resto > 0) hijo(listaNoRecibidas, "li", "lista-resto", lista.textoResto);
  }

  const avisos: string[] = [];
  const columnasRepetidas = describirEncabezadosDuplicados(registro.encabezadosDuplicados);
  if (columnasRepetidas !== "") avisos.push(columnasRepetidas);
  const invalidas = describirLineasInvalidas(registro.lineasInvalidas);
  const excesivos = describirImportesExcesivos(registro.lineasImporteExcesivo);
  // Si todas las líneas ilegibles lo son por el importe, el mensaje de la causa alcanza.
  const todasPorImporte = registro.lineasImporteExcesivo.length === registro.lineasInvalidas.length;
  if (invalidas !== "" && !todasPorImporte) avisos.push(`En el registro, ${invalidas.charAt(0).toLowerCase()}${invalidas.slice(1)}`);
  if (excesivos !== "") avisos.push(`En el registro, ${excesivos.charAt(0).toLowerCase()}${excesivos.slice(1)}`);
  const desgloseIlegible = textoDesgloseIlegible(registro.lineasDesgloseIlegible);
  if (desgloseIlegible !== "") avisos.push(desgloseIlegible);
  if (filtro !== "todas" && filasQueCumplen === 0) avisos.push("Ninguna fila cumple con el filtro elegido.");
  avisosConcilia.textContent = avisos.join(" ");
  avisosConcilia.hidden = avisos.length === 0;
}

/** Aplica un filtro desde "Ver" o "Ver los N en la planilla" y lleva el foco al título de la planilla. */
function verFiltro(filtro: FiltroFilas): void {
  marcarFiltro(filtro);
  marco?.ir(filtro === "todas" ? { vista: "planilla" } : { vista: "planilla", ver: filtro }, { sinAnimar: true });
  actualizarEstados();
  anunciar(textoMostrando(visiblesEnPlanilla, filas.length));
  irA(tituloPlanilla());
}

/** "Ver" de las duplicadas: con todas las filas a la vista, lleva el foco al botón de la primera fila duplicada. */
function verPrimeraDuplicada(): void {
  marcarFiltro("todas");
  marco?.ir({ vista: "planilla" }, { sinAnimar: true });
  actualizarEstados();
  const repetidas = duplicadas(filas);
  const primera = filas.find((f) => repetidas.has(f.id));
  const celdas = primera ? celdasPorFila.get(primera.id) : undefined;
  if (!celdas) return;
  desplegarSiHaceFalta(celdas.tr);
  celdas.botonEditar.focus({ preventScroll: true });
  desplazarA(celdas.tr, "center");
}

function pintarMontos(montos: readonly string[], prefijoParaLectores: string): void {
  if (montos.length === 0) return;
  const contenedor = hijo(principalConcilia, "p", "montos");
  hijo(contenedor, "span", "solo-lectores", prefijoParaLectores);
  montos.forEach((monto, i) => {
    if (i > 0) {
      hijo(contenedor, "span", undefined, " · ").setAttribute("aria-hidden", "true");
      hijo(contenedor, "span", "solo-lectores", " y ");
    }
    hijo(contenedor, "span", "monto", monto);
  });
}

/**
 * El resultado protagonista. Se lee como una frase, en este orden de DOM: "Falta cargar 2 facturas por $ 6.120,00 y US$ 1.250,00"
 * (el "·" visual va aria-hidden y el "y" y el "por" solo los oyen los lectores de pantalla).
 */
function pintarProtagonista(r: ReturnType<typeof resumenConciliacion> | null): void {
  const totales = totalesPorMoneda(filas);
  const p = protagonista(filas.length, totales, r);
  principalConcilia.dataset.tono = p.tono;
  principalConcilia.dataset.variante = p.variante;
  if (zonaFacturas.procesando) principalConcilia.setAttribute("aria-busy", "true");
  else principalConcilia.removeAttribute("aria-busy");
  principalConcilia.replaceChildren();

  hijo(principalConcilia, "p", "rotulo-resultado", p.rotulo);
  const linea = hijo(principalConcilia, "p", "cifra-linea");
  if (p.variante === "cero") linea.appendChild(icono("check", "icono icono-grande"));
  hijo(linea, "strong", "cifra", p.cifra);
  if (p.unidad !== "") {
    linea.append(" ");
    hijo(linea, "span", "cifra-unidad", p.unidad);
  }
  pintarMontos(p.montos, p.variante === "faltan" ? "por " : "por un total de ");
  if (p.ademas) {
    // Las notas de crédito que faltan van aparte de las facturas, en un renglón de texto: "Y 1 nota de crédito por $ 300,00".
    const otra = hijo(principalConcilia, "p", "mensaje-resultado cifra-ademas");
    otra.append("Y ");
    hijo(otra, "strong", undefined, `${p.ademas.cifra} ${p.ademas.unidad}`);
    if (p.ademas.montos.length > 0) {
      // Cada monto en su span.monto: nunca se parte entre el símbolo y la cifra ("$ / 900,00") y el texto que se lee es el mismo.
      otra.append(" por ");
      p.ademas.montos.forEach((monto, i) => {
        if (i > 0) otra.append(" y ");
        hijo(otra, "span", "monto", monto);
      });
    }
  }
  if (p.mensaje !== "") hijo(principalConcilia, "p", "mensaje-resultado", p.mensaje);
  if (p.accion) {
    const filtro = p.accion.filtro;
    const boton = hijo(principalConcilia, "button", "boton", p.accion.texto);
    boton.type = "button";
    boton.addEventListener("click", () => verFiltro(filtro));
  }
}

/** `destino` es el título de la zona (`#estado-zona`); la ayuda y la acción son sus hermanas dentro de la misma etiqueta. */
function pintarZona(destino: HTMLElement, contenedor: HTMLElement, estado: EstadoZona, textos: TextosZona): void {
  contenedor.dataset.estado = estado;
  destino.textContent = textos.titulo;
  const ayuda = contenedor.querySelector<HTMLElement>(".zona-ayuda");
  if (ayuda) {
    ayuda.replaceChildren();
    if (estado === "error") ayuda.appendChild(icono("alerta"));
    ayuda.append(textos.ayuda);
    ayuda.hidden = textos.ayuda === "";
  }
  const accion = contenedor.querySelector<HTMLElement>(".zona-accion");
  if (accion && textos.accion !== "") accion.textContent = textos.accion;
}

function pintarZonas(): void {
  const estadoFacturas = estadoDeZona({ ...zonaFacturas, hayDatos: filas.length > 0 });
  pintarZona(
    textoEstadoZona,
    zona,
    estadoFacturas,
    textosZonaComprobantes(estadoFacturas, { ...zonaFacturas, tactil: esTactil(), cantidad: filas.length }),
  );
  barraProgreso.hidden = estadoFacturas !== "procesando";
  if (estadoFacturas === "procesando") {
    barraProgreso.max = Math.max(1, zonaFacturas.total);
    barraProgreso.value = Math.max(0, zonaFacturas.actual - 1);
  }
  // La ventana está ocupada mientras se procesan archivos; su barra de título lo dice ("Procesando 3 de 12").
  if (zonaFacturas.procesando) ventanaComprobantes.setAttribute("aria-busy", "true");
  else ventanaComprobantes.removeAttribute("aria-busy");
  metaComprobantesEl.textContent = metaComprobantes({ ...zonaFacturas, cantidad: filas.length });
  metaRegistroEl.textContent = metaRegistro(registro === null ? null : lineasLeidas(registro), registro === null ? null : registro.registros.length);

  const estadoRegistro = estadoDeZona({ arrastrando: zonaCsv.arrastrando, procesando: false, error: zonaCsv.error, hayDatos: registro !== null });
  pintarZona(
    textoEstadoZonaRegistro,
    zonaRegistro,
    estadoRegistro,
    textosZonaRegistro(estadoRegistro, { tactil: esTactil(), cantidad: registro?.registros.length ?? 0, origen: origenRegistro, error: zonaCsv.error }),
  );
}

// ------------------------------------------------------------------ Registro (CSV)

function errorDeRegistro(texto: string): void {
  // Con un registro ya activo, un archivo con error no lo reemplaza: el aviso lo dice (QA medio 4).
  const mensaje = textoErrorRegistro(texto, registro !== null);
  zonaCsv.error = mensaje;
  avisarRegistro(mensaje, "error");
  pintarZonas();
}

/** "En el registro, 2 líneas tienen un neto, IVA… que no se pudieron leer: 4, 9. Se ignoraron esos datos." Vacío si no hay ninguna. */
function textoDesgloseIlegible(lineas: readonly number[]): string {
  const t = describirDesgloseIlegible(lineas);
  return t === "" ? "" : `En el registro, ${t}`;
}

function aplicarRegistro(texto: string, origen: string, extra = "", resumenEnVozAlta = true): void {
  const r = leerRegistro(texto);
  if (r instanceof Error) {
    errorDeRegistro(r.message);
    return;
  }
  zonaCsv.error = "";
  registro = r;
  origenRegistro = origen;
  marcarFiltro("todas");
  actualizarEstados();
  avisarRegistro(
    [
      textoRegistroCargado(origen, r),
      extra,
      describirEncabezadosDuplicados(r.encabezadosDuplicados),
      describirLineasInvalidas(r.lineasInvalidas),
      textoDesgloseIlegible(r.lineasDesgloseIlegible),
    ]
      .filter((x) => x !== "")
      .join(" "),
    "ok",
  );
  // A1: al terminar de conciliar se anuncia el resumen (lo que falta y lo que requiere atención). El registro corregido de ejemplo lo calla: el paso de la llamada dice su propio anuncio y,
  // con la factura sin QR todavía sin completar, este resumen contaría una línea «no recibida» más de las que quedan al final (la de esa factura).
  if (!resumenEnVozAlta) anunciar("");
  else if (conciliacion !== null) anunciar(anuncioConciliacion(resumenConciliacion(filas, conciliacion, r.clavesRepetidas)));
}

async function procesarRegistro(archivo: File | undefined): Promise<void> {
  if (!archivo) return;
  if (archivo.size === 0) {
    errorDeRegistro("El archivo está vacío.");
    return;
  }
  if (archivo.size > LIMITE_BYTES) {
    errorDeRegistro("El archivo supera el máximo de 2 MB.");
    return;
  }
  try {
    // UTF-8, UTF-16 con BOM (el "Texto Unicode" de Excel) o Windows-1252; si no se puede, el error dice por qué.
    const texto = decodificarTexto(new Uint8Array(await archivo.arrayBuffer()));
    if (texto instanceof Error) errorDeRegistro(texto.message);
    else aplicarRegistro(texto, archivo.name);
  } catch {
    errorDeRegistro("No se pudo leer el archivo.");
  }
}

entradaRegistro.addEventListener("change", () => {
  const archivo = entradaRegistro.files?.[0];
  entradaRegistro.value = "";
  void procesarRegistro(archivo);
});
zonaRegistro.addEventListener("dragover", (e) => {
  e.preventDefault();
  if (!zonaCsv.arrastrando) {
    zonaCsv.arrastrando = true;
    pintarZonas();
  }
});
zonaRegistro.addEventListener("dragleave", (e) => {
  if (e.relatedTarget instanceof Node && zonaRegistro.contains(e.relatedTarget)) return;
  zonaCsv.arrastrando = false;
  pintarZonas();
});
zonaRegistro.addEventListener("drop", (e) => {
  e.preventDefault();
  zonaCsv.arrastrando = false;
  pintarZonas();
  void procesarRegistro(e.dataTransfer?.files?.[0]);
});

function cargarRegistroDeEjemplo(): void {
  // El registro de ejemplo está armado para las facturas de ejemplo: si la planilla está vacía, se cargan también.
  let extra = "";
  if (filas.length === 0) {
    const cantidad = cargarFacturasDeEjemplo();
    extra = `También se cargaron ${cantidad} facturas de ejemplo en la planilla.`;
    renderTodo();
  }
  aplicarRegistro(registroEjemploCompleto(), "ejemplo", extra);
}
botonRegistroEjemplo.addEventListener("click", cargarRegistroDeEjemplo);
botonRegistroEjemplo2.addEventListener("click", cargarRegistroDeEjemplo);

botonQuitarRegistro.addEventListener("click", () => {
  registro = null;
  origenRegistro = "";
  zonaCsv.error = "";
  marcarFiltro("todas");
  actualizarEstados();
  anunciar("");
  avisarRegistro("Registro quitado. La planilla vuelve a mostrarse sin conciliar.");
});

for (const radio of grupoFiltros.querySelectorAll<HTMLInputElement>('input[name="filtro"]')) {
  radio.addEventListener("change", () => {
    cambiarLaRuta({ ver: verDeLaVista("planilla", radio.value) });
    actualizarEstados();
    anunciar(textoMostrando(visiblesEnPlanilla, filas.length)); // A1
  });
}

botonFiltrarControl.addEventListener("click", () => {
  soloConObservaciones = !soloConObservaciones;
  actualizarEstados();
  anunciar(soloConObservaciones ? textoMostrando(visiblesEnPlanilla, filas.length) : `Mostrando todos los comprobantes: ${filas.length}`);
});

// ------------------------------------------------------------------ Carga

function agregarComprobante(origen: string, comprobante: Comprobante | null, nota = "", detalle = ""): void {
  // Con «Ver solo estos» activo, la fila nueva quedaría oculta y la persona no vería qué se agregó.
  quitarFiltroDeControl("Se quitó «Ver solo estos» para mostrar los comprobantes agregados.");
  filas = agregarFila(filas, crearFila(siguienteId(filas), origen, comprobante, nota, detalle));
}

/** Lee una tanda de archivos de a uno. Se corta sola si la planilla se vació (`generacion` cambió) mientras se leía. */
async function procesarArchivos(archivos: File[], suGeneracion: number): Promise<void> {
  if (generacion !== suGeneracion) return; // se vació la planilla mientras esperaba en la cola: no llega a empezar
  zonaFacturas.error = "";
  zonaFacturas.procesando = true;
  zonaFacturas.total = archivos.length;
  let resultado = { procesados: 0, agregadas: 0, cancelado: false, sinLeer: 0 };
  try {
    resultado = await procesarLote(archivos, {
      cancelado: () => generacion !== suGeneracion,
      alIniciar: (archivo, numero, total) => {
        zonaFacturas.actual = numero;
        zonaFacturas.archivo = archivo.name;
        avisar(`Procesando ${numero} de ${total}: ${archivo.name}`);
        pintarZonas();
      },
      leer: textosQrDeArchivo,
      agregar: (archivo, lectura) => {
        const antes = filas.length;
        agregarLectura(archivo, lectura);
        renderTodo();
        return filas.length - antes;
      },
      // cede el hilo para que el navegador pinte entre archivos
      ceder: () => new Promise((continuar) => setTimeout(continuar, 0)),
    });
  } finally {
    // Si la planilla se vació, `vaciarPlanilla` ya apagó el estado de "procesando": no se lo pisa a una tanda posterior.
    if (generacion === suGeneracion) zonaFacturas.procesando = false;
    renderTodo();
  }
  avisar(textoFinalLote(resultado), resultado.cancelado || resultado.sinLeer > 0 ? "aviso" : "ok");
}

/** Convierte lo que se leyó de un archivo en una o más filas (o en una fila "sin QR" con el motivo). */
function agregarLectura(archivo: File, lectura: Lectura<string[]>): void {
  if (!lectura.ok) {
    const motivo = lectura.error instanceof ErrorLectura ? lectura.error.message : "No se pudo procesar el archivo.";
    agregarComprobante(archivo.name, null, motivo);
    return;
  }
  const leidos: Comprobante[] = [];
  let primerError: ErrorQr | null = null;
  for (const texto of lectura.valor) {
    const r = leerUrlQr(texto);
    if (r instanceof ErrorQr) primerError ??= r;
    else leidos.push(r);
  }
  if (leidos.length > 0) {
    leidos.forEach((c, i) => agregarComprobante(leidos.length > 1 ? `${archivo.name} (QR ${i + 1})` : archivo.name, c));
  } else if (primerError) {
    agregarComprobante(archivo.name, null, `Se encontró un QR, pero no es de ARCA o está incompleto: ${primerError.message}`);
  } else {
    agregarComprobante(archivo.name, null, "No se encontró ningún QR en el archivo. Si es una foto o un escaneo, pruebe con más resolución (150 ppp o más) o con el PDF original del comprobante.");
  }
}

function encolarArchivos(lista: FileList | File[] | null | undefined): void {
  const archivos = lista ? Array.from(lista) : [];
  if (archivos.length === 0) return;
  const suGeneracion = generacion; // la tanda nace con el número actual: si se vacía antes de empezar, ni arranca
  cola = cola.then(() => procesarArchivos(archivos, suGeneracion)).catch(() => {
    zonaFacturas.error = "Ocurrió un error inesperado al procesar los archivos.";
    avisar(zonaFacturas.error, "error");
    pintarZonas();
  });
}

/**
 * Vacía la planilla y corta todo lo que se esté leyendo o esté en la cola: lo que ya estaba en vuelo se descarta. Lo usan
 * "Vaciar" y "Ver un ejemplo completo" (que reemplaza la planilla).
 *
 * Qué se reinicia (QA B9 de la etapa 3): lo que es de la planilla (filas, ediciones abiertas, lectura en curso, error de la zona y el
 * filtro, que vuelve a "Todas": con "Mal cargadas" activo, las facturas nuevas se verían a medias). Qué se conserva: el registro
 * cargado y los ajustes de antigüedad (umbral, orden, fecha de referencia), que son de la persona y no de las facturas.
 */
function vaciarPlanilla(): void {
  generacion++;
  cancelarLecturas();
  zonaFacturas.procesando = false;
  zonaFacturas.actual = 0;
  zonaFacturas.total = 0;
  zonaFacturas.error = "";
  filas = [];
  enEdicion.clear();
  marcarFiltro("todas");
  soloConObservaciones = false;
}

entradaArchivos.addEventListener("change", () => {
  encolarArchivos(entradaArchivos.files);
  entradaArchivos.value = "";
});

zona.addEventListener("dragover", (e) => {
  e.preventDefault();
  if (!zonaFacturas.arrastrando) {
    zonaFacturas.arrastrando = true;
    pintarZonas();
  }
});
zona.addEventListener("dragleave", (e) => {
  if (e.relatedTarget instanceof Node && zona.contains(e.relatedTarget)) return;
  zonaFacturas.arrastrando = false;
  pintarZonas();
});
zona.addEventListener("drop", (e) => {
  e.preventDefault();
  zonaFacturas.arrastrando = false;
  pintarZonas();
  encolarArchivos(e.dataTransfer?.files);
});
// Soltar un archivo fuera de la zona no debe hacer que el navegador lo abra y se pierda la planilla.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

formularioUrl.addEventListener("submit", (e) => {
  e.preventDefault();
  const lineas = areaUrl.value.split(/\r?\n/);
  const pendientes: string[] = [];
  const problemas: string[] = [];
  let agregadas = 0;
  lineas.forEach((linea, i) => {
    if (linea.trim() === "") return;
    const r = leerUrlQr(linea);
    if (r instanceof ErrorQr) {
      problemas.push(`Línea ${i + 1}: ${r.message}`);
      pendientes.push(linea);
    } else {
      agregarComprobante("Dirección pegada", r);
      agregadas++;
    }
  });
  areaUrl.value = pendientes.join("\n");
  if (agregadas > 0) renderTodo();
  if (agregadas === 0 && problemas.length === 0) avisar("Pegue al menos una dirección.", "aviso");
  else avisar([`${agregadas} ${agregadas === 1 ? "fila agregada" : "filas agregadas"}.`, ...problemas].join(" "), problemas.length > 0 ? "aviso" : "ok");
});

/** Agrega las facturas de ejemplo a la planilla (sin redibujar). Devuelve cuántas filas agregó. */
function cargarFacturasDeEjemplo(): number {
  const ejemplos = generarEjemplosCompletos(new Date());
  for (const ejemplo of ejemplos) {
    if (ejemplo.url === null) {
      agregarComprobante(ejemplo.origen, null, "Imagen de ejemplo sin QR legible: se puede completar a mano.", ejemplo.caso);
      continue;
    }
    const r = leerUrlQr(ejemplo.url);
    if (r instanceof ErrorQr) agregarComprobante(ejemplo.origen, null, r.message, ejemplo.caso);
    else agregarComprobante(ejemplo.origen, r, "", ejemplo.caso);
  }
  return ejemplos.length;
}

botonEjemplos.addEventListener("click", () => {
  zonaFacturas.error = "";
  const cantidad = cargarFacturasDeEjemplo();
  renderTodo();
  avisar(`Se cargaron ${cantidad} filas de ejemplo.`, "ok");
});

// Un solo arranque: facturas + registro de ejemplo, y se muestra el resultado de la conciliación.
function reemplazarPorElEjemploCompleto(): void {
  vaciarPlanilla();
  registro = null;
  origenRegistro = "";
  copiado = false;
  registroCorregidoCruzado = false;
  zonaFacturas.error = "";
  zonaCsv.error = "";
  const cantidad = cargarFacturasDeEjemplo();
  renderTodo();
  avisar("");
  aplicarRegistro(registroEjemploCompleto(), "ejemplo", `También se cargaron ${cantidad} facturas de ejemplo.`);
}

function cargarEjemploCompleto(): void {
  reemplazarPorElEjemploCompleto();
  marco?.ir({ vista: "cruce" }, { sinAnimar: true });
}


/**
 * «Ver un ejemplo de pagos»: el extracto de ejemplo está armado para las facturas de ejemplo. Si la planilla está vacía o tiene facturas
 * propias se la reemplaza por el ejemplo completo (la confirmación previa la pide el botón); si ya es el ejemplo, se la deja como está.
 */
async function cargarPagosDeEjemplo(): Promise<void> {
  if (filas.length === 0 || filas.some((f) => !esFilaDeEjemplo(f))) reemplazarPorElEjemploCompleto();
  const { pagos } = await cargarPagos();
  if (!pagos.cargarTexto(extractoEjemplo(), "ejemplo")) return;
  marco?.ir({ vista: "pagos" }, { sinAnimar: true });
  // El botón que se apretó queda oculto: sin esto el foco cae en <body> y quien navega por teclado pierde su lugar (2.4.3). Va al título de la lámina, que ya anuncia el resultado.
  marco?.titulo("pagos")?.focus({ preventScroll: true });
}

// Cargar el ejemplo reemplaza la planilla: si hay datos propios, se pide confirmar antes de perderlos.
for (const boton of [botonEjemploCompleto, botonEjemploCompleto2, elemento<HTMLButtonElement>("ejemplo-completo-3")]) {
  conConfirmacion(boton, {
    necesita: () => filas.some((f) => !esFilaDeEjemplo(f)),
    textoConfirmar: "Confirmar: reemplazar la planilla por el ejemplo",
    aviso: "La planilla actual se reemplazará por el ejemplo. Vuelva a presionar el botón para confirmar.",
    accion: cargarEjemploCompleto,
  });
}

for (const id of ["pagos-ejemplo", "pagos-ejemplo-2", "pagos-ejemplo-3", "pagos-ejemplo-4"]) {
  conConfirmacion(elemento<HTMLButtonElement>(id), {
    necesita: () => filas.some((f) => !esFilaDeEjemplo(f)),
    textoConfirmar: "Confirmar: reemplazar la planilla por el ejemplo",
    aviso: "La planilla actual se reemplazará por el ejemplo. Vuelva a presionar el botón para confirmar.",
    accion: () => void cargarPagosDeEjemplo(),
    destino: elemento<HTMLElement>("mensajes-pagos"),
  });
}

// ------------------------------------------------------------------ Exportar y vaciar

botonExportar.addEventListener("click", () => {
  const ahora = new Date();
  const dosVeces = registro === null || conciliacion === null ? undefined : filasCargadasDosVeces(filas, conciliacion, registro.clavesRepetidas);
  const csv = aCsv(filasConDesglose(), ahora, conciliacion?.porFila, dosVeces);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  const dia = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
  enlace.href = url;
  enlace.download = `cuentas-a-pagar-${dia}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  avisar(
    conciliacion === null
      ? "CSV exportado. Se abre en Excel con separador punto y coma."
      : "CSV exportado, con la columna de conciliación. Se abre en Excel con separador punto y coma.",
    "ok",
  );
});

conConfirmacion(botonVaciar, {
  necesita: () => true,
  textoConfirmar: "Confirmar: vaciar todo",
  aviso: "Vuelva a presionar el botón para vaciar la planilla.",
  accion: () => {
    vaciarPlanilla();
    renderTodo();
    avisar(textoPlanillaVaciada(registro !== null));
  },
});

if (typeof ResizeObserver !== "undefined") new ResizeObserver(ajustarPaneles).observe(envoltorio);

// ------------------------------------------------------------------ «Pie de rey»: lo que se ve en cada lámina (la especificación de la interfaz, 14)
// Los datos y las decisiones son de los módulos puros (`regla.ts`, `llamada.ts`, `mesa.ts`, `cajon.ts`, `regla-saldo.ts`, `enrutador.ts`); acá se juntan con el estado de la página.

/** El registro corregido de ejemplo (paso 3 de la llamada) ya se cruzó: con él la escena no lo vuelve a cargar. */
let registroCorregidoCruzado = false;
/** El cajón se abrió con un clic (agrega historial): cerrarlo vuelve atrás; si se entró por dirección, solo se saca `?fila=` de la dirección. */
let cajonConHistorial = false;
/** El paso «Completar a mano» abre el cajón con «Editar los datos» abierto. */
let abrirEditarProximo = false;

function filasEnElOrdenElegido(referencia: string): readonly Fila[] {
  if (ordenPlanilla === "antiguedad" && conciliacion !== null) return ordenarPorAntiguedad(filas, conciliacion.porFila, referencia);
  if (ordenPlanilla === "fecha") return [...filas].sort((a, b) => b.datos.fecha.localeCompare(a.datos.fecha) || a.id - b.id);
  if (ordenPlanilla === "importe") {
    return [...filas].sort((a, b) => {
      const x = a.datos.importe;
      const y = b.datos.importe;
      if (x === y) return a.id - b.id;
      if (x === null) return 1;
      if (y === null) return -1;
      return y - x || a.id - b.id;
    });
  }
  return filas;
}

/** `true` mientras la página misma cambia la dirección (un paso de la llamada, un filtro): esos cambios no son «la persona escribió otra escena». */
let enCambioPropio = false;

/** Cambia la dirección (reemplazando la entrada del historial, salvo que se diga otra cosa): filtros, orden, búsqueda y umbral no agregan historial. */
function cambiarLaRuta(cambios: Partial<Ruta>, opciones: { reemplazar?: boolean; sinAnimar?: boolean } = { reemplazar: true }): void {
  if (marco === null) return;
  enCambioPropio = true;
  try {
    marco.ir(aplicarCambios(rutaActual, cambios), opciones);
  } finally {
    enCambioPropio = false;
  }
}

function reglaActual(): ReglaDeConciliacion {
  return construirRegla({
    filas: filasConDesglose(),
    conciliacion,
    lineasDelRegistro: registro === null ? null : lineasLeidas(registro),
    clavesRepetidas: registro?.clavesRepetidas ?? [],
    hoy: new Date(),
  });
}

async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- Pasos de la llamada y escenas

/** Quita de la planilla las filas repetidas (las copias; el original se queda). Devuelve cuántas quitó. */
function quitarCopiasDeLaPlanilla(): number {
  const repetidas = duplicadas(filas);
  if (repetidas.size === 0) return 0;
  filas = filas.filter((f) => !repetidas.has(f.id));
  return repetidas.size;
}

/** Cruza el registro corregido de ejemplo (es ficticio; con datos propios la llamada no ofrece este paso). */
function cruzarElRegistroCorregido(): void {
  aplicarRegistro(registroCorregidoEjemplo(), "ejemplo corregido", "", false);
  registroCorregidoCruzado = true;
}

/** Completa a mano la factura sin QR del ejemplo con sus datos de ejemplo. `true` si cambió algo. */
function completarLaFacturaSinQr(): boolean {
  const fila = filas.find((f) => !f.conQr && f.editados.length === 0);
  if (fila === undefined) return false;
  for (const [campo, texto] of CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO) {
    const r = editarFila(filas, fila.id, campo, texto);
    if (!(r instanceof Error)) filas = r;
  }
  return true;
}

/** La escena abierta por dirección: aplica de una vez los pasos que ya se dieron, sin animación. Solo del ejemplo (con datos propios el enrutador la descarta). */
function aplicarLaEscena(escena: Escena, volverAlEjemploSiSobran: boolean): void {
  if (filas.length === 0 || !filas.every(esFilaDeEjemplo)) return;
  // La dirección manda sobre el estado: si la escena pedida es anterior a lo que ya se hizo (de «conciliado» a «corregido»), se vuelve al ejemplo y se aplican solo sus pasos.
  const hechos: IdDePaso[] = [
    ...(copiado ? (["copiar"] as const) : []),
    ...(duplicadas(filas).size === 0 ? (["quitar-copias"] as const) : []),
    ...(registroCorregidoCruzado ? (["registro"] as const) : []),
    ...(filas.some((f) => !f.conQr && f.editados.length > 0) ? (["completar"] as const) : []),
  ];
  if (volverAlEjemploSiSobran && pasosDeMas(hechos, escena).length > 0) reemplazarPorElEjemploCompleto();
  const pasos = pasosDeLaEscena(escena);
  let cambio = false;
  if (pasos.includes("copiar")) copiado = true;
  if (pasos.includes("quitar-copias") && quitarCopiasDeLaPlanilla() > 0) cambio = true;
  if (pasos.includes("registro") && !registroCorregidoCruzado) {
    cruzarElRegistroCorregido();
    cambio = true;
  }
  if (pasos.includes("completar") && completarLaFacturaSinQr()) cambio = true;
  if (cambio) renderTodo();
}

function numeroDeFila(id: number): number {
  return filas.findIndex((f) => f.id === id) + 1;
}

/** Lo que pasa al apretar el botón de la llamada. Cada paso dice qué pasó y qué sigue en el aviso efímero y deja su escena en la dirección. */
async function alPasoDeLaLlamada(paso: PasoDeLaLlamada): Promise<void> {
  const titulo = vistaDeRegla.titulo();
  const decir = (texto: string): void => marco?.avisoEfimero(texto);
  const enlaceDelPortapapeles = elemento<HTMLElement>("llamada-enlace");
  switch (paso.accion) {
    case "copiar": {
      const faltan = filasConDesglose().filter((f) => conciliacion?.porFila.get(f.id)?.tipo === "falta");
      if (!(await copiarAlPortapapeles(datosParaCopiar(faltan)))) {
        // El portapapeles negado no falla en silencio: dice qué pasó y qué hacer, y el paso no se da por hecho.
        decir(AVISO_PORTAPAPELES_NEGADO);
        enlaceDelPortapapeles.hidden = false;
        return;
      }
      enlaceDelPortapapeles.hidden = true;
      copiado = true;
      cambiarLaRuta({ escena: "copiado" });
      decir(anuncioDeDatosCopiados(faltan.length, faltan[0] === undefined ? "" : referenciaDeLaFactura(faltan[0])));
      return;
    }
    case "quitar": {
      const quitadas = quitarCopiasDeLaPlanilla();
      renderTodo();
      cambiarLaRuta({ escena: "sin-copias" });
      decir(anuncioDeCopiasQuitadas(quitadas, reglaActual().noCierran));
      titulo.focus({ preventScroll: true });
      return;
    }
    case "cruzar-ejemplo": {
      cruzarElRegistroCorregido();
      cambiarLaRuta({ escena: "corregido" });
      const r = reglaActual();
      decir(anuncioDelRegistroCorregido(r.total, r.noCierran));
      titulo.focus({ preventScroll: true });
      return;
    }
    case "cargar-registro":
      marco?.ir({ vista: "carga" }, { sinAnimar: true });
      entradaRegistro.focus();
      return;
    case "abrir-cajon": {
      const numero = paso.fila === undefined ? 0 : numeroDeFila(paso.fila);
      if (numero === 0) return;
      abrirEditarProximo = true;
      marco?.ir({ vista: "cruce", fila: numero });
      return;
    }
  }
}

// ---------------------------------------------------------------- Las vistas

const vistaDeRegla = crearVistaDeRegla({
  alPaso: (paso) => void alPasoDeLaLlamada(paso),
  cargarRegistro: () => {
    marco?.ir({ vista: "carga" }, { sinAnimar: true });
    entradaRegistro.focus();
  },
  registroDeEjemplo: cargarRegistroDeEjemplo,
  destinoDeAvisos: elemento<HTMLElement>("aviso-efimero"),
});
const vistaDeMesa = crearVistaDeMesa();
const vistaDeCarga = crearVistaDeCarga({
  elegir: (numero) => cambiarLaRuta({ fila: numero }),
  verElCruce: () => marco?.ir({ vista: "cruce" }),
});
const vistaDelCajon = crearVistaDeCajon({
  filas: filasConDesglose,
  conciliacion: () => conciliacion,
  registros: () => registro?.registros ?? [],
  clavesRepetidas: () => registro?.clavesRepetidas ?? [],
  hoy: () => new Date(),
  montarEdicion(id, destino) {
    const celdas = celdasPorFila.get(id);
    const fila = filasConDesglose().find((f) => f.id === id);
    if (!celdas || !fila) return;
    // La misma edición de la Planilla: si estaba abierta ahí, se cierra (nunca hay dos formularios para la misma fila).
    celdas.panel?.tr.remove();
    celdas.panel = construirPanel(fila);
    edicionEnCajon = id;
    enEdicion.add(id);
    destino.append(...Array.from(celdas.panel.celda.childNodes));
    actualizarEstados();
  },
  desmontarEdicion(id) {
    const celdas = celdasPorFila.get(id);
    if (edicionEnCajon === id) edicionEnCajon = null;
    enEdicion.delete(id);
    celdas?.panel?.tr.remove();
    if (celdas) celdas.panel = null;
    actualizarEstados();
  },
  copiarDatos: (fila) => copiarAlPortapapeles(datosParaCopiar([fila])),
  alCerrar: () => {
    if (rutaActual.fila === undefined && rutaActual.linea === undefined) return;
    if (cajonConHistorial) {
      cajonConHistorial = false;
      history.back();
      return;
    }
    cambiarLaRuta({ fila: undefined, linea: undefined });
  },
  anunciar: (texto) => marco?.avisoEfimero(texto),
});

/** La regla mini de la Planilla (14.6.9): sin mordaza plena, cada tramo lleva a Cruce con su filtro. */
function pintarReglaMini(regla: ReglaDeConciliacion): void {
  const mini = elemento<HTMLElement>("regla-mini");
  const cruzada = regla.estado === "medida" || regla.estado === "conciliado";
  mini.hidden = !cruzada;
  if (!cruzada) return;
  const caja = elemento<HTMLElement>("regla-mini-caja");
  const items: Array<{ clave: Material | "cierran"; medida: number; nombre: string }> = [
    ...(regla.cierran > 0 ? [{ clave: "cierran" as const, medida: regla.medidaCierran, nombre: "" }] : []),
    ...regla.tramos.map((t) => ({ clave: t.material, medida: t.medida, nombre: t.nombre })),
  ];
  sincronizar(
    caja,
    items,
    (x) => x.clave,
    (x) => document.createElement(x.clave === "cierran" ? "span" : "a"),
    (e, x) => {
      e.className = "tramo";
      e.dataset["material"] = x.clave;
      e.style.setProperty("--medida", String(Math.round(x.medida * 10000) / 10000));
      if (x.clave === "cierran") e.setAttribute("aria-hidden", "true");
      else {
        e.setAttribute("href", construirHash({ vista: "cruce", ver: x.clave }));
        e.setAttribute("aria-label", x.nombre);
      }
    },
  );
  elemento<HTMLElement>("regla-mini-texto").textContent = `${regla.cierran} de ${regla.total} ${regla.cierran === 1 ? "cierra" : "cierran"} ·`;
}

/** Todo lo que se ve en las láminas nuevas a partir del estado de la página. Lo llama `actualizarEstados` al final. */
function actualizarVistas(referencia: Referencia): void {
  const regla = reglaActual();
  const conDesglose = filasConDesglose();
  const rutaCruce: Ruta = rutaActual.vista === "cruce" ? rutaActual : { vista: "cruce" };
  const hoy = new Date();
  const llamada = armarLlamada({
    regla,
    filas,
    copiado,
    datosPropios: hayDatosPropios(filas),
    cargadasDosVeces: registro?.clavesRepetidas.length ?? 0,
    sinFacturaRecibida: conciliacion?.soloEnRegistro.length ?? 0,
  });
  vistaDeRegla.pintar({
    regla,
    filas: conDesglose,
    ruta: rutaCruce,
    lineasDelRegistro: registro === null ? null : lineasLeidas(registro),
    llamada,
    hayDatos: regla.estado !== "sin-datos",
  });
  vistaDeMesa.pintar({ filas: conDesglose, conciliacion, registros: registro?.registros ?? [], clavesRepetidas: registro?.clavesRepetidas ?? [], ruta: rutaCruce });
  const lectura = document.getElementById("antiguedad-lectura");
  if (lectura) {
    lectura.textContent = conciliacion === null ? "Antigüedad" : lecturaDeAntiguedad({ filas, porFila: conciliacion.porFila, referencia: referencia.fecha, umbral: umbralAntiguedad }).resumen;
  }
  pintarReglaMini(regla);
  vistaDeCarga.pintar({ filas, elegida: rutaActual.vista === "carga" ? (rutaActual.fila ?? null) : null, registros: registro?.registros ?? null, hoy });

  // Planilla: el vacío y la búsqueda sin resultados.
  const hay = filas.length > 0;
  elemento<HTMLElement>("planilla-vacia").hidden = hay;
  const sinResultados = hay && visiblesEnPlanilla === 0 && busqueda !== "";
  elemento<HTMLElement>("planilla-sin-resultados").hidden = !sinResultados;
  if (sinResultados) {
    elemento<HTMLElement>("planilla-sin-resultados-titulo").textContent = tituloDePlanillaSinResultados(busqueda);
    envoltorio.hidden = true;
  }

  // Marco: contadores del menú y fecha de referencia.
  marco?.contadores(contadoresDelMenu({ filas, regla: regla.estado === "sin-datos" ? null : regla, saldo: moduloDePagos?.vistaSaldo.ultima() ?? null }));
  marco?.fecha(hay ? textoDeLaFechaDeReferencia(referencia.origen, referencia.fecha) : null);
}

// ---------------------------------------------------------------- El marco y las direcciones

/** El filtro de las facturas de Pagos (`?ver=`): marca el radio y le avisa al conciliador (que lo escucha cuando ya está cargado). */
function aplicarElFiltroDePagos(ruta: Ruta, avisarSiempre = false): void {
  if (ruta.vista !== "pagos") return;
  const valor = ruta.ver === "falta" || ruta.ver === "pagadas" ? ruta.ver : "todas";
  const radio = document.querySelector<HTMLInputElement>(`#filtros-facturas-pagos input[value="${valor}"]`);
  if (radio !== null && (!radio.checked || avisarSiempre)) {
    radio.checked = true;
    radio.dispatchEvent(new Event("change"));
  }
}

/** Se aplicó una dirección: lo que dice (filtro, búsqueda, orden, umbral, escena, cajón) pasa al estado de la página y se repinta todo. */
function alAplicarLaRuta(ruta: Ruta, tipo: TipoDeCambio, anterior: Ruta | null): void {
  rutaActual = ruta;
  if (ruta.umbral !== undefined && ruta.umbral !== umbralAntiguedad) {
    umbralAntiguedad = ruta.umbral;
    invalidoUmbral = null;
  }
  // La dirección manda sobre el estado solo cuando la persona cambió la escena a mano (la barra, el historial): los pasos de la llamada la cambian por su cuenta y siguen el orden que ella elija.
  if (ruta.escena !== undefined && ruta.vista === "cruce") aplicarLaEscena(ruta.escena, !enCambioPropio && anterior?.escena !== ruta.escena);

  if (ruta.vista === "planilla") {
    const filtro: FiltroFilas = FILTROS_CON_CONTEO.find((f) => f === ruta.ver) ?? "todas";
    marcarFiltro(filtro);
    const antes = busqueda;
    busqueda = ruta.q ?? "";
    ordenPlanilla = ruta.orden === "fecha" || ruta.orden === "importe" ? ruta.orden : ordenPlanilla === "fecha" || ordenPlanilla === "importe" ? "numero" : ordenPlanilla;
    const campo = elemento<HTMLInputElement>("busqueda-planilla");
    if (document.activeElement !== campo) campo.value = busqueda;
    if (antes !== busqueda && tipo === "consulta") window.setTimeout(() => anunciar(anuncioDeLaBusqueda(visiblesEnPlanilla, filas.length)), 0);
  } else if (ruta.vista === "pagos") {
    aplicarElFiltroDePagos(ruta);
  }
  actualizarEstados();
  // Filtrar la mesa de Cruce (desde la leyenda, los tramos o los filtros) cambia lo que se ve: se anuncia qué filtro y cuántas facturas quedaron (4.1.3).
  if (ruta.vista === "cruce" && anterior?.vista === "cruce" && tipo === "consulta" && (anterior.ver ?? "todas") !== (ruta.ver ?? "todas")) {
    const ver: VerDeCruce = esVerDeCruce(ruta.ver) ? ruta.ver : "todas";
    const conteos = conteosDeLaMesa(filasConDesglose(), conciliacion, registro?.clavesRepetidas ?? []);
    anunciar(anuncioDeLaMesa(ver, conteos[ver], conteos.todas));
  }

  // El cajón: `?fila=N` (Cruce y Planilla) y `?linea=N` (Cruce).
  if (tipo === "cajon" && anterior !== null && (ruta.fila !== undefined || ruta.linea !== undefined)) cajonConHistorial = true;
  if (ruta.fila === undefined && ruta.linea === undefined) cajonConHistorial = false;
  if (ruta.vista !== "carga" && ruta.fila !== undefined) {
    vistaDelCajon.abrirFila(ruta.fila, ruta.vista, ruta, { abrirEditar: abrirEditarProximo });
    abrirEditarProximo = false;
  } else if (ruta.vista === "cruce" && ruta.linea !== undefined) {
    vistaDelCajon.abrirLinea(ruta.linea, ruta.vista, ruta);
  } else {
    vistaDelCajon.cerrar();
  }
}

/** «Reiniciar los datos» confirmado: borra todo, vuelve a pedir la coreografía de entrada y lleva a Carga. */
function reiniciarLosDatos(): void {
  vaciarPlanilla();
  registro = null;
  origenRegistro = "";
  copiado = false;
  registroCorregidoCruzado = false;
  zonaCsv.error = "";
  fechaReferenciaManual = "";
  // El umbral y lo pegado a medias también son de la persona: sin esto la hoja diría «45 días» con una dirección que ya no lo lleva.
  umbralAntiguedad = UMBRAL_ANTIGUEDAD_POR_DEFECTO;
  invalidoUmbral = null;
  invalidoFecha = null;
  areaUrl.value = "";
  busqueda = "";
  ordenPlanilla = "numero";
  if (moduloDePagos?.pagos.hayExtracto() === true) elemento<HTMLButtonElement>("quitar-extracto").click();
  renderTodo();
  avisar("");
  avisarRegistro("");
  entradaDeLasVistas.reiniciar();
  marco?.ir({ vista: "carga" }, { sinAnimar: true });
}

// Los disparadores nuevos de lo que ya existía: la búsqueda, los filtros de la mesa y las acciones repetidas en Cruce.
elemento<HTMLInputElement>("busqueda-planilla").addEventListener("input", (e) => {
  const texto = e.currentTarget instanceof HTMLInputElement ? e.currentTarget.value : "";
  cambiarLaRuta({ q: texto.trim() === "" ? undefined : texto });
});
elemento<HTMLButtonElement>("borrar-busqueda").addEventListener("click", () => {
  cambiarLaRuta({ q: undefined });
  elemento<HTMLInputElement>("busqueda-planilla").focus();
});
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="filtro-cruce"]')) {
  radio.addEventListener("change", () => {
    cambiarLaRuta({ ver: verDeLaVista("cruce", radio.value), fila: undefined, linea: undefined });
    vistaDeMesa.reiniciarPagina();
  });
}
for (const id of ["exportar-cruce", "exportar-mesa"]) elemento<HTMLButtonElement>(id).addEventListener("click", () => botonExportar.click());

// ------------------------------------------------------------------ Arranque

// Tabla en tarjetas: al cambiar `display` algunos navegadores le quitan la semántica, así que los roles van explícitos.
tabla.setAttribute("role", "table");
for (const parte of tabla.querySelectorAll("thead, tbody")) parte.setAttribute("role", "rowgroup");
for (const tr of tabla.querySelectorAll("thead tr")) tr.setAttribute("role", "row");
for (const th of tabla.querySelectorAll("thead th")) th.setAttribute("role", "columnheader");

iniciarGuia();

// «Código fuente»: se oculta mientras el repositorio no sea público (D5).
for (const id of ["enlace-codigo", "enlace-codigo-mas"]) {
  const enlaceCodigo = elemento<HTMLAnchorElement>(id);
  if (REPOSITORIO_PUBLICO) enlaceCodigo.href = URL_REPOSITORIO_PUBLICO;
  enlaceCodigo.hidden = !REPOSITORIO_PUBLICO;
}

renderTodo();

marco = iniciarMarco({
  hayDatos: () => filas.length > 0,
  datosPropios: () => hayDatosPropios(filas),
  existeFila: (n) => Number.isInteger(n) && n >= 1 && n <= filas.length,
  existeLinea: (n) => (registro?.registros.some((r) => r.linea === n) ?? false) || (registro?.clavesRepetidas.some((c) => c.lineas.includes(n)) ?? false),
  cargarEjemplo: reemplazarPorElEjemploCompleto,
  alAplicar: alAplicarLaRuta,
  alMostrarVista: (vista: Vista) => {
    vistaDeRegla.alMostrar(vista === "cruce");
    // «Pagos» se baja la primera vez que se abre; `cargarPagos` lo muestra al terminar si la persona sigue ahí.
    if (vista === "pagos") void cargarPagos();
    moduloDePagos?.vistaSaldo.alMostrar(vista === "pagos");
  },
  reiniciar: reiniciarLosDatos,
});
// Recién ahora el marco existe para el resto de la página: la primera lectura de la dirección (que puede cargar el ejemplo) ya puede pintar contadores y fecha.
// Entrada desde el portafolio (`?ejemplo=1`): se abre con el lote de ejemplo ya cargado. La consulta se quita de la dirección (queda una sola entrada de historial, sin `?`) y, sin hash,
// la entrada por defecto con datos es Cruce. Con un hash explícito se respeta la vista pedida. Los datos no se guardan entre visitas: al llegar la planilla siempre está vacía.
const entroPorEjemplo = pideElEjemplo(location.search);
if (entroPorEjemplo) {
  try {
    history.replaceState(null, "", `${location.pathname}${location.hash}`);
  } catch {
    // Sin permiso para reescribir la dirección: solo queda el `?` en la barra.
  }
  if (filas.length === 0) reemplazarPorElEjemploCompleto();
}
marco.resolver();
if (entroPorEjemplo) marco.avisoEfimero("Se cargó el ejemplo completo.");

/**
 * La factura sin QR quedó completa en el cajón: la regla se mueve y se dice qué pasó. Si además cierra con el sistema, el cajón se cierra solo y el foco va al título de la regla (14.8.1);
 * si no (el registro todavía no la tiene), el cajón queda abierto: lo que sigue es del registro, no de esta factura.
 */
function facturaCompletadaDesdeElCajon(id: number, cierra: boolean): void {
  const r = reglaActual();
  const completada = filas.find((f) => f.id === id);
  marco?.avisoEfimero(anuncioDeFacturaCompletada(completada === undefined ? "" : referenciaDeLaFactura(completada), r.total, r.noCierran));
  if (!cierra) return;
  // El cajón se cierra por su cuenta: la dirección se reescribe sin `?fila=` (sin volver atrás en el historial, que borraría la escena que se acaba de dejar).
  cajonConHistorial = false;
  cambiarLaRuta({ escena: r.noCierran === 0 ? "conciliado" : "completada" });
  const cerrar = (): void => {
    elemento<HTMLDialogElement>("cajon").close();
    vistaDeRegla.titulo().focus({ preventScroll: true });
  };
  if (document.documentElement.dataset["movimiento"] === "quieto" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) cerrar();
  else window.setTimeout(cerrar, 700);
}
