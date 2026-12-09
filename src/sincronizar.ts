// Sincroniza los hijos de un contenedor con una lista de datos SIN rehacerlos: los que ya existen se reutilizan y se actualizan en su lugar. Importa para la regla (14.11.2): cuando un paso
// cambia la medida, el tramo es el mismo elemento y la hoja de estilos lo mueve con una transición; si se lo rehiciera, saltaría. Lo que viene de un archivo entra siempre con `textContent`.

/** Reordena, crea y quita los hijos de `padre` para que haya uno por cada dato, en su orden. La identidad de cada hijo es `data-clave`. */
export function sincronizar<T>(
  padre: HTMLElement,
  datos: readonly T[],
  clave: (dato: T) => string,
  crear: (dato: T) => HTMLElement,
  actualizar: (elemento: HTMLElement, dato: T) => void,
): HTMLElement[] {
  const existentes = new Map<string, HTMLElement>();
  for (const hijo of Array.from(padre.children)) {
    if (hijo instanceof HTMLElement && hijo.dataset["clave"] !== undefined) existentes.set(hijo.dataset["clave"], hijo);
    else hijo.remove();
  }
  const orden: HTMLElement[] = [];
  for (const dato of datos) {
    const k = clave(dato);
    let elemento = existentes.get(k);
    if (elemento !== undefined) existentes.delete(k);
    else {
      elemento = crear(dato);
      elemento.dataset["clave"] = k;
    }
    actualizar(elemento, dato);
    orden.push(elemento);
  }
  for (const sobrante of existentes.values()) sobrante.remove();
  orden.forEach((elemento, i) => {
    if (padre.children[i] !== elemento) padre.insertBefore(elemento, padre.children[i] ?? null);
  });
  return orden;
}
