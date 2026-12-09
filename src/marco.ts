// Marco de «Pie de rey» (la especificación de la interfaz, 14.4): el enrutador por dirección cableado a las láminas de `index.html`, el lateral y la barra inferior con sus contadores, la hoja «Más»,
// «Apariencia» y «Reiniciar los datos». La lógica de qué lámina y qué parámetros es pura y está en `enrutador.ts`; acá solo se MUESTRA Y OCULTA lo que ya está en el DOM, se mueve el foco
// y se escribe el título. Todo texto de la dirección se valida antes de llegar acá: nunca se repite lo escrito en la barra (el aviso es siempre un texto fijo).

import { conConfirmacion } from "./confirmar-accion.ts";
import { type ContadoresDelMenu } from "./contadores.ts";
import { elemento, pintarMensaje } from "./dom.ts";
import {
  VISTAS,
  construirHash,
  etiquetaDeLamina,
  leerHash,
  tipoDeCambio,
  tituloDePagina,
  type Ruta,
  type TipoDeCambio,
  type Vista,
} from "./enrutador.ts";
import { cambiarDeLamina } from "./movimiento.ts";
import { preferenciasDelNavegador, type Preferencias, type Tema } from "./preferencias.ts";
import { REINICIO } from "./textos-marco.ts";
import { alNecesitarLamina } from "./ventanas.ts";

/** Lo que el marco necesita saber y hacer de la aplicación. Todo lo de los datos queda en `main.ts`. */
export interface ContextoDelMarco {
  hayDatos(): boolean;
  /** Hay datos y alguno no es del ejemplo (la escena es solo del ejemplo). */
  datosPropios(): boolean;
  /** `?fila=N` vale solo si N es una posición de la planilla. */
  existeFila(numero: number): boolean;
  /** `?linea=N` vale solo si N es una línea del registro cargado. */
  existeLinea(numero: number): boolean;
  /** Carga el ejemplo completo (la escena abierta por dirección sin datos). */
  cargarEjemplo(): void;
  /** Se aplicó una ruta (la primera vez, `anterior` es `null`). Acá se pintan los filtros, el cajón, la búsqueda y la escena. */
  alAplicar(ruta: Ruta, tipo: TipoDeCambio, anterior: Ruta | null): void;
  /** Se está mostrando otra lámina (o la primera). */
  alMostrarVista(vista: Vista, anterior: Vista | null): void;
  /** «Reiniciar los datos» confirmado. */
  reiniciar(): void;
}

export interface Marco {
  /** La ruta que se está viendo. */
  ruta(): Ruta;
  /** Va a una ruta. Por defecto agrega historial si es otra vista o un cajón; `reemplazar` la cambia sin agregar. */
  ir(ruta: Ruta, opciones?: { reemplazar?: boolean; sinAnimar?: boolean }): void;
  /** Vuelve a leer la dirección (después de cambiar los datos: un `?fila=` puede haber dejado de existir). */
  resolver(): void;
  /** Aviso efímero (una región de estado propia): dice qué pasó sin mover el foco. */
  avisoEfimero(texto: string): void;
  /** Aviso global persistente (uno por pantalla): fallo al descargar pdf.js, almacenamiento no disponible… */
  avisoGlobal(texto: string): void;
  contadores(c: ContadoresDelMenu): void;
  /** La fecha de referencia de la barra; `null` si no hay datos. */
  fecha(texto: string | null): void;
  /** El título (`h1`) de la lámina de una vista, para llevarle el foco. */
  titulo(vista: Vista): HTMLElement | null;
}

const VISIBLE_DEL_AVISO_EFIMERO_MS = 9000;

function laminas(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(".lamina[data-vista]"));
}

function esVista(valor: string | undefined): valor is Vista {
  return valor !== undefined && (VISTAS as readonly string[]).includes(valor);
}

/**
 * Reescribe la dirección sin sumar historial. Safari corta `replaceState` a 100 llamadas cada 30 s (una por tecla de la búsqueda) y lanza una excepción: la dirección es un lujo,
 * la búsqueda ya está aplicada, así que se ignora el error en vez de romper el tecleo.
 */
function reescribirLaDireccion(hash: string): void {
  try {
    history.replaceState(null, "", hash);
  } catch {
    // Límite del navegador: la pantalla ya cambió; solo no se refleja en la barra de direcciones.
  }
}

export function iniciarMarco(ctx: ContextoDelMarco): Marco {
  const efimero = elemento<HTMLElement>("aviso-efimero");
  const global = elemento<HTMLElement>("aviso-global");
  const codigo = elemento<HTMLElement>("lamina-codigo");
  const fechaTexto = elemento<HTMLElement>("fecha-texto");
  const hojaMas = elemento<HTMLDialogElement>("hoja-mas");
  const abrirMas = elemento<HTMLButtonElement>("abrir-mas");
  let actual: Ruta | null = null;
  let vistaActual: Vista | null = null;
  let relojDelAviso: number | undefined;
  let relojDeLaEscritura: number | undefined;
  let primeraVez = true;

  // ------------------------------------------------------------ Avisos

  function avisoEfimero(texto: string): void {
    window.clearTimeout(relojDelAviso);
    window.clearTimeout(relojDeLaEscritura);
    // Se vacía antes de escribir para que un texto repetido vuelva a anunciarse.
    efimero.textContent = "";
    if (texto === "") return;
    relojDeLaEscritura = window.setTimeout(() => (efimero.textContent = texto), 60);
    relojDelAviso = window.setTimeout(() => (efimero.textContent = ""), VISIBLE_DEL_AVISO_EFIMERO_MS);
  }

  // ------------------------------------------------------------ Enrutador

  function contexto() {
    return { hayDatos: ctx.hayDatos(), datosPropios: ctx.datosPropios(), existeFila: ctx.existeFila, existeLinea: ctx.existeLinea };
  }

  /** Muestra una lámina. `despues` corre cuando el DOM ya cambió (con una transición de vista eso pasa en el cuadro siguiente): ahí se pintan los datos y se mueve el foco, porque antes la lámina no se ve. */
  function mostrar(vista: Vista, anterior: Vista | null, moverFoco: boolean, animar: boolean, despues: () => void): void {
    const aplicar = (): void => {
      for (const lamina of laminas()) lamina.hidden = lamina.dataset.vista !== vista;
      document.title = tituloDePagina(vista);
      codigo.textContent = etiquetaDeLamina(vista);
      document.body.dataset.vista = vista;
      for (const enlace of document.querySelectorAll<HTMLElement>("[data-vista]")) {
        if (!(enlace instanceof HTMLAnchorElement)) continue;
        const actualEs = enlace.dataset.vista === vista;
        if (actualEs) enlace.setAttribute("aria-current", "page");
        else enlace.removeAttribute("aria-current");
      }
      // «Más» queda marcado como actual solo cuando la vista es Cómo funciona (14.4.4).
      if (vista === "como-funciona") abrirMas.setAttribute("aria-current", "page");
      else abrirMas.removeAttribute("aria-current");
      ctx.alMostrarVista(vista, anterior);
      despues();
      if (moverFoco) {
        tituloDeLaVista(vista)?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    // El cambio entre láminas lo anima `movimiento.ts` (transición de vista o su respaldo); la primera vez y los saltos internos, sin animación.
    if (!animar || anterior === null) aplicar();
    else cambiarDeLamina(aplicar);
  }

  function tituloDeLaVista(vista: Vista): HTMLElement | null {
    return document.querySelector<HTMLElement>(`.lamina[data-vista="${vista}"] h1`);
  }

  /** Lee la dirección actual, la sanea y la aplica. Es lo único que cambia lo que se ve. */
  function resolver(animar = true): void {
    let lectura = leerHash(location.hash, contexto());
    if (lectura.cargarEjemplo) {
      // La escena pedida por dirección sin datos: se carga el ejemplo y se vuelve a leer, ahora con datos (así `?fila=` y demás valen).
      ctx.cargarEjemplo();
      lectura = leerHash(location.hash, contexto());
      avisoEfimero("Se cargó el ejemplo completo para mostrar este paso.");
    }
    if (lectura.reescribir) reescribirLaDireccion(lectura.hash);
    if (lectura.aviso !== null) avisoEfimero(lectura.aviso);
    const anterior = actual;
    const ruta = lectura.ruta;
    const tipo: TipoDeCambio = anterior === null ? "vista" : tipoDeCambio(anterior, ruta);
    actual = ruta;
    const pintar = (): void => ctx.alAplicar(ruta, tipo, anterior);
    if (tipo === "vista" || anterior === null) {
      const vistaAnterior = vistaActual;
      vistaActual = ruta.vista;
      // La primera vez no se roba el foco (la persona recién llega); al cambiar de lámina, sí: al título.
      mostrar(ruta.vista, vistaAnterior, !primeraVez, animar, pintar);
    } else {
      pintar();
    }
    primeraVez = false;
  }

  function ir(ruta: Ruta, opciones: { reemplazar?: boolean; sinAnimar?: boolean } = {}): void {
    const hash = construirHash(ruta);
    const animar = opciones.sinAnimar !== true;
    if (hash === location.hash) return resolver(animar);
    const cambio = actual === null ? "vista" : tipoDeCambio(actual, ruta);
    if (opciones.reemplazar === true || cambio === "consulta" || cambio === "nada") reescribirLaDireccion(hash);
    else history.pushState(null, "", hash);
    resolver(animar);
  }

  window.addEventListener("hashchange", () => resolver());

  // Cualquier navegación interna que necesite una lámina escondida la pide acá, de forma sincrónica (el foco no puede ir a algo que no se ve).
  alNecesitarLamina((vista) => {
    if (esVista(vista)) ir({ vista }, { sinAnimar: true });
  });

  // ------------------------------------------------------------ Contadores y fecha

  function contadores(c: ContadoresDelMenu): void {
    for (const enlace of document.querySelectorAll<HTMLAnchorElement>("a[data-vista]")) {
      const vista = enlace.dataset.vista;
      if (vista !== "carga" && vista !== "cruce" && vista !== "planilla" && vista !== "pagos") continue;
      const dato = c[vista];
      const caja = enlace.querySelector<HTMLElement>(".contador");
      if (caja) {
        caja.hidden = dato.valor === null;
        caja.textContent = dato.valor === null ? "" : String(dato.valor);
      }
      // El nombre accesible lo dice entero («Cruce, 10 no cierran»); sin contador, el texto visible alcanza.
      if (dato.valor === null) enlace.removeAttribute("aria-label");
      else enlace.setAttribute("aria-label", dato.nombre);
    }
  }

  function fecha(texto: string | null): void {
    fechaTexto.hidden = texto === null;
    fechaTexto.textContent = texto ?? "";
  }

  // ------------------------------------------------------------ Hoja «Más»

  abrirMas.addEventListener("click", () => {
    hojaMas.showModal();
    elemento("hoja-mas-titulo").focus({ preventScroll: true });
  });
  elemento("hoja-mas-cerrar").addEventListener("click", () => hojaMas.close());
  // Elegir un destino cierra la hoja; el foco vuelve a «Más» (lo hace el diálogo) salvo que el enrutador lo lleve al título de la lámina nueva.
  hojaMas.addEventListener("click", (e) => {
    const destino = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (destino) hojaMas.close();
  });

  // ------------------------------------------------------------ Apariencia

  const preferencias = preferenciasDelNavegador();
  function pintarPreferencias(p: Preferencias): void {
    for (const radio of document.querySelectorAll<HTMLInputElement>("input[data-tema]")) radio.checked = radio.dataset.tema === p.tema;
    for (const boton of document.querySelectorAll<HTMLButtonElement>("button[data-mov]")) boton.setAttribute("aria-pressed", String(p.sinAnimaciones));
  }
  preferencias.aplicar();
  pintarPreferencias(preferencias.leer());
  preferencias.alCambiar(pintarPreferencias);
  for (const radio of document.querySelectorAll<HTMLInputElement>("input[data-tema]")) {
    radio.addEventListener("change", () => {
      if (radio.checked) preferencias.cambiarTema(radio.dataset.tema as Tema);
    });
  }
  // Trampa conocida (14.4.5): los botones llevan `data-mov`, nunca `data-movimiento` (ese atributo es de <html>).
  for (const boton of document.querySelectorAll<HTMLButtonElement>("button[data-mov]")) {
    boton.addEventListener("click", () => preferencias.cambiarSinAnimaciones(!preferencias.leer().sinAnimaciones));
  }

  // ------------------------------------------------------------ Reiniciar los datos

  for (const id of ["reiniciar-datos", "reiniciar-datos-mas"]) {
    conConfirmacion(elemento<HTMLButtonElement>(id), {
      necesita: () => true,
      textoConfirmar: REINICIO.confirmar,
      aviso: REINICIO.aviso,
      accion: () => {
        if (hojaMas.open) hojaMas.close();
        ctx.reiniciar();
        avisoEfimero(REINICIO.hecho);
      },
      destino: efimero,
    });
  }

  // La primera lectura de la dirección NO se hace acá: quien llama la pide con `resolver()` cuando ya tiene el marco en la mano. Si se hiciera antes de devolverlo, un ejemplo cargado
  // por la dirección (`?escena=`) pintaría los contadores y la fecha sobre un marco que todavía no existe para el resto de la página, y quedarían vacíos.
  return {
    ruta: () => actual ?? { vista: "carga" },
    ir,
    resolver,
    avisoEfimero,
    avisoGlobal(texto: string): void {
      pintarMensaje(global, texto, texto === "" ? "info" : "aviso");
    },
    contadores,
    fecha,
    titulo: tituloDeLaVista,
  };
}

