// Tipos de `prohibidos.mjs` (para que los tests en TypeScript lo importen con `strict`).
/** Un término ya normalizado y partido en palabras (`["quentaro", "brisa", "norte"]`). */
export type Termino = readonly string[];
export const ARCHIVO_LOCAL: string;
export const MINIMO_APLASTADO: number;
export function normalizar(texto: string): string;
export function tokenizar(texto: string): string[];
export function terminosDeJson(contenido: string): Termino[];
export function contieneProhibido(texto: string, terminos: readonly Termino[]): boolean;
export function lineasConProhibido(texto: string, terminos: readonly Termino[]): number[];
export function aplastar(texto: string): string;
export function textoParaRevisar(ruta: string, datos: Uint8Array): string | null;
export function terminosParaExportar(contenido: string | null, permitirSinLista: boolean): Termino[] | null;
