// Navegación interna hacia algo que puede estar escondido. Desde «Pie de rey» las ventanas ya no se pliegan (las fichas están siempre abiertas): lo que queda escondido es una lámina
// que no es la actual (la muestra el enrutador, `marco.ts`) o un `details` cerrado. Esta es la regla única de «abrir lo necesario antes de llevar el foco».

/** Los ids de un `aria-controls` (separados por espacios), sin vacíos ni repetidos. */
export function idsControlados(valor: string | null): string[] {
  return [...new Set((valor ?? "").split(/\s+/).filter((id) => id !== ""))];
}

let mostrarLamina: ((vista: string) => void) | null = null;

/** El enrutador se registra acá para que cualquier navegación interna pueda pedir «mostrame esa lámina». */
export function alNecesitarLamina(mostrar: (vista: string) => void): void {
  mostrarLamina = mostrar;
}

/**
 * Si `destino` está en una lámina que no se ve, la muestra; y abre cada `details` cerrado que lo contiene (salvo el suyo propio si `destino` es su `summary`). Devuelve `true` si cambió algo.
 * El foco no se toca acá: lo mueve quien navega.
 */
export function desplegarSiHaceFalta(destino: Element): boolean {
  let cambio = false;
  const lamina = destino.closest<HTMLElement>(".lamina[data-vista]");
  if (lamina?.hidden && mostrarLamina !== null && lamina.dataset.vista !== undefined) {
    mostrarLamina(lamina.dataset.vista);
    cambio = true;
  }
  // Un `summary` está dentro de su propio `details`: ese no se abre (el foco va al resumen, que es lo que se ve cerrado).
  let detalles = destino.tagName === "SUMMARY" ? (destino.parentElement?.parentElement?.closest("details") ?? null) : destino.closest("details");
  while (detalles) {
    if (!detalles.open) {
      detalles.open = true;
      cambio = true;
    }
    detalles = detalles.parentElement?.closest("details") ?? null;
  }
  return cambio;
}
