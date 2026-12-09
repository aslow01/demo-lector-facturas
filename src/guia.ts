// Guía «Cómo funciona» (FA-00, la especificación de la interfaz, 14.10.1): comportamiento. Desde «Pie de rey» la guía es una lámina más (ya no es una ventana flotante, no tiene globo, modos ni pasos
// de a uno): los cuatro pasos se ven a la vez y lo único que hace falta acá es el patrón de pestañas de ARIA («Pasos» y «Preguntas frecuentes», con flechas, Inicio y Fin) y los
// enlaces internos que llevan a algo plegado (`data-ir`). NUNCA se abre sola: la abre quien navega a `#/como-funciona`. El contenido está escrito en `index.html`.

import { indiceDePestana } from "./guia-estado.ts";
import { irA } from "./navegacion.ts";

export function iniciarGuia(): void {
  const guia = document.getElementById("guia");
  if (guia === null) return;
  const pestanas = [document.getElementById("guia-tab-pasos"), document.getElementById("guia-tab-preguntas")];
  const paneles = [document.getElementById("guia-panel-pasos"), document.getElementById("guia-panel-preguntas")];

  function seleccionar(i: number, moverFoco: boolean): void {
    pestanas.forEach((tab, k) => {
      if (!tab) return;
      tab.setAttribute("aria-selected", String(k === i));
      tab.tabIndex = k === i ? 0 : -1;
    });
    paneles.forEach((panel, k) => {
      if (panel) panel.hidden = k !== i;
    });
    if (moverFoco) pestanas[i]?.focus();
  }

  pestanas.forEach((tab, i) => {
    tab?.addEventListener("click", () => seleccionar(i, false));
    tab?.addEventListener("keydown", (e) => {
      const nueva = indiceDePestana(i, e.key, pestanas.length);
      if (nueva === null) return;
      e.preventDefault();
      seleccionar(nueva, true);
    });
  });

  // Enlaces internos de las preguntas (por ejemplo, «Ver el detalle» del formato del CSV): llevan a Carga, abren lo plegado y mueven el foco hasta allí.
  for (const enlace of guia.querySelectorAll<HTMLElement>("[data-ir]")) {
    enlace.addEventListener("click", (e) => {
      e.preventDefault();
      const destino = document.getElementById(enlace.dataset.ir ?? "");
      if (!destino) return;
      if (destino instanceof HTMLDetailsElement) destino.open = true;
      irA(destino instanceof HTMLDetailsElement ? (destino.querySelector<HTMLElement>("summary") ?? destino) : destino);
    });
  }

  seleccionar(0, false);
}
