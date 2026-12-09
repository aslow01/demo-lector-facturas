// Un renglón de la leyenda de una regla (la especificación de la interfaz, 14.6.3 y 14.9.1): muestra de trama, palabra, cantidad y línea corta. Su nombre accesible NO es un `aria-label` aparte: sale de este mismo
// contenido más unas palabras solo para lectores («facturas», «Ver en la mesa»), así empieza siempre con lo que se ve y lo contiene entero (WCAG 2.5.3, «etiqueta en el nombre»). Un `aria-label`
// con otra redacción («Falta cargar: 2 facturas, $ 6.120,00…») no contenía el texto visible («Falta cargar 2 $ 6.120,00») y axe lo marca.

export interface ContenidoDeLaLeyenda {
  palabra: string;
  cantidad: number;
  /** Lo que se cuenta, solo para lectores: «facturas». */
  sustantivo: string;
  /** La línea corta (importes, «Copia de la 1…»); vacía si no hay. */
  linea: string;
  /** Con la regla compacta la línea corta no se ve (los importes están en la mesa y en «Ver los datos en una tabla»). */
  mostrarLinea: boolean;
  /** Solo para lectores, al final: «Ver en la mesa.». */
  destino: string;
}

function span(clase: string, texto: string): HTMLSpanElement {
  const s = document.createElement("span");
  s.className = clase;
  s.textContent = texto;
  return s;
}

/** Escribe el contenido del enlace de un renglón de leyenda. Reemplaza lo que hubiera. */
export function pintarItemDeLeyenda(a: HTMLElement, c: ContenidoDeLaLeyenda): void {
  const muestra = document.createElement("span");
  muestra.className = "muestra-trama";
  muestra.setAttribute("aria-hidden", "true");
  const partes: Node[] = [muestra, span("leyenda-palabra", c.palabra), document.createTextNode(" "), span("leyenda-cantidad", String(c.cantidad))];
  partes.push(span("solo-lectores", ` ${c.sustantivo}`));
  if (c.mostrarLinea && c.linea !== "") partes.push(document.createTextNode(" "), span("leyenda-linea", c.linea));
  partes.push(span("solo-lectores", ` ${c.destino}`));
  a.replaceChildren(...partes);
  a.removeAttribute("aria-label");
}
