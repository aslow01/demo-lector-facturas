// Tipos de `correr-script.mjs`.
export interface OpcionesDeScript {
  /** Archivos a crear, por ruta relativa a la carpeta temporal. */
  archivos?: Record<string, string | Uint8Array>;
  /** Argumentos del script; «{RAIZ}» se cambia por la carpeta temporal. */
  args?: string[];
  /** Rutas (relativas a la carpeta temporal) a leer de vuelta al terminar; `null` si no existen. */
  leer?: string[];
  env?: Record<string, string>;
}
export interface CorridaDeScript {
  status: number | null;
  stdout: string;
  stderr: string;
  leidos: Record<string, string | null>;
}
export function correrScript(script: string, opciones?: OpcionesDeScript): CorridaDeScript;
