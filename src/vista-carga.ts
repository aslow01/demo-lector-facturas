// Carga (FA-01, la especificación de la interfaz, 14.10.2): la lectora (qué lee la aplicación del QR de la factura elegida), el fichero de miniaturas y el registro como papel continuo. Marcado accesible y SIN
// estilo. Las zonas de carga, el progreso y los mensajes ya existían y siguen en `main.ts`. Todo lo que viene de un archivo entra con `textContent`.

import { formatearFecha, formatearMonto, formatearNumeroCmp, nombreTipo, conMiles } from "./comprobante.ts";
import type { Registro } from "./conciliacion.ts";
import { formatearCuit } from "./cuit.ts";
import { elemento, hijo } from "./dom.ts";
import { construirHash } from "./enrutador.ts";
import { estadoFila, type Fila } from "./planilla.ts";
import { sincronizar } from "./sincronizar.ts";
import { indiceDeEntrada, indiceTrasTecla } from "./sistema/teclado.ts";
import { VACIOS, lineasQueNoSeListan, notaDelPapel, textoDeLaLectoraSinQr } from "./textos-marco.ts";
import { tituloComprobante } from "./vista.ts";

/** Cuántas miniaturas se ven; con más, las primeras (una menos) y «y N más · ver la planilla». */
export const MAXIMO_DE_MINIATURAS = 24;
/** Cuántos renglones del registro se ven en el papel continuo. */
export const RENGLONES_DEL_PAPEL = 8;

export interface EntradaDeLaVistaDeCarga {
  filas: readonly Fila[];
  /** La factura que muestra la lectora (`?fila=N`, posición desde 1); `null` = la última. */
  elegida: number | null;
  registros: readonly Registro[] | null;
  hoy: Date;
}

export interface VistaDeCarga {
  pintar(e: EntradaDeLaVistaDeCarga): void;
}

export interface AccionesDeLaCarga {
  /** Elegir una miniatura (Enter o clic): la lectora la muestra y la dirección lo dice (`?fila=N`). */
  elegir(numero: number): void;
  /** «Ver el cruce». */
  verElCruce(): void;
}

export function crearVistaDeCarga(acciones: AccionesDeLaCarga): VistaDeCarga {
  const datos = elemento<HTMLElement>("lectora-datos");
  const estado = elemento<HTMLElement>("lectora-estado");
  const fichero = elemento<HTMLElement>("fichero");
  const papel = elemento<HTMLElement>("papel-continuo");
  const listaPapel = elemento<HTMLElement>("papel-continuo-lista");
  const restoPapel = elemento<HTMLElement>("papel-continuo-resto");
  const verCruce = elemento<HTMLButtonElement>("ver-cruce");
  const motivo = elemento<HTMLElement>("ver-cruce-motivo");
  let ultimaEnfocada: number | null = null;

  verCruce.addEventListener("click", () => acciones.verElCruce());

  function dato(campo: string, texto: string): void {
    const dd = datos.querySelector<HTMLElement>(`[data-campo="${campo}"] dd`);
    if (dd) dd.textContent = texto === "" ? "—" : texto;
  }

  function pintarLectora(fila: Fila | undefined, numero: number, hoy: Date): void {
    if (fila === undefined) {
      for (const campo of ["tipo", "ptoVta", "nroCmp", "fecha", "cuit", "importe", "codAut"]) dato(campo, "");
      estado.textContent = VACIOS.cargaVacia.titulo;
      estado.dataset["tono"] = "neutro";
      return;
    }
    const d = fila.datos;
    const moneda = d.moneda === "" ? "PES" : d.moneda;
    dato("tipo", nombreTipo(d.tipoCmp));
    dato("ptoVta", d.ptoVta === null ? "" : String(d.ptoVta).padStart(4, "0"));
    dato("nroCmp", d.nroCmp === null ? "" : String(d.nroCmp).padStart(8, "0"));
    dato("fecha", formatearFecha(d.fecha));
    dato("cuit", formatearCuit(d.cuit));
    dato("importe", d.importe === null ? "" : formatearMonto(moneda, d.importe));
    dato("codAut", d.codAut);
    const { estado: lectura, motivos } = estadoFila(fila, hoy);
    if (!fila.conQr) {
      estado.textContent = textoDeLaLectoraSinQr(numero, fila.nota);
      estado.dataset["tono"] = "diferencia";
    } else if (lectura === "revisar") {
      estado.textContent = `Factura ${numero}: ${motivos[0] ?? "hay datos para revisar"}`;
      estado.dataset["tono"] = "revisar";
    } else {
      estado.textContent = `Factura ${numero}: QR leído sin observaciones`;
      estado.dataset["tono"] = "ok";
    }
  }

  function pintarFichero(filas: readonly Fila[], elegida: number): void {
    fichero.hidden = filas.length === 0;
    const visibles = filas.length > MAXIMO_DE_MINIATURAS ? filas.slice(0, MAXIMO_DE_MINIATURAS - 1) : filas;
    const items: Array<{ tipo: "factura"; fila: Fila; numero: number } | { tipo: "mas"; n: number }> = visibles.map((fila, i) => ({ tipo: "factura" as const, fila, numero: i + 1 }));
    if (filas.length > visibles.length) items.push({ tipo: "mas", n: filas.length - visibles.length });
    const lis = sincronizar(
      fichero,
      items,
      (x) => (x.tipo === "mas" ? "mas" : `f${x.fila.id}`),
      (x) => {
        const li = document.createElement("li");
        if (x.tipo === "factura") {
          const b = hijo(li, "button", "miniatura");
          b.type = "button";
          b.addEventListener("click", () => acciones.elegir(Number(b.dataset["numero"])));
          b.addEventListener("focus", () => (ultimaEnfocada = Number(b.dataset["numero"])));
        } else hijo(li, "a", "miniatura-mas");
        return li;
      },
      (li, x) => {
        if (x.tipo === "mas") {
          const a = li.querySelector<HTMLAnchorElement>("a")!;
          a.href = construirHash({ vista: "planilla" });
          a.textContent = `y ${conMiles(x.n)} más · ver la planilla`;
          return;
        }
        const b = li.querySelector<HTMLButtonElement>("button")!;
        b.dataset["numero"] = String(x.numero);
        b.textContent = String(x.numero);
        b.setAttribute("aria-label", `Factura ${x.numero}: ${tituloComprobante(x.fila)}${x.fila.conQr ? "" : ", sin QR"}. Mostrar en la lectora.`);
        if (x.numero === elegida) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
        if (!x.fila.conQr) b.dataset["marca"] = "sin-qr";
        else if (estadoFila(x.fila).estado === "revisar") b.dataset["marca"] = "revisar";
        else delete b.dataset["marca"];
      },
    );
    // Una sola parada de Tab con flechas, Inicio y Fin (como el riel de la regla).
    const botones = lis.map((li) => li.firstElementChild as HTMLElement);
    const entrada = indiceDeEntrada(botones.map(() => false), ultimaEnfocada === null ? null : botones.findIndex((b) => b.dataset["numero"] === String(ultimaEnfocada)) );
    botones.forEach((b, i) => b.setAttribute("tabindex", i === (entrada ?? 0) ? "0" : "-1"));
  }

  fichero.addEventListener("keydown", (e) => {
    const botones = Array.from(fichero.querySelectorAll<HTMLElement>("button, a"));
    const actual = botones.findIndex((b) => b === document.activeElement);
    const destino = indiceTrasTecla(e.key, actual, botones.length);
    if (destino === null) return;
    e.preventDefault();
    botones.forEach((b, i) => b.setAttribute("tabindex", i === destino ? "0" : "-1"));
    botones[destino]?.focus();
  });

  function pintarPapel(registros: readonly Registro[] | null): void {
    papel.hidden = registros === null || registros.length === 0;
    if (registros === null) return;
    const primeros = registros.slice(0, RENGLONES_DEL_PAPEL);
    sincronizar(
      listaPapel,
      primeros,
      (r) => `l${r.linea}`,
      () => document.createElement("li"),
      (li, r) => {
        li.textContent = "";
        hijo(li, "span", "renglon-linea", `línea ${r.linea}`);
        hijo(li, "span", "codigo", ` ${formatearCuit(r.cuit)}`);
        hijo(li, "span", undefined, ` ${nombreTipo(r.tipoCmp)} ${formatearNumeroCmp(r.ptoVta, r.nroCmp)}`);
        hijo(li, "span", "num", ` ${formatearMonto("PES", r.importe)}`);
      },
    );
    // Las líneas que repiten una clave (o están vacías) no se listan: se dice cuáles, para que el salto de la 7 a la 9 no parezca un error.
    const nota = notaDelPapel(lineasQueNoSeListan(primeros.map((r) => r.linea)), registros.length - primeros.length);
    restoPapel.hidden = nota === "";
    restoPapel.textContent = nota;
  }

  return {
    pintar(e) {
      const total = e.filas.length;
      const numero = e.elegida !== null && e.elegida >= 1 && e.elegida <= total ? e.elegida : total;
      pintarLectora(total === 0 ? undefined : e.filas[numero - 1], numero, e.hoy);
      pintarFichero(e.filas, numero);
      pintarPapel(e.registros);
      verCruce.disabled = total === 0;
      motivo.hidden = total > 0;
      motivo.textContent = total > 0 ? "" : VACIOS.cargaVacia.verElCruceDeshabilitado;
    },
  };
}
