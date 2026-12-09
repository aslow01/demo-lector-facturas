// Búsqueda de la Planilla (`?q=`, la especificación de la interfaz, 14.10.4): por número, CUIT o importe. Función pura. El texto llega acotado a 60 caracteres y sin caracteres de control (lo sanea el
// enrutador), pero igual se trata como hostil: nunca se arma una expresión regular con él ni se lo inserta como HTML.

import { formatearImporte, formatearNumeroCmp } from "./comprobante.ts";
import type { Fila } from "./planilla.ts";

function sinAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

/**
 * `true` si la fila coincide con la búsqueda. Una búsqueda vacía coincide con todo. Se compara:
 *  - el número del comprobante («0003-00001245», o solo «1245» o «3-1245»);
 *  - el CUIT del emisor (con o sin guiones: «30-99000101-0» o «99000101»);
 *  - el importe («45.200,00», «45200» o «45200,00»).
 */
export function coincideConLaBusqueda(fila: Fila, consulta: string): boolean {
  const q = sinAcentos(consulta).trim();
  if (q === "") return true;
  const d = fila.datos;
  const numero = formatearNumeroCmp(d.ptoVta, d.nroCmp);
  const importe = d.importe === null ? "" : formatearImporte(d.importe);
  const textos = [numero, importe, importe.replace(/\./g, ""), d.cuit, fila.origen].map(sinAcentos);
  if (textos.some((t) => t.includes(q))) return true;
  // «punto de venta - número» escrito corto («3-1245»): se comparan como números, sin ceros a la izquierda.
  const corto = /^(\d{1,4})[-\s]+(\d{1,8})$/.exec(q);
  if (corto && d.ptoVta === Number(corto[1]) && d.nroCmp === Number(corto[2])) return true;
  // Escrita con otros separadores («30 99000101 0», «3-1245»): se comparan los dígitos de cada dato.
  const digitos = soloDigitos(q);
  if (digitos.length < 2 || !/^[\d\s.,-]+$/.test(q)) return false;
  if (soloDigitos(d.cuit).includes(digitos)) return true;
  if (d.ptoVta !== null && d.nroCmp !== null) {
    const completo = `${String(d.ptoVta).padStart(4, "0")}${String(d.nroCmp).padStart(8, "0")}`;
    if (completo.includes(digitos) || String(d.nroCmp).includes(digitos)) return true;
  }
  return soloDigitos(importe).includes(digitos);
}

/** Las filas que coinciden, en su orden. Con búsqueda vacía, todas. */
export function buscarEnLaPlanilla(filas: readonly Fila[], consulta: string): Fila[] {
  return filas.filter((f) => coincideConLaBusqueda(f, consulta));
}
