// La «Regla de saldo» de Pagos (la especificación de la interfaz, 14.9): marcado accesible y SIN estilo. Mide PESOS (no facturas): la mordaza es lo pagado, la zona es lo que falta, y la cifra grande dice cuánto
// falta pagar. Los datos los arma `regla-saldo.ts` (puro, con pruebas); acá se dibujan en el DOM de `index.html`, se mide el ancho y se cablean la entrada y los ganchos para la hoja de estilos.
// También decide qué ve Pagos según lo que haya: sin facturas que conciliar, sin extracto, o con extracto. Todo lo que viene de un archivo entra con `textContent`.

import { arrancarEntrada } from "./entrada.ts";
import { construirHash, type Ruta } from "./enrutador.ts";
import type { EstadoDePagos } from "./pagos-pantalla.ts";
import { pintarItemDeLeyenda } from "./leyenda.ts";
import { irA } from "./navegacion.ts";
import type { Fila } from "./planilla.ts";
import { DESTINO_DE_LOS_TRAMOS, construirReglaDeSaldo, divisionesEnPesos, enPesosDeLaEscala, resumenFueraDePagos, type ReglaDeSaldo } from "./regla-saldo.ts";
import { sincronizar } from "./sincronizar.ts";
import { elemento } from "./dom.ts";

export interface VistaDeSaldo {
  pintar(estado: EstadoDePagos, filas: readonly Fila[], ruta: Ruta): void;
  /** La lámina de Pagos se muestra u oculta: arranca (o corta) la entrada. */
  alMostrar(visible: boolean): void;
  /** El título de la figura: el destino del foco. */
  titulo(): HTMLElement;
  /** La última regla calculada (para los contadores del menú); `null` si todavía no hubo. */
  ultima(): ReglaDeSaldo | null;
}

function fraccion(n: number): string {
  return String(Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000);
}

export function crearVistaDeSaldo(): VistaDeSaldo {
  const panel = elemento<HTMLElement>("panel-pagos");
  const figura = elemento<HTMLElement>("regla-saldo");
  const titulo = elemento<HTMLElement>("saldo-titulo");
  const rotuloCifra = elemento<HTMLElement>("saldo-rotulo");
  const importe = elemento<HTMLElement>("saldo-importe");
  const lectura = elemento<HTMLElement>("saldo-lectura");
  const cota = elemento<HTMLElement>("saldo-cota");
  const caja = elemento<HTMLElement>("saldo-caja");
  const rotuloMordaza = elemento<HTMLElement>("saldo-mordaza-rotulo");
  const importeMordaza = elemento<HTMLElement>("saldo-mordaza-importe");
  const zona = elemento<HTMLElement>("saldo-zona");
  const escala = elemento<HTMLElement>("saldo-escala");
  const leyenda = elemento<HTMLElement>("saldo-leyenda");
  const listaLeyenda = elemento<HTMLElement>("saldo-leyenda-lista");
  const notaMonedas = elemento<HTMLElement>("saldo-nota-monedas");
  const totales = elemento<HTMLElement>("pagos-totales");
  const conclusion = elemento<HTMLElement>("saldo-conclusion");
  const sinFacturas = elemento<HTMLElement>("pagos-sin-facturas");
  const sinExtracto = elemento<HTMLElement>("vacio-pagos");
  const ejemploEncabezado = elemento<HTMLElement>("pagos-ejemplo");
  const notaEjemplo = elemento<HTMLElement>("pagos-ejemplo-nota");

  let ultimaRegla: ReglaDeSaldo | null = null;
  let ultimoEstado: { estado: EstadoDePagos; filas: readonly Fila[]; ruta: Ruta } | null = null;
  let pararEntrada: (() => void) | null = null;
  let visible = false;
  let anchoDibujado = 0;

  function hashDeLaTabla(ruta: Ruta): string {
    return construirHash({ vista: "pagos", ver: "falta", ...(ruta.umbral === undefined ? {} : { umbral: ruta.umbral }) });
  }

  function pintarEscala(regla: ReglaDeSaldo, ancho: number): void {
    const div = divisionesEnPesos(regla.totalCentavos, ancho);
    figura.style.setProperty("--paso-marca", fraccion(div.pasoMarca));
    const numeros = [0, ...div.conNumero, regla.totalCentavos];
    sincronizar(
      escala,
      numeros,
      (c) => `c${c}`,
      () => {
        const s = document.createElement("span");
        s.className = "escala-numero";
        return s;
      },
      (s, c) => {
        s.textContent = enPesosDeLaEscala(c);
        s.style.setProperty("--pos", fraccion(regla.totalCentavos === 0 ? 0 : c / regla.totalCentavos));
      },
    );
  }

  function pintarTramos(regla: ReglaDeSaldo, ruta: Ruta): void {
    const href = hashDeLaTabla(ruta);
    sincronizar(
      zona,
      regla.tramos,
      (t) => t.material,
      () => {
        const a = document.createElement("a");
        a.className = "tramo";
        const placa = document.createElement("span");
        placa.className = "tramo-placa";
        placa.setAttribute("aria-hidden", "true");
        a.appendChild(placa);
        return a;
      },
      (a, t) => {
        a.setAttribute("href", href);
        a.setAttribute("aria-label", t.nombre);
        a.dataset["material"] = t.material;
        a.style.setProperty("--medida", fraccion(t.medida));
        a.querySelector(".tramo-placa")!.textContent = String(t.cantidad);
      },
    );
    sincronizar(
      listaLeyenda,
      regla.tramos,
      (t) => t.material,
      () => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.className = "leyenda-item";
        li.appendChild(a);
        return li;
      },
      (li, t) => {
        const a = li.querySelector<HTMLElement>("a.leyenda-item")!;
        a.setAttribute("href", href);
        a.dataset["material"] = t.material;
        pintarItemDeLeyenda(a, { palabra: t.palabra, cantidad: t.cantidad, sustantivo: t.cantidad === 1 ? "factura." : "facturas.", linea: t.importe, mostrarLinea: true, destino: DESTINO_DE_LOS_TRAMOS });
      },
    );
  }

  function pintarTotales(estado: EstadoDePagos, filas: readonly Fila[]): void {
    const r = resumenFueraDePagos(estado.omitidas, filas, filas.length);
    totales.replaceChildren(document.createTextNode(r.texto));
    if (r.enlace !== null) {
      totales.append(" · ");
      const a = document.createElement("a");
      a.href = "#exc-omitidas";
      a.textContent = r.enlace;
      if (r.nombreDelEnlace !== null) a.setAttribute("aria-label", r.nombreDelEnlace);
      // Lleva a la pieza de las que quedan afuera: abre lo plegado y mueve el foco a su título.
      a.addEventListener("click", (e) => {
        e.preventDefault();
        irA(document.querySelector<HTMLElement>("#exc-omitidas h3"));
      });
      totales.append(a);
    }
    totales.hidden = false;
  }

  function pintar(estado: EstadoDePagos, filas: readonly Fila[], ruta: Ruta): void {
    ultimoEstado = { estado, filas, ruta };
    const regla = construirReglaDeSaldo({ conciliacion: estado.conciliacion, umbral: estado.umbral });
    ultimaRegla = regla;
    const hayFacturas = estado.pagables > 0;
    // Sin facturas que conciliar: el vacío con dos acciones y nada más. Sin extracto: el vacío del extracto. Con extracto: la regla.
    sinFacturas.hidden = hayFacturas || estado.hayExtracto;
    sinExtracto.hidden = !hayFacturas || estado.hayExtracto;
    ejemploEncabezado.hidden = estado.hayExtracto;
    notaEjemplo.hidden = estado.hayExtracto;
    const conRegla = estado.hayExtracto && regla.estado !== "sin-extracto" && regla.estado !== "sin-facturas";
    figura.hidden = !conRegla;
    totales.hidden = !conRegla;
    if (!conRegla) {
      figura.dataset["estado"] = regla.estado === "sin-extracto" ? "sin-extracto" : "sin-datos";
      return;
    }

    figura.dataset["estado"] = regla.estado;
    figura.style.setProperty("--pagado", fraccion(regla.medidaPagado));
    rotuloCifra.textContent = regla.estado === "todo-pagado" ? "" : regla.rotuloDeLaCifra;
    importe.textContent = regla.cifra;
    lectura.textContent = regla.lectura;
    cota.textContent = regla.cota ?? "";
    cota.hidden = regla.cota === null;
    rotuloMordaza.textContent = regla.mordaza?.rotulo ?? "";
    importeMordaza.textContent = regla.mordaza?.importe ?? "";
    conclusion.textContent = regla.conclusion;
    titulo.textContent = regla.titulo;
    notaMonedas.textContent = regla.notaDeMonedas;
    leyenda.hidden = regla.tramos.length === 0;
    const ancho = caja.getBoundingClientRect().width;
    anchoDibujado = ancho;
    pintarTramos(regla, ruta);
    pintarEscala(regla, ancho);
    pintarTotales(estado, filas);
    if (visible && pararEntrada === null) pararEntrada = arrancarEntrada(panel, "pagos");
  }

  function alMostrar(ahoraVisible: boolean): void {
    visible = ahoraVisible;
    if (!visible) {
      pararEntrada?.();
      pararEntrada = null;
      return;
    }
    if (ultimoEstado !== null) pintar(ultimoEstado.estado, ultimoEstado.filas, ultimoEstado.ruta);
  }

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (!visible || ultimoEstado === null || figura.hidden) return;
      if (Math.abs(caja.getBoundingClientRect().width - anchoDibujado) >= 1) pintar(ultimoEstado.estado, ultimoEstado.filas, ultimoEstado.ruta);
    }).observe(figura);
  }

  return { pintar, alMostrar, titulo: () => titulo, ultima: () => ultimaRegla };
}
