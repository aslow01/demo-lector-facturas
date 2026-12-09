// Movimiento entre láminas (la especificación de la interfaz, 14.11.1). Presentación pura: no decide nada de la navegación. Adaptado de la flota (su `componentes/movimiento.ts`) sin Svelte ni patente que viaja.
//
//  - `cambiarDeLamina(aplicar)` corre el cambio de vista dentro de `document.startViewTransition`: la lámina vieja sale en 110 ms y la nueva entra subiendo 10 px en 230 ms (CSS de
//    `sistema/base.css`: `.con-transicion main`, `main.entra`). Cambiar solo un filtro, el orden o una búsqueda (misma lámina) NO pasa por acá: es instantáneo.
//  - Sin `startViewTransition`, o en un WebKit que no es Chromium, entra una animación CSS equivalente (`main.entra`). Con `prefers-reduced-motion: reduce` o con «Sin
//    animaciones» (`data-movimiento="quieto"`), o con un diálogo abierto, el cambio es inmediato.
//  - `esperarTransicion` dice cuándo termina la transición en curso: la entrada de una vista (`entrada.ts`) la espera antes de soltar su coreografía.
//  - El elemento que se anima es el `<main>` de la página (lo que espera `sistema/base.css`: `.con-transicion main`, `main.entra`); este módulo no pide ningún `id`.
const CLASE_EN_TRANSICION = "con-transicion";
const CLASE_DE_ENTRADA = "entra";

/** «Menos movimiento»: lo pide el sistema (`prefers-reduced-motion: reduce`) o la persona con «Sin animaciones» (`data-movimiento="quieto"` en <html>, lo pone `preferencias.ts`). */
export function quiereMenosMovimiento(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.movimiento === "quieto";
}

/** La transición entre láminas que está corriendo ahora (`null` si no hay ninguna). */
let transicionEnCurso: Promise<void> | null = null;

/** Se cumple cuando no hay ninguna transición en curso (enseguida, si no hay). Una transición saltada o rota cuenta como terminada. */
export function esperarTransicion(): Promise<void> {
  return transicionEnCurso ?? Promise.resolve();
}

/**
 * ¿Es un WebKit que no es Chromium (Safari, o cualquier navegador de iPhone, que por dentro es Safari)? Ahí NO se usa `startViewTransition`: en el WebKit 26.5 de Playwright
 * la página de la flota tira abajo el renderizador al navegar con la transición. Se prefiere la animación CSS de respaldo, que anda en todos lados. Chrome, Edge y Opera dicen
 * «Chrome/»; los de iPhone dicen «CriOS/», «FxiOS/», «EdgiOS/» u «OPiOS/»; Safari dice «AppleWebKit» sin «Chrome/». Firefox no dice «AppleWebKit». Si el agente no dice nada, el
 * fabricante «Apple» lo delata.
 */
export function esWebKitSinChromium(navegador: { userAgent: string; vendor?: string }): boolean {
  const ua = navegador.userAgent;
  if (/\b(CriOS|FxiOS|EdgiOS|OPiOS)\//.test(ua)) return true;
  if (/\b(Chrome|Chromium)\//.test(ua)) return false;
  return /AppleWebKit/.test(ua) || (navegador.vendor ?? "").startsWith("Apple");
}

function puedeUsarTransiciones(): boolean {
  return "startViewTransition" in document && !esWebKitSinChromium(navigator);
}

/** Lo más que se espera a que avise `animationend` de la entrada con CSS (dura 230 ms): si nunca llega (pestaña oculta, animación sin efecto), la espera se suelta igual. */
const TOPE_DE_LA_ENTRADA_CON_CSS_MS = 600;
let terminarEntradaConCss: (() => void) | null = null;

function alTerminarLaEntrada(e: AnimationEvent): void {
  if (e.target !== e.currentTarget || !(e.currentTarget instanceof HTMLElement)) return;
  e.currentTarget.classList.remove(CLASE_DE_ENTRADA);
  terminarEntradaConCss?.();
}

/** Para navegadores sin View Transitions: la lámina nueva entra con la misma subida corta. */
function entradaConCss(aplicar: () => void): void {
  aplicar();
  terminarEntradaConCss?.();
  const terminada = new Promise<void>((listo) => {
    terminarEntradaConCss = listo;
    setTimeout(listo, TOPE_DE_LA_ENTRADA_CON_CSS_MS);
  });
  transicionEnCurso = terminada;
  void terminada.then(() => {
    if (transicionEnCurso === terminada) transicionEnCurso = null;
  });
  const principal = document.querySelector<HTMLElement>("main");
  if (principal === null) return terminarEntradaConCss?.();
  principal.addEventListener("animationend", alTerminarLaEntrada);
  principal.classList.remove(CLASE_DE_ENTRADA);
  void principal.offsetWidth; // reinicia la animación si todavía estaba en curso
  principal.classList.add(CLASE_DE_ENTRADA);
}

function conTransicion(aplicar: () => void): void {
  document.documentElement.classList.add(CLASE_EN_TRANSICION);
  const transicion = document.startViewTransition(() => {
    aplicar();
  });
  // Una transición saltada (pestaña oculta, otra que llega encima) rechaza `ready`: no es un error de la aplicación. En cambio, si `updateCallbackDone` rechaza es porque falló
  // `aplicar` (el cambio de estado): eso sí se informa, no se traga.
  transicion.ready.catch(() => {});
  transicion.updateCallbackDone.catch((error: unknown) => console.error(error));
  // `terminada` se cumple siempre (también si la transición se salta o se rompe): quien espera no se queda colgado.
  const terminada = transicion.finished.then(
    () => undefined,
    () => undefined,
  );
  transicionEnCurso = terminada;
  const limpiar = (): void => {
    // Si otra transición llegó encima, la clase es de ella: la que termina no se la saca mientras corre.
    if (transicionEnCurso !== terminada) return;
    document.documentElement.classList.remove(CLASE_EN_TRANSICION);
    transicionEnCurso = null;
  };
  void transicion.finished.then(limpiar, limpiar);
}

/**
 * Hace el cambio de una lámina a otra (`aplicar` muestra la nueva) con el movimiento que corresponda. Sin movimiento o con un diálogo abierto, `aplicar` corre enseguida y sin nada
 * más. Quien llama decide SI hay cambio de lámina: un filtro, el orden, la búsqueda o el umbral no llaman a esto.
 */
export function cambiarDeLamina(aplicar: () => void): void {
  if (quiereMenosMovimiento() || document.querySelector("dialog[open]") !== null) return aplicar();
  if (!puedeUsarTransiciones()) return entradaConCss(aplicar);
  conTransicion(aplicar);
}
