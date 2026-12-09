// Tipos de `correr-peso.mjs`.
export interface OpcionesDeDist {
  /** Bytes (casi incompresibles) del JS de entrada, enlazado desde `index.html`. */
  bytesDeJsInicial: number;
  bytesDePdf?: number;
  bytesDeTrabajadorQr?: number;
  bytesDeCss?: number;
  bytesDeFuentes?: number;
  /** Simula GitHub Actions: `GITHUB_ACTIONS` y `GITHUB_STEP_SUMMARY`. */
  enActions?: boolean;
}
export interface Corrida {
  status: number | null;
  stdout: string;
  stderr: string;
  resumen: string;
}
export function correrPesoConDist(opciones: OpcionesDeDist): Corrida;
