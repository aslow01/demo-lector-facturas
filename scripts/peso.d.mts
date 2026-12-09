// Tipos de `peso.mjs` (para que los tests en TypeScript lo importen con `strict`).
export const TOPE_JS_INICIAL: number;
export const TOPE_CSS: number;
export const AVISO_CSS: number;
export const TOPE_FUENTES: number;
export const TOLERANCIA_DIFERIDO: number;
export interface DefinicionDeDiferido {
  nombre: string;
  patron: RegExp;
  /** Bytes con gzip nivel 9 medidos el 28/11/2026. */
  referencia: number;
}
export const DIFERIDOS: readonly DefinicionDeDiferido[];
export interface ArchivoJs {
  ruta: string;
  gzip: number;
}
/** Un diferido medido; `ruta` es `null` si no está en `dist/`. */
export interface Diferido {
  nombre: string;
  ruta: string | null;
  gzip: number;
  referencia: number;
}
export interface Medida {
  jsInicial: number;
  css: number;
  fuentes: number;
  diferidos: readonly Diferido[];
}
export function gzipBytes(contenido: Uint8Array): number;
export function jsDeLaCargaInicial(html: string): string[];
export function cssDeLaCargaInicial(html: string): string[];
export function esUnaFuente(ruta: string): boolean;
export function clasificarDiferidos(archivos: readonly ArchivoJs[]): Diferido[];
export function evaluarPeso(medida: Medida): { ok: boolean; fallas: string[]; avisos: string[] };
export function lineaDeAviso(texto: string, enActions: boolean): string;
export function resumenEnMarkdown(medida: Medida, avisos: readonly string[]): string;
