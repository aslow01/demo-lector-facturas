// La mesa de cruce de Cruce (la especificación de la interfaz, 14.10.3): una tabla con lo que falta resolver. Marcado accesible y SIN estilo; qué fila entra en cada filtro lo decide `mesa.ts` (puro).
// Las que cierran se pliegan en un renglón («11 cierran con el sistema · Ver las filas»); los renglones del registro que no son facturas van en «Solo en el sistema». Un lote de 300 muestra
// las primeras 100 filas y «Ver más». Todo lo que viene de un archivo entra con `textContent`.

import { formatearFecha, formatearMonto, formatearNumeroCmp, nombreTipo, conMiles } from "./comprobante.ts";
import { filasCargadasDosVeces, type ClaveRepetida, type Conciliacion, type Registro } from "./conciliacion.ts";
import { formatearCuit } from "./cuit.ts";
import { crearEtiqueta, elemento, hijo } from "./dom.ts";
import { aplicarCambios, construirHash, esVerDeCruce, type Ruta, type VerDeCruce } from "./enrutador.ts";
import { diferenciaParaLaMesa, indiceDeRegistros, lineaDelSistema, registroDeLaFila } from "./lecturas-cruce.ts";
import { NOMBRE_DEL_FILTRO_DE_CRUCE, conteosDeLaMesa, filtroVisible, pasaElFiltroDeCruce, renglonesSoloDelSistema } from "./mesa.ts";
import type { Fila } from "./planilla.ts";
import { materialDe, plural } from "./regla.ts";
import { tituloDeCruceSinResultados } from "./textos-marco.ts";
import { etiquetaConciliacion } from "./vista.ts";

/** Cuántas filas se dibujan de una vez; el resto se pide con «Ver más» (un lote puede tener cientos). */
export const LIMITE_FILAS_DE_LA_MESA = 100;

export interface EntradaDeLaMesa {
  filas: readonly Fila[];
  conciliacion: Conciliacion | null;
  registros: readonly Registro[];
  clavesRepetidas: readonly ClaveRepetida[];
  ruta: Ruta;
}

export interface VistaDeMesa {
  pintar(e: EntradaDeLaMesa): void;
  /** Vuelve a mostrar solo las primeras filas (al cambiar de filtro). */
  reiniciarPagina(): void;
}

function enlace(padre: HTMLElement, clase: string, texto: string, ruta: Ruta, cambios: Partial<Ruta>): HTMLAnchorElement {
  const a = hijo(padre, "a", clase, texto);
  a.href = construirHash(aplicarCambios(ruta, { fila: undefined, linea: undefined, ...cambios }));
  return a;
}

export function crearVistaDeMesa(): VistaDeMesa {
  const cuerpo = elemento<HTMLTableSectionElement>("cuerpo-cruce");
  const tabla = elemento<HTMLTableElement>("tabla-cruce");
  const envoltorio = elemento<HTMLElement>("envoltorio-mesa");
  const meta = elemento<HTMLElement>("meta-mesa");
  const titulo = elemento<HTMLElement>("titulo-mesa");
  const plegadas = elemento<HTMLElement>("mesa-plegadas");
  const plegadasTexto = elemento<HTMLElement>("mesa-plegadas-texto");
  const plegadasEnlace = elemento<HTMLAnchorElement>("mesa-plegadas-enlace");
  const sistemaPie = elemento<HTMLElement>("mesa-sistema");
  const sistemaTexto = elemento<HTMLElement>("mesa-sistema-texto");
  const masCaja = elemento<HTMLElement>("mas-cruce-caja");
  const mas = elemento<HTMLButtonElement>("mas-cruce");
  const vacia = elemento<HTMLElement>("mesa-vacia");
  const vaciaTitulo = elemento<HTMLElement>("mesa-vacia-titulo");
  let ultima: EntradaDeLaMesa | null = null;
  let todas = false;
  let filtroDeLaPagina: string = "todas";

  // Las tablas pasan a tarjetas en pantallas angostas: los roles van explícitos para no perder la semántica.
  tabla.setAttribute("role", "table");
  for (const parte of tabla.querySelectorAll("thead, tbody")) parte.setAttribute("role", "rowgroup");
  for (const tr of tabla.querySelectorAll("thead tr")) tr.setAttribute("role", "row");
  for (const th of tabla.querySelectorAll("thead th")) th.setAttribute("role", "columnheader");

  function fila(): HTMLTableRowElement {
    const tr = hijo(cuerpo, "tr");
    tr.setAttribute("role", "row");
    return tr;
  }
  function celda(tr: HTMLElement, clase: string, etiqueta: string): HTMLTableCellElement {
    const td = hijo(tr, "td", clase);
    td.setAttribute("role", "cell");
    td.dataset["etiqueta"] = etiqueta;
    return td;
  }

  function pintarSistema(td: HTMLElement, registro: Registro | undefined, ruta: Ruta, moneda: string): void {
    if (registro === undefined) {
      hijo(td, "span", "sin-dato", "—").setAttribute("aria-hidden", "true");
      hijo(td, "span", "solo-lectores", "Sin línea en el registro");
      return;
    }
    enlace(td, "linea-sistema", lineaDelSistema(registro) ?? "", ruta, { linea: registro.linea });
    hijo(td, "span", "codigo", ` ${formatearCuit(registro.cuit)}`);
    hijo(td, "span", "detalle-pago", `${nombreTipo(registro.tipoCmp)} ${formatearNumeroCmp(registro.ptoVta, registro.nroCmp)}`);
    hijo(td, "span", "num", formatearMonto(moneda, registro.importe));
  }

  function pintar(e: EntradaDeLaMesa): void {
    ultima = e;
    const { filas, conciliacion, ruta } = e;
    const ver: VerDeCruce = esVerDeCruce(ruta.ver) ? ruta.ver : "todas";
    if (filtroDeLaPagina !== ver) {
      filtroDeLaPagina = ver;
      todas = false;
    }
    cuerpo.replaceChildren();
    const conteos = conteosDeLaMesa(filas, conciliacion, e.clavesRepetidas);
    for (const [clave, n] of Object.entries(conteos)) {
      const conteo = document.getElementById(`conteo-cruce-${clave}`);
      if (conteo) {
        conteo.textContent = String(n);
        if (n === 0) conteo.setAttribute("data-cero", "");
        else conteo.removeAttribute("data-cero");
        const opcion = conteo.closest<HTMLElement>(".filtro-opcion");
        if (opcion !== null && esVerDeCruce(clave)) opcion.hidden = !filtroVisible(clave, n, ver);
      }
    }
    for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="filtro-cruce"]')) radio.checked = radio.value === ver;
    // El título ya dice cuántas facturas son: la meta no lo repite (regla 21, un número en un solo lugar).
    meta.textContent = "";
    titulo.textContent = conciliacion === null ? "Mesa de cruce" : `Mesa de cruce · ${plural(conteos.todas, "factura", "facturas")}`;
    plegadas.hidden = true;
    sistemaPie.hidden = true;
    masCaja.hidden = true;
    vacia.hidden = true;
    envoltorio.hidden = conciliacion === null;
    if (conciliacion === null) return;

    const numeroDe = new Map(filas.map((f, i) => [f.id, i + 1] as const));
    const indice = indiceDeRegistros([...e.registros]);
    const dosVeces = filasCargadasDosVeces(filas, conciliacion, e.clavesRepetidas);

    let cantidad = 0;
    if (ver === "sistema") {
      const renglones = renglonesSoloDelSistema(conciliacion, e.clavesRepetidas);
      for (const r of renglones) {
        cantidad++;
        if (!todas && cantidad > LIMITE_FILAS_DE_LA_MESA) continue;
        const tr = fila();
        tr.dataset["tipo"] = r.tipo;
        const registro = r.tipo === "dos-veces" ? r.clave?.registro : r.registro ?? undefined;
        hijo(celda(tr, "m-recibida", "Recibida"), "span", "nota", "Sin factura recibida");
        const estado = celda(tr, "m-estado", "Estado");
        estado.appendChild(crearEtiqueta({ texto: r.tipo === "dos-veces" ? "Cargada dos veces en el sistema" : "No recibida", tono: r.tipo === "dos-veces" ? "revisar" : "neutro", icono: r.tipo === "dos-veces" ? "copias" : "sistema" }));
        celda(tr, "m-diferencia", "Diferencia");
        pintarSistema(celda(tr, "m-sistema", "Sistema"), registro, ruta, "PES");
      }
    } else {
      let cierran = 0;
      for (const f of filas) {
        const resultado = conciliacion.porFila.get(f.id);
        if (resultado === undefined || !pasaElFiltroDeCruce(ver, resultado)) continue;
        // Las que cierran se pliegan en un renglón, salvo que se pida verlas.
        if ((ver === "todas") && materialDe(resultado) === null) {
          cierran++;
          continue;
        }
        cantidad++;
        if (!todas && cantidad > LIMITE_FILAS_DE_LA_MESA) continue;
        const numero = numeroDe.get(f.id) ?? 0;
        const tr = fila();
        tr.dataset["concilia"] = resultado.tipo;
        tr.dataset["material"] = materialDe(resultado) ?? "cierra";
        const d = f.datos;
        const moneda = d.moneda === "" ? "PES" : d.moneda;
        const recibida = celda(tr, "m-recibida", "Recibida");
        recibida.setAttribute("role", "rowheader");
        const a = enlace(recibida, "mesa-numero", String(numero), ruta, { fila: numero });
        a.setAttribute("aria-label", `Factura ${numero}: ver el detalle`);
        // Una factura sin QR no trae número ni CUIT: la columna dice qué archivo es y que no se leyó, en vez de quedar vacía como si fuera una falla.
        const sinDatos = !f.conQr && d.cuit === "" && d.nroCmp === null;
        hijo(recibida, "span", "linea-1", sinDatos ? ` ${f.origen}` : ` ${nombreTipo(d.tipoCmp)} ${formatearNumeroCmp(d.ptoVta, d.nroCmp)}`.trimEnd());
        const linea2 = hijo(recibida, "span", "linea-2");
        if (sinDatos) linea2.append("Sin QR: no se leyó");
        else hijo(linea2, "span", "codigo", formatearCuit(d.cuit));
        if (!sinDatos && formatearFecha(d.fecha) !== "") linea2.append(` · ${formatearFecha(d.fecha)}`);
        hijo(recibida, "span", "num", d.importe === null ? "" : formatearMonto(moneda, d.importe));

        const original = resultado.tipo === "duplicada" ? numeroDe.get(resultado.original) : undefined;
        celda(tr, "m-estado", "Estado").appendChild(crearEtiqueta(etiquetaConciliacion(resultado, original, dosVeces.has(f.id))));

        const dif = diferenciaParaLaMesa(f, resultado);
        const tdDif = celda(tr, "m-diferencia", "Diferencia");
        if (dif !== null) {
          // «copia de más» va en placa ámbar (14.10.3); el resto es la cota con su cifra o su frase.
          hijo(tdDif, "span", dif.texto === "copia de más" ? "placa placa--aten" : "cota-dif", dif.texto).setAttribute("aria-hidden", "true");
          hijo(tdDif, "span", "solo-lectores", dif.nombre);
        } else if (resultado.tipo === "ya-cargada" && d.importe !== null) {
          hijo(tdDif, "span", "cota-dif", `= ${formatearMonto(moneda, d.importe)}`);
        }
        pintarSistema(celda(tr, "m-sistema", "Sistema"), registroDeLaFila(f, resultado, indice), ruta, moneda);
      }
      if (ver === "todas" && cierran > 0) {
        plegadas.hidden = false;
        plegadasTexto.textContent = `${plural(cierran, "factura cierra", "facturas cierran")} con el sistema ·`;
        plegadasEnlace.href = construirHash(aplicarCambios(ruta, { ver: "cierran", fila: undefined, linea: undefined }));
      }
      if (ver === "todas" && conteos.sistema > 0) {
        sistemaPie.hidden = false;
        sistemaTexto.textContent = `${plural(conteos.sistema, "línea del registro", "líneas del registro")} solo en el sistema ·`;
        sistemaPie.querySelector("a")?.setAttribute("href", construirHash(aplicarCambios(ruta, { ver: "sistema", fila: undefined, linea: undefined })));
      }
    }

    envoltorio.hidden = cantidad === 0;
    if (cantidad === 0 && (conteos.todas > 0 || ver === "sistema") && !(ver === "todas" && conteos.cierran === conteos.todas)) {
      vacia.hidden = false;
      vaciaTitulo.textContent = tituloDeCruceSinResultados(NOMBRE_DEL_FILTRO_DE_CRUCE[ver]);
    }
    const restantes = cantidad - Math.min(cantidad, todas ? cantidad : LIMITE_FILAS_DE_LA_MESA);
    masCaja.hidden = restantes <= 0;
    mas.textContent = `Mostrar las ${conMiles(restantes)} restantes`;
  }

  mas.addEventListener("click", () => {
    const primera = cuerpo.children.length;
    todas = true;
    if (ultima !== null) pintar(ultima);
    // El botón desaparece al usarse: el foco pasa a la primera fila nueva para no perderse.
    const nueva = cuerpo.children[primera];
    if (nueva instanceof HTMLElement) {
      nueva.tabIndex = -1;
      nueva.focus({ preventScroll: true });
    }
  });

  return {
    pintar,
    reiniciarPagina() {
      todas = false;
    },
  };
}
