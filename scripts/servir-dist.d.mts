// Tipos de `servir-dist.mjs` (para que los tests en TypeScript lo importen con `strict`).
export interface BloqueDeCabeceras {
  patron: string;
  cabeceras: Record<string, string>;
}
export function tipoDe(archivo: string): string;
export function leerCabeceras(texto: string): BloqueDeCabeceras[];
export function cabecerasDe(bloques: readonly BloqueDeCabeceras[], ruta: string): Record<string, string>;
export function rutaEnDist(dist: string, ruta: string): string | null;
export function respuestaSinArchivo(ruta: string, hay404: boolean): "pagina-404" | "texto-404" | "index";
