// Cómo se busca el QR en las páginas de un PDF. Funciones puras, sin DOM: quien llama dice cómo dibujar y analizar una página.

/** Páginas que se revisan de cada PDF; las demás se ignoran. */
export const PAGINAS_MAXIMAS = 3;
/** Escala normal de dibujo (1 = 72 puntos por pulgada): alcanza para un QR de 2,5 cm en adelante. */
export const ESCALA_PDF = 2;
/**
 * Escalas de los repasos siguientes, solo si en todo el archivo no apareció ningún QR: leen los QR chicos (2 cm y menos).
 * Son dos porque dibujar la página no es una reducción limpia: a una escala el mismo QR se lee y a otra, casi igual, no
 * (medido con los PDF de prueba: el de 2 cm se lee a 2,5 y 3 pero no a 3,56; el de 1,5 cm, al revés). La última queda frenada por el lado máximo.
 */
export const ESCALAS_PDF_REINTENTO: readonly number[] = [3, 4];
/** Todas, en el orden en que se prueban. */
export const ESCALAS_PDF: readonly number[] = [ESCALA_PDF, ...ESCALAS_PDF_REINTENTO];

/** La escala pedida, pero sin que el lado mayor de la página dibujada pase de `ladoMaximoPx`. */
export function escalaEfectiva(ancho: number, alto: number, escala: number, ladoMaximoPx: number): number {
  const mayor = Math.max(ancho, alto);
  return mayor > 0 ? Math.min(escala, ladoMaximoPx / mayor) : escala;
}

/**
 * Busca QR en las primeras páginas (`paginas` ya viene recortado al máximo) con `buscar(pagina, escala)`.
 * Primero a escala normal. Si en todo el archivo no apareció ninguno, repasa a escalas mayores: el caso común (hay QR) no
 * paga el doble, y el QR chico, que a escala normal queda con menos de 2 píxeles por módulo, se alcanza a leer.
 */
export async function buscarEnPaginas(paginas: number, buscar: (pagina: number, escala: number) => Promise<string | null>): Promise<string[]> {
  for (const escala of ESCALAS_PDF) {
    const textos: string[] = [];
    for (let n = 1; n <= paginas; n++) {
      const texto = await buscar(n, escala);
      if (texto !== null && !textos.includes(texto)) textos.push(texto);
    }
    if (textos.length > 0) return textos;
  }
  return [];
}

/** Lo que se le dice a la persona cuando no hay QR. `paginasDelArchivo` es 1 para una imagen. */
export function mensajeSinQrEnArchivo(paginasDelArchivo: number): string {
  const base = "No se encontró ningún QR en el archivo.";
  const consejo = "Si es una foto o un escaneo, pruebe con más resolución (150 ppp o más) o con el PDF original del comprobante.";
  if (paginasDelArchivo <= PAGINAS_MAXIMAS) return `${base} ${consejo}`;
  return `${base} El PDF tiene ${paginasDelArchivo} páginas y solo se revisan las ${PAGINAS_MAXIMAS} primeras. ${consejo}`;
}
