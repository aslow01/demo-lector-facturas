// Confirmación en dos pasos: el primer clic cambia el texto y marca `data-confirmando` (la maquetación lo pinta como «peligro»); el segundo ejecuta. **No vence por tiempo** (A2: un cambio
// automático que nadie pidió sorprende a quien lee despacio o usa un lector de pantalla). Se restablece con Esc, al salir del botón, al pasar el foco a otro elemento o al tocar fuera, y
// entonces limpia su mensaje. La usan «Quitar fila», «Vaciar planilla», «Reiniciar los datos», los ejemplos que reemplazan datos propios y «Quitar las copias» de la llamada.
// Estaba en `main.ts`; se sacó a su propio archivo para que el marco y las vistas la compartan sin importarse entre sí.

import { confirmacionPermitida } from "./confirmacion.ts";
import { pintarMensaje } from "./dom.ts";

export interface OpcionesDeConfirmacion {
  necesita: () => boolean;
  /** El texto del segundo paso y el aviso: una función cuando dependen de lo que el botón haga en ese momento (la llamada cambia de paso). */
  textoConfirmar: string | (() => string);
  aviso: string | (() => string);
  accion: () => void;
  /** Dónde se escribe el aviso (una región de estado). */
  destino: HTMLElement;
}

export function conConfirmacion(boton: HTMLButtonElement, opciones: OpcionesDeConfirmacion): void {
  const destino = opciones.destino;
  // El contenido del botón se vuelve a poner tal cual estaba al restablecerse, aunque su texto lo haya cambiado otra parte (la llamada cambia el texto de su botón según el paso).
  let original: Node[] = Array.from(boton.childNodes).map((n) => n.cloneNode(true));
  let confirmando = false;
  let pedidaEn = 0;
  let avisoActual = "";
  const valor = (v: string | (() => string)): string => (typeof v === "function" ? v() : v);
  const salioDelBoton = (e: Event): void => {
    if (!(e.target instanceof Node) || !boton.contains(e.target)) restablecer(true);
  };
  function restablecer(limpiarMensaje: boolean): void {
    if (!confirmando) return;
    confirmando = false;
    document.removeEventListener("focusin", salioDelBoton);
    document.removeEventListener("pointerdown", salioDelBoton);
    boton.replaceChildren(...original.map((n) => n.cloneNode(true)));
    boton.removeAttribute("data-confirmando");
    // Solo se borra el mensaje propio: si ya apareció otro, no se pisa.
    if (limpiarMensaje && destino.textContent === avisoActual) pintarMensaje(destino, "", "info");
  }
  boton.addEventListener("click", () => {
    // QA M1: un doble clic (o Enter dos veces) no es una confirmación: el segundo clic pegado al primero se ignora.
    if (confirmando && !confirmacionPermitida(pedidaEn, performance.now())) return;
    if (!confirmando && opciones.necesita()) {
      original = Array.from(boton.childNodes).map((n) => n.cloneNode(true));
      confirmando = true;
      pedidaEn = performance.now();
      avisoActual = valor(opciones.aviso);
      boton.textContent = valor(opciones.textoConfirmar);
      boton.dataset.confirmando = "true";
      pintarMensaje(destino, avisoActual, "aviso");
      document.addEventListener("focusin", salioDelBoton);
      document.addEventListener("pointerdown", salioDelBoton);
      return;
    }
    restablecer(false);
    opciones.accion();
  });
  boton.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !confirmando) return;
    e.preventDefault();
    e.stopPropagation(); // el primer Esc solo cancela la confirmación; no cierra además el panel de edición
    restablecer(true);
  });
  boton.addEventListener("blur", () => restablecer(true));
}
