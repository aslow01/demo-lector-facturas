// Los topes que la interfaz le dice a la persona («Hasta 15 MB por archivo», «Hasta 2 MB y 20.000 líneas») son los mismos que hacen cumplir `lectura.ts` y `conciliacion.ts`: si un tope
// cambia y el texto no, la interfaz miente. `index.html` repite las frases a mano (la carga inicial no espera al JS): acá se comparan con las constantes.
import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import { LIMITE_BYTES, LIMITE_LINEAS } from "../src/conciliacion.ts";
import { TAMANO_MAXIMO_BYTES } from "../src/lectura.ts";
import { AYUDA_DE_LAS_FACTURAS, AYUDA_DE_LOS_CSV } from "../src/limites.ts";
import { textosZonaComprobantes, textosZonaRegistro } from "../src/vista.ts";
import { textosZonaExtracto } from "../src/vista-pagos.ts";

const MB = 1024 * 1024;
const DATOS = { tactil: false, cantidad: 0, actual: 0, total: 0, archivo: "", origen: "", error: "" };

describe("los topes que dice la interfaz son los que se hacen cumplir", () => {
  it("las frases salen de las constantes", () => {
    expect(AYUDA_DE_LAS_FACTURAS).toBe(`Con el QR de ARCA. Hasta ${TAMANO_MAXIMO_BYTES / MB} MB por archivo.`);
    expect(AYUDA_DE_LOS_CSV).toBe(`Hasta ${LIMITE_BYTES / MB} MB y ${LIMITE_LINEAS.toLocaleString("es-AR")} líneas.`);
    expect(AYUDA_DE_LAS_FACTURAS).toBe("Con el QR de ARCA. Hasta 15 MB por archivo.");
    expect(AYUDA_DE_LOS_CSV).toBe("Hasta 2 MB y 20.000 líneas.");
  });

  it("index.html dice el tope de las facturas y el de los dos CSV (registro y extracto)", () => {
    expect(html.split(AYUDA_DE_LAS_FACTURAS).length - 1).toBe(1);
    expect(html.split(AYUDA_DE_LOS_CSV).length - 1).toBe(2);
  });

  it("los textos de las zonas de carga, que se escriben desde el código, dicen lo mismo", () => {
    expect(textosZonaComprobantes("vacia", DATOS).ayuda).toBe(AYUDA_DE_LAS_FACTURAS);
    expect(textosZonaRegistro("vacia", DATOS).ayuda).toBe(AYUDA_DE_LOS_CSV);
    expect(textosZonaExtracto("vacia", DATOS).ayuda).toBe(AYUDA_DE_LOS_CSV);
  });
});
