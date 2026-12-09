// Tambores de la cifra monumental de Cruce (la especificación de la interfaz, 14.6.1 y 14.11). Puro: dice, dígito por dígito, de qué número a qué número gira cada tambor. La vista (`vista-regla.ts`) pone
// `--desde` y `--d` en cada `.tambor` y la hoja de estilos (T11) hace girar la columna de 0 a 9. Un tambor de más (las decenas o las centenas de un número que se achicó) se pliega:
// nunca se ve «02».

export interface DigitoDelTambor {
  /** El dígito del que parte (0 a 9). */
  desde: number;
  /** El dígito al que llega (0 a 9). */
  hasta: number;
  /** `true` si, al llegar, este tambor es un cero a la izquierda: se pliega (ancho cero). */
  plegado: boolean;
}

function digitosDe(n: number, cantidad: number): number[] {
  const texto = String(Math.max(0, Math.trunc(n))).padStart(cantidad, "0");
  return Array.from(texto, Number);
}

/**
 * Los tambores para pasar de `desde` a `hasta` (enteros no negativos). Hay tantos como dígitos tiene el mayor de los dos; los de la izquierda que valen cero al llegar se pliegan, salvo el
 * último, que siempre se ve («0» es un número). Sin movimiento, la vista llama con `desde === hasta`.
 */
export function tambores(desde: number, hasta: number): DigitoDelTambor[] {
  const largo = Math.max(String(Math.max(0, Math.trunc(desde))).length, String(Math.max(0, Math.trunc(hasta))).length);
  const de = digitosDe(desde, largo);
  const a = digitosDe(hasta, largo);
  const primeroConValor = a.findIndex((d) => d !== 0);
  const ultimo = largo - 1;
  return a.map((d, i) => ({
    desde: de[i] ?? 0,
    hasta: d,
    plegado: i < (primeroConValor === -1 ? ultimo : primeroConValor) && i < ultimo,
  }));
}
