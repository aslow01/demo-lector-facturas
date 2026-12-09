// El cajón de la factura (`?fila=N`) y el del renglón del sistema (`?linea=N`) (la especificación de la interfaz, 14.8): un diálogo modal con trampa de foco (la da `showModal()`), Escape, retorno del foco
// y una sola sección abierta. Marcado accesible y SIN estilo. Qué dice cada cosa lo decide `cajon.ts` (puro, con pruebas); la edición por fila es la MISMA que la de la Planilla (la arma
// `main.ts` y se monta acá adentro con `montarEdicion`): nunca hay dos formularios para la misma fila. Todo lo que viene de un archivo entra con `textContent`.

import { avisoDeFacturaCargadaDosVeces, avisoDeLineaRepetida, avisoDelCajon, filasDelCotejo, reglaDeTres, resumenDelControl, seccionAbierta, veredictoDeLaFila, type SeccionDelCajon } from "./cajon.ts";
import { formatearMonto, formatearNumeroCmp, nombreTipo } from "./comprobante.ts";
import { lineasCargadasDosVeces, type ClaveRepetida, type Conciliacion, type Registro } from "./conciliacion.ts";
import { formatearCuit } from "./cuit.ts";
import { CAMPOS_DESGLOSE, estadoDeDesglose, origenDesglose, textoDeDesglose, textoOrigenDesglose } from "./desglose.ts";
import { crearEtiqueta, elemento, hijo } from "./dom.ts";
import { CODIGOS_DE_LAMINA, construirHash, type Ruta, type Vista } from "./enrutador.ts";
import { icono } from "./iconos.ts";
import { indiceDeRegistros, registroDeLaFila } from "./lecturas-cruce.ts";
import type { Fila } from "./planilla.ts";
import { letraDe } from "./control.ts";
import { observacionesDeFila, nombreSeveridad, tituloObservaciones } from "./vista-control.ts";
import { tituloComprobante } from "./vista.ts";

export interface ContextoDelCajon {
  /** Las filas con el desglose que se ve ahora (el escrito a mano o el del registro). */
  filas(): readonly Fila[];
  conciliacion(): Conciliacion | null;
  registros(): readonly Registro[];
  clavesRepetidas(): readonly ClaveRepetida[];
  hoy(): Date;
  /** Monta la edición de la fila (la de la Planilla) dentro de `destino`. */
  montarEdicion(id: number, destino: HTMLElement): void;
  desmontarEdicion(id: number): void;
  /** Copia al portapapeles los datos de esa fila; dice si pudo. */
  copiarDatos(fila: Fila): Promise<boolean>;
  /** Se cerró el cajón (X, Escape o el botón «Cerrar»): `main.ts` saca `?fila=` o `?linea=` de la dirección. */
  alCerrar(): void;
  anunciar(texto: string): void;
}

export interface VistaDeCajon {
  /** Abre (o redibuja, si ya está abierto) el cajón de la factura en la posición `numero` de la planilla. `abrirEditar` abre «Editar los datos» (el paso «Completar a mano» de la llamada). */
  abrirFila(numero: number, vista: Vista, ruta: Ruta, opciones?: { abrirEditar?: boolean; quienAbrio?: HTMLElement | null }): void;
  abrirLinea(linea: number, vista: Vista, ruta: Ruta, opciones?: { quienAbrio?: HTMLElement | null }): void;
  cerrar(): void;
  /** Vuelve a pintar el contenido si está abierto (cambiaron los datos). */
  refrescar(): void;
  estaAbierto(): boolean;
}

function enlaceHash(padre: HTMLElement, clase: string, texto: string, ruta: Ruta, nombre?: string): HTMLAnchorElement {
  const a = hijo(padre, "a", clase, texto);
  a.href = construirHash(ruta);
  if (nombre !== undefined) a.setAttribute("aria-label", nombre);
  return a;
}

export function crearVistaDeCajon(ctx: ContextoDelCajon): VistaDeCajon {
  const dialogo = elemento<HTMLDialogElement>("cajon");
  const codigo = elemento<HTMLElement>("cajon-codigo");
  const titulo = elemento<HTMLElement>("cajon-titulo");
  const cuerpo = elemento<HTMLElement>("cajon-cuerpo");
  const pie = elemento<HTMLElement>("cajon-pie");
  const cerrarX = elemento<HTMLButtonElement>("cajon-cerrar");

  let actual: { tipo: "fila"; numero: number; vista: Vista; ruta: Ruta; abrirEditar: boolean } | { tipo: "linea"; linea: number; vista: Vista; ruta: Ruta } | null = null;
  let quienAbrio: HTMLElement | null = null;
  let filaEnEdicion: number | null = null;
  let cerrandoAdrede = false;

  function liberarEdicion(): void {
    if (filaEnEdicion !== null) ctx.desmontarEdicion(filaEnEdicion);
    filaEnEdicion = null;
  }

  // ------------------------------------------------------------ Cierre

  function cerrar(): void {
    if (dialogo.open) {
      cerrandoAdrede = true;
      dialogo.close();
      cerrandoAdrede = false;
    }
    liberarEdicion();
    actual = null;
  }

  // Escape y la X cierran; `close` también salta si el diálogo se cierra por código, de ahí `cerrandoAdrede`.
  dialogo.addEventListener("close", () => {
    liberarEdicion();
    const volver = quienAbrio;
    actual = null;
    quienAbrio = null;
    if (!cerrandoAdrede) ctx.alCerrar();
    // El foco vuelve a quien lo abrió (talón, fila, renglón); si ya no está a la vista, queda donde lo dejó la lámina (su título).
    if (volver !== null && volver.isConnected && !volver.closest("[hidden]")) volver.focus({ preventScroll: true });
  });
  cerrarX.addEventListener("click", () => dialogo.close());

  // ------------------------------------------------------------ Contenido de una factura

  function seccion(padre: HTMLElement, id: SeccionDelCajon, resumen: string, abierta: boolean): { detalles: HTMLDetailsElement; cuerpo: HTMLElement } {
    const detalles = hijo(padre, "details", "cajon-seccion");
    detalles.dataset["seccion"] = id;
    detalles.open = abierta;
    hijo(detalles, "summary", undefined, resumen);
    return { detalles, cuerpo: hijo(detalles, "div", "cajon-seccion-cuerpo") };
  }

  function pintarFila(numero: number, vista: Vista, ruta: Ruta, abrirEditar: boolean, primeraVez: boolean): void {
    const filas = ctx.filas();
    const fila = filas[numero - 1];
    if (fila === undefined) return cerrar();
    const conciliacion = ctx.conciliacion();
    const resultado = conciliacion?.porFila.get(fila.id);
    const registros = ctx.registros();
    const registro = registroDeLaFila(fila, resultado, indiceDeRegistros([...registros]));
    const observaciones = observacionesDeFila(fila, ctx.hoy());
    const veredicto = veredictoDeLaFila(fila, resultado, observaciones);
    const regla = reglaDeTres(fila, resultado, registro);
    const original = resultado?.tipo === "duplicada" ? filas.findIndex((f) => f.id === resultado.original) + 1 : 0;
    const d = fila.datos;
    const moneda = d.moneda === "" ? "PES" : d.moneda;

    codigo.textContent = `${CODIGOS_DE_LAMINA[vista]} · Factura ${numero} de ${filas.length}`;
    titulo.textContent = `${tituloComprobante(fila)} · ${formatearNumeroCmp(d.ptoVta, d.nroCmp)}`.replace(/ · $/, "");
    const editarAbierto = primeraVez ? abrirEditar : (cuerpo.querySelector<HTMLDetailsElement>('details[data-seccion="editar"]')?.open ?? false);
    const abierta = primeraVez ? (abrirEditar ? "editar" : seccionAbierta(fila, resultado, observaciones)) : null;

    // Lo que se redibuja es todo menos «Editar los datos» (se conserva con lo que se esté escribiendo).
    const edicion = cuerpo.querySelector<HTMLElement>('details[data-seccion="editar"]');
    const abiertas = new Set(Array.from(cuerpo.querySelectorAll<HTMLDetailsElement>("details[data-seccion]")).filter((x) => x.open).map((x) => x.dataset["seccion"]));
    edicion?.remove();
    for (const hijoDelCuerpo of Array.from(cuerpo.children)) hijoDelCuerpo.remove();

    // 1. El comprobante como objeto.
    const comprobante = hijo(cuerpo, "div", "comprobante objeto");
    comprobante.setAttribute("aria-hidden", "true");
    hijo(comprobante, "span", "comprobante-letra", fila.conQr ? (letraDe(d.tipoCmp) ?? "?") : "?");
    hijo(comprobante, "span", "comprobante-importe", d.importe === null ? "" : formatearMonto(moneda, d.importe));
    comprobante.appendChild(icono(fila.conQr ? "marca" : "sin-qr", "icono comprobante-qr"));
    const lineaComprobante = hijo(cuerpo, "p", "cajon-datos");
    lineaComprobante.append(`${nombreTipo(d.tipoCmp)} ${formatearNumeroCmp(d.ptoVta, d.nroCmp)}`.trim());
    const cuit = formatearCuit(d.cuit);
    if (cuit !== "") hijo(lineaComprobante, "span", "codigo", ` · ${cuit}`);

    // 2. La regla de tres casillas.
    const tres = hijo(cuerpo, "div", "regla-tres");
    tres.setAttribute("role", "group");
    tres.setAttribute("aria-label", regla.nombre);
    for (const c of regla.casillas) {
      const casilla = hijo(tres, "div", "casilla");
      casilla.dataset["coincide"] = c.coincide === null ? "no" : String(c.coincide);
      casilla.setAttribute("aria-hidden", "true");
      hijo(casilla, "span", "casilla-etiqueta", c.etiqueta);
      hijo(casilla, "span", "casilla-factura", c.factura);
      if (c.sistema !== null && c.coincide === false) hijo(casilla, "span", "casilla-sistema", `sistema ${c.sistema}`);
    }
    const textoTres = hijo(tres, "p", "regla-tres-texto", regla.texto);
    textoTres.setAttribute("aria-hidden", "true");
    if (regla.diferencia !== null) hijo(tres, "span", "regla-tres-diferencia", ` diferencia ${regla.diferencia}`).setAttribute("aria-hidden", "true");

    // 3. El veredicto: forma y palabra.
    const v = hijo(cuerpo, "p", "veredicto");
    v.dataset["id"] = veredicto.id;
    v.dataset["tono"] = veredicto.tono;
    if (veredicto.observaciones !== null) v.dataset["observaciones"] = veredicto.observaciones;
    v.append(icono(veredicto.icono), document.createTextNode(veredicto.texto));

    // 4. Un aviso con qué hacer (con veredicto compuesto no se dibuja).
    const aviso = avisoDelCajon(fila, resultado, registro, original === 0 ? null : original, veredicto.compuesto);
    if (aviso !== null) hijo(cuerpo, "p", "cajon-aviso nota", aviso);
    // Cierra, pero el sistema la trae dos veces: sin este aviso el cajón diría «Cierra» y nada más, y es el caso de pagarla dos veces (la Planilla y la regla ya lo marcan).
    const lineasRepetidas = lineasCargadasDosVeces(fila, resultado, ctx.clavesRepetidas());
    if (lineasRepetidas.length > 0) {
      hijo(cuerpo, "p", "cajon-estado").append(crearEtiqueta({ texto: "Cargada dos veces en el sistema", tono: "revisar", icono: "copias" }));
      hijo(cuerpo, "p", "cajon-aviso nota", avisoDeFacturaCargadaDosVeces(lineasRepetidas));
    }

    // 5. Las secciones plegables: una sola abierta al abrir; después, las que la persona haya dejado abiertas.
    const secciones: Array<[SeccionDelCajon, string]> = [
      ["cotejo", "Cotejo campo por campo"],
      ["control", resumenDelControl(observaciones, fila.conQr)],
      ["desglose", `Desglose · ${estadoDeDesglose(origenDesglose(fila, [...registros]))}`],
    ];
    for (const [id, resumen] of secciones) {
      const estaAbierta = primeraVez ? abierta === id : abiertas.has(id);
      const s = seccion(cuerpo, id, resumen, estaAbierta);
      if (id === "cotejo") {
        const filasCotejo = filasDelCotejo(fila, registro);
        if (filasCotejo.length === 0) hijo(s.cuerpo, "p", "nota", "Sin línea en el sistema: no hay con qué comparar.");
        else {
          const tabla = hijo(s.cuerpo, "table", "cotejo");
          const cabeza = hijo(hijo(tabla, "thead"), "tr");
          for (const t of ["Dato", "Factura · QR", registro === undefined ? "Sistema" : `Sistema · línea ${registro.linea}`]) hijo(cabeza, "th", undefined, t).scope = "col";
          const tbody = hijo(tabla, "tbody");
          for (const f of filasCotejo) {
            const tr = hijo(tbody, "tr");
            if (f.distinto) tr.dataset["distinto"] = "";
            hijo(tr, "th", undefined, f.campo).scope = "row";
            hijo(tr, "td", undefined, f.factura);
            const td = hijo(tr, "td", undefined, f.sistema);
            if (f.distinto) hijo(td, "span", "distinto", " ≠");
          }
        }
      } else if (id === "control") {
        if (observaciones.length === 0) hijo(s.cuerpo, "p", "nota", "El control no encontró observaciones.");
        else {
          hijo(s.cuerpo, "p", "nota", tituloObservaciones(observaciones));
          const lista = hijo(s.cuerpo, "ul", "control-lista");
          for (const o of observaciones) {
            const li = hijo(lista, "li");
            li.dataset["severidad"] = o.severidad;
            const tipo = hijo(li, "span", "control-tipo");
            tipo.append(icono(o.severidad === "error" ? "error" : "alerta"), nombreSeveridad(o.severidad));
            hijo(tipo, "span", "solo-lectores", ":");
            hijo(li, "span", "control-mensaje", o.mensaje);
          }
        }
      } else {
        // El desglose es un control del comprobante: se muestra, no se pide como un paso de carga (14.7.4).
        hijo(s.cuerpo, "p", "nota", textoOrigenDesglose(origenDesglose(fila, [...registros])));
        const dl = hijo(s.cuerpo, "dl", "desglose");
        for (const campo of CAMPOS_DESGLOSE) {
          const par = hijo(dl, "div");
          hijo(par, "dt", undefined, campo.etiqueta);
          hijo(par, "dd", "num", textoDeDesglose(fila.desglose, campo.campo) || "—");
        }
      }
    }
    if (edicion !== null) cuerpo.appendChild(edicion);
    else {
      const s = seccion(cuerpo, "editar", "Editar los datos", editarAbierto || abierta === "editar");
      filaEnEdicion = fila.id;
      s.detalles.addEventListener("toggle", () => {
        if (s.detalles.open && s.cuerpo.childElementCount === 0) ctx.montarEdicion(fila.id, s.cuerpo);
      });
      if (s.detalles.open) ctx.montarEdicion(fila.id, s.cuerpo);
    }

    // 6. El pie: el primario según el estado, y «Ver en la planilla» o «Ver la original».
    pie.replaceChildren();
    const debeCopiar = resultado?.tipo === "falta" || resultado?.tipo === "otro-importe" || resultado?.tipo === "otro-emisor";
    if (debeCopiar) {
      const copiar = hijo(pie, "button", "boton", "Copiar los datos de la factura");
      copiar.type = "button";
      copiar.addEventListener("click", () => {
        void ctx.copiarDatos(fila).then((ok) => ctx.anunciar(ok ? `Se copiaron los datos de la factura ${numero}.` : "El navegador no permitió copiar. Los datos están en la planilla: use «Exportar CSV»."));
      });
      const cerrar = hijo(pie, "button", "boton boton-secundario", "Cerrar");
      cerrar.type = "button";
      cerrar.addEventListener("click", () => dialogo.close());
    } else {
      const cerrar = hijo(pie, "button", "boton", "Cerrar");
      cerrar.type = "button";
      cerrar.addEventListener("click", () => dialogo.close());
    }
    const rutaLimpia: Ruta = { vista: "planilla", ...(ruta.umbral === undefined ? {} : { umbral: ruta.umbral }) };
    enlaceHash(pie, "boton-enlace", "Ver en la planilla", { ...rutaLimpia, fila: numero }, `Ver en la planilla la factura ${numero}`);
    if (original > 0) enlaceHash(pie, "boton-enlace", "Ver la original", { vista, ...(ruta.umbral === undefined ? {} : { umbral: ruta.umbral }), fila: original }, `Ver la original: la factura ${original}`);
  }

  // ------------------------------------------------------------ Contenido de un renglón del sistema

  function pintarLinea(linea: number, vista: Vista, ruta: Ruta): void {
    const registro = ctx.registros().find((r) => r.linea === linea) ?? ctx.clavesRepetidas().find((c) => c.lineas.includes(linea))?.registro;
    if (registro === undefined) return cerrar();
    const conciliacion = ctx.conciliacion();
    const filas = ctx.filas();
    const indice = indiceDeRegistros([...ctx.registros()]);
    const ligada = filas.findIndex((f) => registroDeLaFila(f, conciliacion?.porFila.get(f.id), indice)?.linea === registro.linea);
    const repetida = ctx.clavesRepetidas().find((c) => c.lineas.includes(linea));
    codigo.textContent = `${CODIGOS_DE_LAMINA[vista]} · Línea ${linea} del registro`;
    titulo.textContent = `${nombreTipo(registro.tipoCmp)} · ${formatearNumeroCmp(registro.ptoVta, registro.nroCmp)}`;
    cuerpo.replaceChildren();
    pie.replaceChildren();
    const papel = hijo(cuerpo, "div", "papel-continuo objeto");
    const renglon = hijo(papel, "p", "renglon");
    hijo(renglon, "span", "renglon-linea", `línea ${linea}`);
    hijo(renglon, "span", "codigo", ` ${formatearCuit(registro.cuit)}`);
    hijo(renglon, "span", undefined, ` ${nombreTipo(registro.tipoCmp)} ${formatearNumeroCmp(registro.ptoVta, registro.nroCmp)}`);
    hijo(renglon, "span", "num", ` ${formatearMonto("PES", registro.importe)}`);
    if (repetida !== undefined) {
      // Una etiqueta, no el cartel de 44 px del veredicto de una factura (14.8.2).
      hijo(cuerpo, "p", "cajon-estado").append(crearEtiqueta({ texto: "Cargada dos veces en el sistema", tono: "revisar", icono: "copias" }));
      hijo(cuerpo, "p", "cajon-aviso nota", avisoDeLineaRepetida(repetida.lineas));
    } else if (ligada >= 0) {
      hijo(cuerpo, "p", "cajon-aviso", `Cruza con la factura ${ligada + 1}.`);
      enlaceHash(pie, "boton-enlace", "Ver la factura", { vista, ...(ruta.umbral === undefined ? {} : { umbral: ruta.umbral }), fila: ligada + 1 }, `Ver la factura ${ligada + 1}`);
    } else {
      hijo(cuerpo, "p", "cajon-estado").append(crearEtiqueta({ texto: "No recibida", tono: "neutro", icono: "sistema" }));
      hijo(cuerpo, "p", "cajon-aviso nota", "Figura en el registro, pero no hay ningún comprobante en la planilla con esa identificación. Pida el comprobante al proveedor.");
    }
    const cerrarBoton = hijo(pie, "button", "boton", "Cerrar");
    cerrarBoton.type = "button";
    cerrarBoton.addEventListener("click", () => dialogo.close());
  }

  // ------------------------------------------------------------ API

  function abrirDialogo(opciones: { quienAbrio?: HTMLElement | null } | undefined): boolean {
    if (dialogo.open) return false;
    quienAbrio = opciones?.quienAbrio ?? (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null);
    dialogo.showModal();
    return true;
  }

  return {
    abrirFila(numero, vista, ruta, opciones) {
      const primera = !dialogo.open || actual?.tipo !== "fila" || actual.numero !== numero;
      if (primera) {
        liberarEdicion();
        cuerpo.replaceChildren();
      }
      actual = { tipo: "fila", numero, vista, ruta, abrirEditar: opciones?.abrirEditar === true };
      pintarFila(numero, vista, ruta, opciones?.abrirEditar === true, primera);
      if (!actual) return;
      if (abrirDialogo(opciones)) titulo.focus({ preventScroll: true });
    },
    abrirLinea(linea, vista, ruta, opciones) {
      liberarEdicion();
      actual = { tipo: "linea", linea, vista, ruta };
      pintarLinea(linea, vista, ruta);
      if (!actual) return;
      if (abrirDialogo(opciones)) titulo.focus({ preventScroll: true });
    },
    cerrar,
    refrescar() {
      if (!dialogo.open || actual === null) return;
      if (actual.tipo === "fila") pintarFila(actual.numero, actual.vista, actual.ruta, false, false);
      else pintarLinea(actual.linea, actual.vista, actual.ruta);
    },
    estaAbierto: () => dialogo.open,
  };
}
