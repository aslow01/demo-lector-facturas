// La «Regla de conciliación» de Cruce (la especificación de la interfaz, 14.6) y la llamada ① «Acción del día» (14.7): marcado accesible y SIN estilo. Los datos los arma `regla.ts` y `llamada.ts` (puros, con
// pruebas); acá solo se dibujan en el DOM que ya está en `index.html`, se miden los anchos (lo único que la lógica no sabe) y se cablean el teclado, la entrada y los ganchos para la hoja
// de estilos (14.11.5). Todo lo que viene de un archivo entra con `textContent`; las medidas van por `setProperty` (CSSOM), nunca por el atributo `style` (la política de contenido lo prohíbe).

import { conConfirmacion } from "./confirmar-accion.ts";
import { aplicarCambios, construirHash, type Escena, type Ruta, type VerDeCruce } from "./enrutador.ts";
import { arrancarEntrada } from "./entrada.ts";
import { icono } from "./iconos.ts";
import { pintarItemDeLeyenda } from "./leyenda.ts";
import { notaDelRegistroCorregido, type LlamadaDeCruce, type PasoDeLaLlamada } from "./llamada.ts";
import { quiereMenosMovimiento } from "./movimiento.ts";
import { tambores } from "./odometro.ts";
import { totalesPorMoneda, type Fila } from "./planilla.ts";
import { divisionesDeLaEscala, planearTalones, textoDelTalonMas, type ReglaDeConciliacion, type TalonDeLaRegla, type TramoDeLaRegla } from "./regla.ts";
import { sincronizar } from "./sincronizar.ts";
import { indiceTrasTecla } from "./sistema/teclado.ts";
import { VACIOS, tituloDeCruceSinFacturas } from "./textos-marco.ts";
import { formatearMonto } from "./comprobante.ts";
import { elemento } from "./dom.ts";

/** Paso del talón grande y del chico (14.6.4): 88 y 62 px. La regla por debajo de 45 rem usa el chico. */
const PASO_DEL_TALON_GRANDE_PX = 88;
const PASO_DEL_TALON_CHICO_PX = 62;
/** «Regla compacta»: por debajo de 45 rem de ancho (14.6.3, regla 23). */
const COMPACTA_REM = 45;
/** Lo que dura el gesto de la escena (14.11.2) antes de avisar que la regla se movió. */
const DURACION_DE_LA_ESCENA_MS = 1560;

export interface AccionesDeLaRegla {
  /** El botón de la llamada: lo que cada paso hace lo resuelve `main.ts` (copiar, quitar copias, cruzar el registro corregido, cargar el registro o abrir el cajón). */
  alPaso(paso: PasoDeLaLlamada): void;
  /** «Cargar el registro» (lleva a Carga y enfoca la zona del registro). */
  cargarRegistro(): void;
  /** «Probar con el registro de ejemplo». */
  registroDeEjemplo(): void;
  /** Región donde se escribe el aviso de la confirmación en dos pasos (la del aviso efímero). */
  destinoDeAvisos: HTMLElement;
}

export interface EntradaDeLaVistaDeRegla {
  regla: ReglaDeConciliacion;
  filas: readonly Fila[];
  ruta: Ruta;
  /** Cuántas líneas tiene el registro cargado (`null` si no hay). */
  lineasDelRegistro: number | null;
  llamada: LlamadaDeCruce | null;
  /** Ya hay al menos una factura o un registro (si no, la lámina muestra el vacío). */
  hayDatos: boolean;
}

export interface VistaDeRegla {
  pintar(e: EntradaDeLaVistaDeRegla): void;
  /** La lámina de Cruce se muestra u oculta: arranca (o corta) la entrada. */
  alMostrar(visible: boolean): void;
  /** El `h2` de la figura: el destino del foco al terminar un paso. */
  titulo(): HTMLElement;
}

/** Fracción de 0 a 1 con tres decimales: sin cifras fijas en la hoja, todo llega por `setProperty`. */
function fraccion(n: number): string {
  return String(Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000);
}

function remEnPx(): number {
  const tamano = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(tamano) && tamano > 0 ? tamano : 16;
}

/** Gira los tambores de `desde` a `hasta` (14.11.5). Sin movimiento los pone de una vez en su valor. Cada `.tambor` lleva `--desde` y `--d` (el dígito) y el valor final como texto. */
export function rodarTambores(odometro: HTMLElement, desde: number, hasta: number): void {
  const sinMover = quiereMenosMovimiento();
  const digitos = tambores(sinMover ? hasta : desde, hasta);
  sincronizar(
    odometro,
    digitos.map((d, i) => ({ ...d, i })),
    (d) => String(d.i),
    () => {
      const t = document.createElement("span");
      t.className = "tambor";
      return t;
    },
    (t, d) => {
      t.textContent = String(d.hasta);
      t.style.setProperty("--desde", String(d.desde));
      t.style.setProperty("--d", String(d.hasta));
      if (d.plegado) t.dataset["plegado"] = "";
      else delete t.dataset["plegado"];
    },
  );
  odometro.dataset["rodando"] = sinMover || desde === hasta ? "no" : "si";
}

function hashDe(ruta: Ruta, cambios: Partial<Ruta>): string {
  const base: Ruta = { vista: "cruce", ...(ruta.umbral === undefined ? {} : { umbral: ruta.umbral }), ...(ruta.escena === undefined ? {} : { escena: ruta.escena }) };
  return construirHash(aplicarCambios(base, cambios));
}

export function crearVistaDeRegla(acciones: AccionesDeLaRegla): VistaDeRegla {
  const lamina = elemento<HTMLElement>("lamina-cruce");
  const figura = elemento<HTMLElement>("regla");
  const titulo = elemento<HTMLElement>("regla-titulo");
  const cota = elemento<HTMLElement>("regla-cota");
  const caja = elemento<HTMLElement>("regla-caja");
  const mordaza = elemento<HTMLElement>("mordaza");
  const rotulo = elemento<HTMLElement>("mordaza-rotulo");
  const odometro = elemento<HTMLElement>("odometro");
  const zona = elemento<HTMLElement>("regla-zona");
  const sello = elemento<HTMLElement>("sello-goma");
  const escala = elemento<HTMLElement>("regla-escala");
  const vacio = elemento<HTMLElement>("regla-vacio");
  const vacioTitulo = elemento<HTMLElement>("regla-vacio-titulo");
  const vacioTexto = elemento<HTMLElement>("regla-vacio-texto");
  const vacioAcciones = elemento<HTMLElement>("regla-vacio-acciones");
  const leyenda = elemento<HTMLElement>("regla-leyenda");
  const listaLeyenda = elemento<HTMLElement>("leyenda-lista");
  const riel = elemento<HTMLElement>("riel");
  const conclusion = elemento<HTMLElement>("regla-conclusion");
  const verTabla = elemento<HTMLElement>("ver-tabla");
  const cuerpoTabla = elemento<HTMLElement>("cuerpo-regla");
  const meta = elemento<HTMLElement>("cruce-meta");
  const sinDatos = elemento<HTMLElement>("vacio-resultado");
  const conDatos = elemento<HTMLElement>("cruce-con-datos");
  const llamada = elemento<HTMLElement>("llamada");
  const botonLlamada = elemento<HTMLButtonElement>("llamada-boton");
  const descripcion = elemento<HTMLElement>("llamada-descripcion");
  const globoLlamada = elemento<HTMLElement>("llamada-globo");
  const saltarLlamada = elemento<HTMLButtonElement>("saltar-llamada");
  const siguientes = elemento<HTMLElement>("llamada-siguientes");
  const nota = elemento<HTMLElement>("llamada-nota");
  const notaTexto = elemento<HTMLElement>("llamada-nota-texto");
  const nada = elemento<HTMLElement>("llamada-nada");
  const nadaTexto = elemento<HTMLElement>("llamada-nada-texto");
  const nadaEnlace = elemento<HTMLAnchorElement>("llamada-nada-sistema");
  const selloBajada = sello.querySelector<HTMLElement>(".sello-bajada");

  let ultima: EntradaDeLaVistaDeRegla | null = null;
  let pasoActual: PasoDeLaLlamada | null = null;
  let pararEntrada: (() => void) | null = null;
  let visible = false;
  let cierranAntes: number | null = null;
  let estadoAntes = "";
  let escenaAntes = "";
  let ultimoTalonEnfocado: number | null = null;
  let anchoDibujado = 0;

  // ------------------------------------------------------------ La llamada

  conConfirmacion(botonLlamada, {
    necesita: () => pasoActual?.confirmar !== undefined,
    textoConfirmar: () => pasoActual?.confirmar ?? "",
    aviso: () => pasoActual?.avisoDeConfirmar ?? "",
    accion: () => {
      if (pasoActual !== null) acciones.alPaso(pasoActual);
    },
    destino: acciones.destinoDeAvisos,
  });

  // El salto de teclado lleva el foco al botón de la llamada (la dirección no cambia).
  saltarLlamada.addEventListener("click", () => botonLlamada.focus());

  function pintarLlamada(l: LlamadaDeCruce | null, escena: Escena | undefined, compacta: boolean, ruta: Ruta = { vista: "cruce" }): void {
    llamada.hidden = l === null || l.actual === null;
    nada.hidden = l === null || l.nada === null;
    if (l?.nada != null) {
      // Con todo cerrado pero con líneas que quedan solo en el sistema, no dice «Nada pendiente»: dice qué queda y lleva a verlo (mismo número que el filtro «Solo en el sistema»).
      nadaTexto.textContent = l.nada.texto;
      nadaEnlace.hidden = !l.nada.quedanEnElSistema;
      nadaEnlace.href = hashDe(ruta, { ver: "sistema", fila: undefined, linea: undefined });
    }
    pasoActual = l?.actual ?? null;
    saltarLlamada.hidden = pasoActual === null;
    if (l === null || l.actual === null) return;
    const paso = l.actual;
    llamada.setAttribute("aria-label", l.nombre);
    descripcion.textContent = paso.descripcion;
    globoLlamada.textContent = l.etiqueta;
    // Un botón en confirmación no se pisa: su texto lo restablece `conConfirmacion` al salir.
    if (botonLlamada.dataset["confirmando"] === undefined) botonLlamada.textContent = paso.boton;
    botonLlamada.dataset["paso"] = paso.id;
    botonLlamada.dataset["accion"] = paso.accion;
    // «Después: 2. … · 3. …»: solo con la regla de 45 rem o más (regla 23). Los números van como cifra y punto, nunca «②».
    siguientes.hidden = compacta || l.despues.length === 0;
    siguientes.textContent = siguientes.hidden ? "" : `Después: ${l.despues.map((p) => `${p.numero}. ${p.breve}`).join(" · ")}`;
    const textoDeLaNota = paso.nota ?? notaDelRegistroCorregido(escena);
    nota.hidden = textoDeLaNota === null;
    notaTexto.textContent = textoDeLaNota ?? "";
  }

  // ------------------------------------------------------------ La regla

  function pintarEscala(regla: ReglaDeConciliacion, ancho: number): void {
    const div = divisionesDeLaEscala(regla.total, ancho, regla.cierran);
    figura.style.setProperty("--paso-marca", fraccion(div.pasoMarca));
    const numeros = [0, ...div.conNumero, regla.total];
    sincronizar(
      escala,
      numeros.map((n, i) => ({ n, extremo: i === 0 || i === numeros.length - 1 })),
      (x) => `n${x.n}`,
      () => {
        const s = document.createElement("span");
        s.className = "escala-numero";
        return s;
      },
      (s, x) => {
        s.textContent = String(x.n);
        s.style.setProperty("--pos", fraccion(regla.total === 0 ? 0 : x.n / regla.total));
      },
    );
    // La lectura del cursor: el único número en recuadro.
    let lectura = escala.querySelector<HTMLElement>(".escala-lectura");
    if (!lectura) {
      lectura = document.createElement("span");
      lectura.className = "escala-lectura";
      escala.appendChild(lectura);
    }
    lectura.textContent = String(regla.cierran);
    lectura.style.setProperty("--pos", fraccion(regla.medidaCierran));
  }

  function crearTramo(): HTMLElement {
    const a = document.createElement("a");
    a.className = "tramo";
    const placa = document.createElement("span");
    placa.className = "tramo-placa";
    placa.setAttribute("aria-hidden", "true");
    a.appendChild(placa);
    return a;
  }

  function pintarTramos(regla: ReglaDeConciliacion, ruta: Ruta): void {
    sincronizar(
      zona,
      regla.tramos,
      (t) => t.material,
      crearTramo,
      (a, t) => {
        a.setAttribute("href", hashDe(ruta, { ver: t.material, fila: undefined, linea: undefined }));
        a.setAttribute("aria-label", t.nombre);
        a.dataset["material"] = t.material;
        a.style.setProperty("--medida", fraccion(t.medida));
        a.querySelector(".tramo-placa")!.textContent = String(t.cantidad);
        if (ruta.ver === t.material) a.dataset["elegido"] = "";
        else delete a.dataset["elegido"];
      },
    );
  }

  function pintarLeyenda(regla: ReglaDeConciliacion, ruta: Ruta, compacta: boolean): void {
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
        a.setAttribute("href", hashDe(ruta, { ver: t.material, fila: undefined, linea: undefined }));
        a.dataset["material"] = t.material;
        // La línea corta va desde 45 rem; por debajo, los importes están en la mesa y en la tabla (regla 23).
        pintarItemDeLeyenda(a, { palabra: t.palabra, cantidad: t.cantidad, sustantivo: t.cantidad === 1 ? "factura." : "facturas.", linea: t.lineaCorta, mostrarLinea: !compacta, destino: "Ver en la mesa." });
        if (ruta.ver === t.material) a.dataset["elegido"] = "";
        else delete a.dataset["elegido"];
      },
    );
  }

  function crearTalon(): HTMLElement {
    const a = document.createElement("a");
    a.className = "talon";
    const cuerpo = document.createElement("span");
    cuerpo.className = "talon-cuerpo objeto";
    cuerpo.setAttribute("aria-hidden", "true");
    const globo = document.createElement("span");
    globo.className = "talon-globo";
    globo.setAttribute("aria-hidden", "true");
    // Los espacios entre las piezas no se ven (el cuerpo es flex), pero sin ellos el texto visible queda pegado («AN.º 12514») y no coincide con el nombre accesible (2.5.3).
    a.append(cuerpo, " ", globo);
    return a;
  }

  function pintarTalon(a: HTMLElement, t: TalonDeLaRegla, indice: number, ruta: Ruta): void {
    a.setAttribute("href", hashDe(ruta, { ver: ruta.ver, fila: t.numero, linea: undefined }));
    a.setAttribute("aria-label", t.nombre);
    a.dataset["material"] = t.material ?? "cierra";
    a.dataset["cierra"] = String(t.cierra);
    a.style.setProperty("--i", String(indice));
    const cuerpo = a.querySelector<HTMLElement>(".talon-cuerpo")!;
    cuerpo.replaceChildren();
    const sinQr = t.material === "sinqr";
    a.classList.toggle("talon-sinqr", sinQr);
    const pieza = (clase: string, texto: string): HTMLSpanElement => {
      const s = document.createElement("span");
      s.className = clase;
      s.textContent = texto;
      return s;
    };
    cuerpo.append(pieza("talon-letra", t.letra), " ", pieza("talon-numero", t.numeroCorto));
    // Solo el talón «sin QR» lleva un QR dibujado: tachado, porque ese es el dato.
    if (sinQr) cuerpo.appendChild(icono("sin-qr", "icono talon-qr"));
    if (t.dosVeces || t.aMano) {
      const placa = document.createElement("span");
      placa.className = "placa placa--aten";
      placa.textContent = t.dosVeces ? "×2" : "a mano";
      cuerpo.append(" ", placa);
    }
    a.querySelector(".talon-globo")!.textContent = String(t.numero);
  }

  function pintarRiel(regla: ReglaDeConciliacion, ruta: Ruta, ancho: number, compacta: boolean): void {
    const plan = planearTalones(regla.talones, { anchoPx: ancho, pasoPx: compacta ? PASO_DEL_TALON_CHICO_PX : PASO_DEL_TALON_GRANDE_PX });
    riel.dataset["modoTalones"] = plan.modo;
    const items: Array<{ tipo: "talon"; talon: TalonDeLaRegla; i: number } | { tipo: "mas"; n: number }> = plan.colgados.map((talon, i) => ({ tipo: "talon" as const, talon, i }));
    if (plan.masN > 0) items.push({ tipo: "mas", n: plan.masN });
    sincronizar(
      riel,
      items,
      (x) => (x.tipo === "mas" ? "mas" : `f${x.talon.id}`),
      (x) => {
        if (x.tipo === "talon") return crearTalon();
        const a = document.createElement("a");
        a.className = "talon-mas";
        return a;
      },
      (a, x) => {
        if (x.tipo === "talon") return pintarTalon(a, x.talon, x.i, ruta);
        const t = textoDelTalonMas(x.n);
        a.textContent = t.visible;
        a.setAttribute("aria-label", t.nombre);
        a.setAttribute("href", hashDe(ruta, { ver: "abiertas" satisfies VerDeCruce, fila: undefined, linea: undefined }));
      },
    );
    // Tabulación itinerante: el riel es UNA sola parada de Tab (14.6.4).
    const enlaces = Array.from(riel.children) as HTMLElement[];
    const idEnfocado = ultimoTalonEnfocado;
    let entrada = enlaces.findIndex((e) => e.dataset["clave"] === (idEnfocado === null ? "" : `f${idEnfocado}`));
    if (entrada === -1) entrada = 0;
    enlaces.forEach((e, i) => e.setAttribute("tabindex", i === entrada ? "0" : "-1"));
  }

  riel.addEventListener("keydown", (e) => {
    const enlaces = Array.from(riel.children).filter((h): h is HTMLElement => h instanceof HTMLElement);
    const actual = enlaces.findIndex((h) => h === document.activeElement);
    const destino = indiceTrasTecla(e.key, actual, enlaces.length);
    if (destino === null) return;
    e.preventDefault();
    enlaces.forEach((h, i) => h.setAttribute("tabindex", i === destino ? "0" : "-1"));
    enlaces[destino]?.focus();
  });
  riel.addEventListener("focusin", (e) => {
    const talon = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>("a[data-clave]") : null;
    const id = talon?.dataset["clave"]?.startsWith("f") ? Number(talon.dataset["clave"].slice(1)) : null;
    if (id !== null && Number.isFinite(id)) ultimoTalonEnfocado = id;
  });

  function pintarTabla(regla: ReglaDeConciliacion, filas: readonly Fila[]): void {
    const filasPorId = new Map(filas.map((f) => [f.id, f] as const));
    const grupos: Array<{ clave: string; palabra: string; ids: number[] }> = [
      { clave: "cierran", palabra: regla.cierran === 1 ? "Cierra" : "Cierran", ids: regla.talones.filter((t) => t.cierra).map((t) => t.id) },
      ...regla.tramos.map((t: TramoDeLaRegla) => ({ clave: t.material, palabra: t.palabra, ids: t.filas })),
    ].filter((g) => g.ids.length > 0);
    sincronizar(
      cuerpoTabla,
      grupos,
      (g) => g.clave,
      () => {
        const tr = document.createElement("tr");
        const th = document.createElement("th");
        th.scope = "row";
        tr.appendChild(th);
        for (let i = 0; i < 3; i++) tr.appendChild(document.createElement("td"));
        return tr;
      },
      (tr, g) => {
        const celdas = tr.children;
        const totales = totalesPorMoneda(g.ids.map((id) => filasPorId.get(id)).filter((f): f is Fila => f !== undefined));
        const monto = (moneda: string): string => {
          const t = totales.find((x) => x.moneda === moneda);
          return t === undefined ? "—" : formatearMonto(t.moneda, t.total);
        };
        const textos = [g.palabra, String(g.ids.length), monto("PES"), monto("DOL")];
        textos.forEach((texto, i) => {
          const celda = celdas.item(i);
          if (celda !== null) celda.textContent = texto;
        });
      },
    );
  }

  function pintarVacioDeLaRegla(regla: ReglaDeConciliacion, lineas: number | null): void {
    const sinRegistro = regla.estado === "sin-registro";
    const sinFacturas = regla.estado === "sin-facturas";
    vacio.hidden = !(sinRegistro || sinFacturas);
    vacioAcciones.replaceChildren();
    if (sinRegistro) {
      cota.textContent = regla.total === 1 ? "1 factura recibida" : `${regla.total} facturas recibidas`;
      vacioTitulo.textContent = VACIOS.cruceSinRegistro.titulo;
      vacioTexto.textContent = VACIOS.cruceSinRegistro.explicacion;
      const cargar = document.createElement("a");
      cargar.className = "boton";
      cargar.href = "#/carga";
      cargar.textContent = VACIOS.cruceSinRegistro.primario;
      cargar.addEventListener("click", () => acciones.cargarRegistro());
      const ejemplo = document.createElement("button");
      ejemplo.type = "button";
      ejemplo.className = "boton boton-secundario";
      ejemplo.id = "regla-vacio-ejemplo";
      ejemplo.textContent = VACIOS.cruceSinRegistro.secundario;
      ejemplo.addEventListener("click", () => acciones.registroDeEjemplo());
      vacioAcciones.append(cargar, ejemplo);
    } else if (sinFacturas) {
      cota.textContent = "";
      vacioTitulo.textContent = tituloDeCruceSinFacturas(lineas ?? 0);
      vacioTexto.textContent = VACIOS.cruceSinFacturas.explicacion;
      const cargar = document.createElement("a");
      cargar.className = "boton";
      cargar.href = "#/carga";
      cargar.textContent = VACIOS.cruceSinFacturas.primario;
      vacioAcciones.append(cargar);
    }
  }

  // ------------------------------------------------------------ Pintar todo

  function pintar(e: EntradaDeLaVistaDeRegla): void {
    ultima = e;
    const { regla, ruta } = e;
    sinDatos.hidden = e.hayDatos;
    conDatos.hidden = !e.hayDatos;
    meta.hidden = regla.meta === null;
    meta.textContent = regla.meta ?? "";
    if (!e.hayDatos) {
      pintarLlamada(null, ruta.escena, false);
      return;
    }

    const cruzado = regla.estado === "medida" || regla.estado === "conciliado";
    figura.dataset["estado"] = regla.estado;
    figura.dataset["escena"] = ruta.escena ?? "base";
    figura.style.setProperty("--n", String(regla.total));
    figura.style.setProperty("--cierran", fraccion(regla.medidaCierran));
    caja.hidden = !cruzado;
    escala.hidden = !cruzado;
    mordaza.hidden = !cruzado;
    leyenda.hidden = !cruzado || regla.noCierran === 0;
    riel.hidden = !cruzado;
    verTabla.hidden = !cruzado;
    sello.hidden = regla.estado !== "conciliado";
    // El sello habla de las facturas recibidas: si el sistema todavía trae líneas sin factura, dice «las recibidas» y no «todas».
    if (selloBajada !== null) selloBajada.textContent = e.llamada?.nada?.quedanEnElSistema === true ? "las recibidas cierran con el sistema" : "todas cierran con el sistema";
    conclusion.textContent = regla.conclusion;
    pintarVacioDeLaRegla(regla, e.lineasDelRegistro);
    if (!cruzado) {
      pintarLlamada(null, ruta.escena, false);
      return;
    }

    const ancho = caja.getBoundingClientRect().width;
    anchoDibujado = ancho;
    const compacta = ancho > 0 && ancho < COMPACTA_REM * remEnPx();
    if (compacta) figura.dataset["compacta"] = "";
    else delete figura.dataset["compacta"];

    cota.textContent = regla.cota ?? "";
    cota.hidden = regla.cota === null;
    const palabra = regla.mordaza;
    rotulo.replaceChildren();
    if (palabra !== null) {
      const a = document.createElement("span");
      a.className = "mordaza-palabra";
      a.textContent = palabra.rotulo;
      const b = document.createElement("span");
      b.className = "mordaza-de";
      b.textContent = palabra.de;
      rotulo.append(a, " ", b);
    }
    // Los tambores: la primera vez parten del total (la tapa cubre la zona y la mordaza ocupa toda la caja) y llegan a lo que cierra; después giran solo si la cifra cambió.
    const desde = cierranAntes ?? regla.total;
    rodarTambores(odometro, desde, regla.cierran);
    pintarTramos(regla, ruta);
    pintarEscala(regla, ancho);
    pintarLeyenda(regla, ruta, compacta);
    pintarRiel(regla, ruta, ancho, compacta);
    pintarTabla(regla, e.filas);
    pintarLlamada(e.llamada, ruta.escena, compacta, ruta);

    // Ganchos para la hoja de estilos (T11): avisa cuando la regla terminó de moverse.
    const cambio = cierranAntes !== null && (cierranAntes !== regla.cierran || estadoAntes !== regla.estado || escenaAntes !== (ruta.escena ?? ""));
    cierranAntes = regla.cierran;
    estadoAntes = regla.estado;
    escenaAntes = ruta.escena ?? "";
    if (cambio) window.setTimeout(() => figura.dispatchEvent(new CustomEvent("regla:movida")), quiereMenosMovimiento() ? 0 : DURACION_DE_LA_ESCENA_MS);
    if (visible && pararEntrada === null) pararEntrada = arrancarEntrada(lamina, "cruce");
  }

  function alMostrar(ahoraVisible: boolean): void {
    visible = ahoraVisible;
    if (!visible) {
      pararEntrada?.();
      pararEntrada = null;
      cierranAntes = null;
      return;
    }
    if (ultima !== null) pintar(ultima);
  }

  // El ancho de la regla cambia (rotar el celular, achicar la ventana): se vuelven a calcular la escala, los talones y la leyenda.
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (!visible || ultima === null) return;
      const ancho = caja.getBoundingClientRect().width;
      if (Math.abs(ancho - anchoDibujado) >= 1) pintar(ultima);
    }).observe(figura);
  }

  return { pintar, alMostrar, titulo: () => titulo };
}
