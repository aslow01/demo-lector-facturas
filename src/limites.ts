// Los topes que se le dicen a la persona, escritos desde las constantes que los hacen cumplir (`lectura.ts` y `conciliacion.ts`): si un tope cambia, el texto cambia con él.
// `index.html` repite estas frases a mano (la carga inicial no espera al JS) y `tests/limites-en-los-textos.test.ts` las compara.
import { LIMITE_BYTES, LIMITE_LINEAS } from "./conciliacion.ts";
import { TAMANO_MAXIMO_BYTES } from "./lectura.ts";

const MB = 1024 * 1024;

/** «Con el QR de ARCA. Hasta 15 MB por archivo.» */
export const AYUDA_DE_LAS_FACTURAS = `Con el QR de ARCA. Hasta ${TAMANO_MAXIMO_BYTES / MB} MB por archivo.`;
/** «Hasta 2 MB y 20.000 líneas.»: el registro del sistema y el extracto de pagos. */
export const AYUDA_DE_LOS_CSV = `Hasta ${LIMITE_BYTES / MB} MB y ${LIMITE_LINEAS.toLocaleString("es-AR")} líneas.`;
