// Tipos de `traer-sistema.mjs` (para que los tests en TypeScript lo importen con `strict`).
export const REPOSITORIO_DE_ORIGEN: string;
export const NOTA_ORIGEN_PENDIENTE: string;
export interface PasoDeCopia {
  /** Ruta en la flota, relativa a su raíz. */
  origen: string;
  /** Ruta en esta demo, relativa a su raíz. */
  destino: string;
}
export interface Manifiesto {
  repositorio: string;
  commitPublico: string | null;
  /** Solo cuando `commitPublico` es `null`. */
  nota?: string;
  /** Ruta (relativa a la raíz de esta demo) → SHA-256 hexadecimal. */
  archivos: Record<string, string>;
}
export interface ProblemaDeHuella {
  ruta: string;
  problema: "falta" | "editado";
}
export function huella(ruta: string, contenido: Uint8Array): string;
export function planDeCopia(origenes: readonly string[]): PasoDeCopia[];
export function contieneRutaLocal(texto: string): boolean;
export function validarCommitPublico(texto: string): string;
export function armarManifiesto(datos: { commitPublico: string | null; archivos: readonly { ruta: string; huella: string }[] }): Manifiesto;
export function compararHuellas(manifiesto: Manifiesto, leer: (ruta: string) => Uint8Array | null): ProblemaDeHuella[];
export function verificarSistema(raiz?: string): { hay: boolean; problemas: string[] };
