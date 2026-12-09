// Llamada ① «Acción del día» y escena (14.7): los pasos según lo pendiente, con sus textos. Nunca hay un paso sin trabajo; se muestra el primero que queda; y la llamada habla de copiar y
// completar datos para volver a cruzar, nunca de «preparar la carga» en un sistema (14.7.4, crítica 2).
import { describe, expect, it } from "vitest";
import { conciliar, leerRegistro } from "../src/conciliacion.ts";
import { CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO, generarEjemplosCompletos, registroCorregidoEjemplo, registroEjemploCompleto } from "../src/ejemplos.ts";
import { ESCENAS } from "../src/enrutador.ts";
import {
  AVISO_PORTAPAPELES_NEGADO,
  ENLACE_PORTAPAPELES_NEGADO,
  NOTA_DEL_REGISTRO_CORREGIDO,
  NOTA_DEL_REGISTRO_CORREGIDO_BREVE,
  anuncioDeCopiasQuitadas,
  anuncioDeFacturaCompletada,
  anuncioDelRegistroCorregido,
  anuncioDeConciliado,
  anuncioDeDatosCopiados,
  armarLlamada,
  datosParaCopiar,
  notaDelRegistroCorregido,
  pasosDeLaEscena,
  pasosDeMas,
  type IdDePaso,
} from "../src/llamada.ts";
import { crearFila, duplicadas, editarFila, quitarFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";
import { construirRegla, type EntradaDeLaRegla } from "../src/regla.ts";

const HOY = new Date(2026, 10, 12, 12);

function lote(): Fila[] {
  return generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
}

/** Cómo nombra la llamada a una factura del lote: «N.º 1251» (no cambia al quitar copias, a diferencia del número del globo). */
function ref(id: number): string {
  const nro = lote().find((f) => f.id === id)?.datos.nroCmp;
  return `N.º ${nro}`;
}
/** La factura sin QR del lote (la 11): no tiene número de comprobante, se nombra por su archivo. */
const ARCHIVO_SIN_QR = lote()[10]?.origen ?? "";

function leer(texto: string) {
  const r = leerRegistro(texto);
  if (r instanceof Error) throw r;
  return r;
}

function entrada(filas: Fila[], registro: string): EntradaDeLaRegla {
  const lectura = leer(registro);
  return { filas, conciliacion: conciliar(filas, lectura.registros, HOY), lineasDelRegistro: lectura.registros.length, clavesRepetidas: lectura.clavesRepetidas, hoy: HOY };
}

function llamadaDe(filas: Fila[], registro: string, opciones: { copiado?: boolean; datosPropios?: boolean } = {}) {
  const e = entrada(filas, registro);
  return armarLlamada({ regla: construirRegla(e), filas, copiado: opciones.copiado ?? false, datosPropios: opciones.datosPropios ?? false, cargadasDosVeces: e.clavesRepetidas?.length ?? 0, sinFacturaRecibida: e.conciliacion?.soloEnRegistro.length ?? 0 });
}

function sinCopias(filas: Fila[]): Fila[] {
  return [...duplicadas(filas).keys()].reduce((a, id) => quitarFila(a, id), filas);
}

function completarSinQr(filas: Fila[]): Fila[] {
  let actual = filas;
  for (const [campo, texto] of CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO) {
    const s = editarFila(actual, 11, campo, texto);
    if (s instanceof Error) throw s;
    actual = s;
  }
  return actual;
}

describe("los cuatro pasos con el lote de ejemplo (14.7.2)", () => {
  const llamada = llamadaDe(lote(), registroEjemploCompleto());

  it("hay llamada, con los cuatro pasos pendientes en su orden y numerados desde 1", () => {
    expect(llamada).not.toBeNull();
    expect(llamada?.pendientes.map((p) => [p.id, p.numero])).toEqual([["copiar", 1], ["quitar-copias", 2], ["registro", 3], ["completar", 4]]);
    expect(llamada?.nada).toBeNull();
  });

  it("el paso actual es el primero que queda, con su descripción y su botón (T11)", () => {
    expect(llamada?.actual?.id).toBe("copiar");
    expect(llamada?.actual?.descripcion).toBe(`Falta cargar 2 facturas (${ref(4)} y ${ref(7).slice(4)}) por $ 6.120,00 y US$ 1.250,00.`);
    expect(llamada?.actual?.boton).toBe("Copiar los datos de 2 facturas");
  });

  it("el lector oye «Acción del día, paso 1 de 4»", () => {
    expect(llamada?.nombre).toBe("Acción del día, paso 1 de 4");
  });

  it("el globo dice «1 de 4» (el paso y cuántos quedan), no un «1» solo", () => {
    expect(llamada?.etiqueta).toBe("1 de 4");
  });

  it("«Después» lista los pasos que siguen, con su número («2.», «3.», «4.») y en texto, no como botones", () => {
    expect(llamada?.despues.map((p) => `${p.numero}. ${p.breve}`)).toEqual([
      "2. quitar las 2 copias de la planilla",
      "3. cruzar el registro corregido de ejemplo",
      `4. completar a mano la factura del archivo ${ARCHIVO_SIN_QR}`,
    ]);
  });

  it("los textos de los demás pasos son los de D2, D3 y D4", () => {
    const [, quitar, registro, completar] = llamada?.pendientes ?? [];
    expect(quitar?.descripcion).toBe("Hay 2 facturas repetidas en la planilla.");
    expect(quitar?.boton).toBe("Quitar las 2 copias de la planilla");
    expect(quitar?.confirmar).toBe("Confirmar: quitar las 2 copias");
    expect(quitar?.avisoDeConfirmar).toBe("Vuelva a presionar el botón para quitar las 2 copias.");
    expect(registro?.descripcion).toBe("Hay 7 facturas por cargar o corregir en su sistema.");
    expect(registro?.boton).toBe("Cruzar el registro corregido de ejemplo");
    expect(registro?.nota).toBe(NOTA_DEL_REGISTRO_CORREGIDO);
    expect(completar?.descripcion).toBe(`La factura del archivo ${ARCHIVO_SIN_QR} no tiene un QR legible.`);
    expect(completar?.boton).toBe(`Completar a mano la factura del archivo ${ARCHIVO_SIN_QR}`);
    expect(completar?.fila).toBe(11);
  });

  it("solo el paso del registro lleva la nota de ejemplo (P3)", () => {
    expect(llamada?.pendientes.filter((p) => p.nota !== null).map((p) => p.id)).toEqual(["registro"]);
    expect(NOTA_DEL_REGISTRO_CORREGIDO).toBe("En la demo, este paso cruza un registro corregido de ejemplo: el que exportaría su sistema después de completar lo pendiente.");
  });

  it("ningún texto habla de preparar una carga ni de dar de alta (14.7.4)", () => {
    const textos = (llamada?.pendientes ?? []).flatMap((p) => [p.descripcion, p.boton, p.breve, p.confirmar ?? "", p.avisoDeConfirmar ?? "", p.nota ?? ""]);
    for (const t of textos) expect(t).not.toMatch(/b(preparar|alta|asiento)b|reconcili|cargar en el sistema/i);
  });
});

describe("la llamada muestra uno por vez y se acorta a medida que se hace cada paso", () => {
  it("paso 1 hecho (copiado): el primero que queda es quitar las copias, y se cuenta «paso 1 de 3»", () => {
    const l = llamadaDe(lote(), registroEjemploCompleto(), { copiado: true });
    expect(l?.actual?.id).toBe("quitar-copias");
    expect(l?.pendientes.map((p) => p.numero)).toEqual([1, 2, 3]);
    expect(l?.nombre).toBe("Acción del día, paso 1 de 3");
    expect(l?.despues.map((p) => `${p.numero}. ${p.breve}`)).toEqual(["2. cruzar el registro corregido de ejemplo", `3. completar a mano la factura del archivo ${ARCHIVO_SIN_QR}`]);
  });

  it("paso 2 hecho (sin copias en la planilla): sigue el registro corregido", () => {
    const l = llamadaDe(sinCopias(lote()), registroEjemploCompleto(), { copiado: true });
    expect(l?.actual?.id).toBe("registro");
    expect(l?.actual?.descripcion).toBe("Hay 7 facturas por cargar o corregir en su sistema.");
  });

  it("paso 3 hecho (registro corregido cruzado): queda completar la factura sin QR", () => {
    const l = llamadaDe(sinCopias(lote()), registroCorregidoEjemplo(), { copiado: true });
    expect(l?.actual?.id).toBe("completar");
    expect(l?.pendientes).toHaveLength(1);
    expect(l?.nombre).toBe("Acción del día, paso 1 de 1");
    expect(l?.etiqueta).toBe("1");
    expect(l?.despues).toEqual([]);
  });

  it("paso 4 hecho: nada pendiente, con el botón para ir a la planilla", () => {
    const l = llamadaDe(completarSinQr(sinCopias(lote())), registroCorregidoEjemplo(), { copiado: true });
    expect(l?.actual).toBeNull();
    expect(l?.pendientes).toEqual([]);
    // El registro corregido de ejemplo deja dos líneas cargadas que nunca se recibieron: la llamada NO dice «Nada pendiente», dice qué queda (mismo número que «Solo en el sistema»).
    expect(l?.nada).toEqual({ texto: "Todas las facturas recibidas cierran. En su sistema quedan 2 líneas sin factura recibida. Puede exportar la planilla.", boton: "Ir a la planilla", quedanEnElSistema: true });
  });

  it("paso 4 hecho y registro sin líneas huérfanas: «Nada pendiente»", () => {
    const filas = completarSinQr(sinCopias(lote()));
    const e = entrada(filas, registroCorregidoEjemplo());
    const l = armarLlamada({ regla: construirRegla(e), filas, copiado: true, datosPropios: false, cargadasDosVeces: 0, sinFacturaRecibida: 0 });
    expect(l?.nada).toEqual({ texto: "Nada pendiente. Puede exportar la planilla.", boton: "Ir a la planilla", quedanEnElSistema: false });
  });

  it("el orden inverso (primero la factura sin QR, después el registro) llega al mismo final", () => {
    const l = llamadaDe(completarSinQr(sinCopias(lote())), registroCorregidoEjemplo());
    expect(l?.nada).not.toBeNull();
    const intermedio = llamadaDe(completarSinQr(lote()), registroEjemploCompleto(), { copiado: true });
    expect(intermedio?.pendientes.map((p) => p.id)).toEqual(["quitar-copias", "registro"]);
  });

  it("nunca hay un paso sin trabajo: cada paso pendiente corresponde a algo que hay en los datos", () => {
    const l = llamadaDe(lote(), registroEjemploCompleto());
    const regla = construirRegla(entrada(lote(), registroEjemploCompleto()));
    const cuenta = (m: string): number => regla.tramos.find((t) => t.material === m)?.cantidad ?? 0;
    for (const p of l?.pendientes ?? []) {
      if (p.id === "copiar") expect(cuenta("falta")).toBeGreaterThan(0);
      if (p.id === "quitar-copias") expect(cuenta("duplicada")).toBeGreaterThan(0);
      if (p.id === "registro") expect(cuenta("falta") + cuenta("mal") + cuenta("revisar")).toBeGreaterThan(0);
      if (p.id === "completar") expect(cuenta("sinqr")).toBeGreaterThan(0);
    }
  });
});

describe("descripciones en singular y plural, con la lista de facturas hasta tres", () => {
  const sinRegistroCorregido = (filas: Fila[]) => llamadaDe(filas, registroEjemploCompleto());

  it("una factura por cargar: «Falta cargar 1 factura (N.º 1251) por $ 6.120,00.» y «Copiar los datos de la factura N.º 1251»", () => {
    const filas = lote().filter((f) => f.id !== 4); // sin la factura en dólares
    const l = sinRegistroCorregido(filas);
    const copiar = l?.pendientes.find((p) => p.id === "copiar");
    expect(copiar?.descripcion).toBe(`Falta cargar 1 factura (${ref(7)}) por $ 6.120,00.`);
    expect(copiar?.boton).toBe(`Copiar los datos de la factura ${ref(7)}`);
    expect(copiar?.breve).toBe(`copiar los datos de la factura ${ref(7)}`);
  });

  it("las facturas se nombran por su número de comprobante (el del globo cambia al quitar copias) y con más de tres no se listan", () => {
    const l = sinRegistroCorregido(lote());
    expect(l?.pendientes[0]?.descripcion).toContain(`(${ref(4)} y ${ref(7).slice(4)})`);
    // Quitar las copias renumera los globos, no los comprobantes: el paso de completar sigue nombrando el mismo archivo.
    const despues = llamadaDe(sinCopias(lote()), registroEjemploCompleto(), { copiado: true });
    expect(despues?.pendientes.find((p) => p.id === "completar")?.boton).toBe(`Completar a mano la factura del archivo ${ARCHIVO_SIN_QR}`);
    const muchas = lote().flatMap((f) => (f.id === 4 ? [f, ...[100, 101, 102].map((id) => ({ ...f, id, datos: { ...f.datos, nroCmp: id } }))] : [f]));
    const l2 = sinRegistroCorregido(muchas);
    expect(l2?.pendientes[0]?.descripcion).toMatch(/^Falta cargar 5 facturas por /);
    expect(l2?.pendientes[0]?.descripcion).not.toContain("(");
  });

  it("una copia en la planilla: singular", () => {
    const filas = lote().filter((f) => f.id !== 21);
    const quitar = llamadaDe(filas, registroEjemploCompleto())?.pendientes.find((p) => p.id === "quitar-copias");
    expect(quitar?.descripcion).toBe("Hay 1 factura repetida en la planilla.");
    expect(quitar?.boton).toBe("Quitar la copia de la planilla");
    expect(quitar?.confirmar).toBe("Confirmar: quitar la copia");
    expect(quitar?.avisoDeConfirmar).toBe("Vuelva a presionar el botón para quitar la copia.");
    expect(quitar?.breve).toBe("quitar la copia de la planilla");
  });

  it("más de una factura sin QR legible: se nombran hasta tres y el botón abre la primera", () => {
    const base = lote();
    const dos = [...base, { ...base[10], id: 22 } as Fila];
    const completar = llamadaDe(dos, registroEjemploCompleto())?.pendientes.find((p) => p.id === "completar");
    expect(completar?.descripcion).toBe(`Hay 2 facturas sin QR legible: ${ARCHIVO_SIN_QR} y ${ARCHIVO_SIN_QR}.`);
    expect(completar?.boton).toBe(`Completar a mano la factura del archivo ${ARCHIVO_SIN_QR}`);
    expect(completar?.fila).toBe(11);
  });
});

describe("con datos propios el paso del registro cambia (D10, decisión de T7)", () => {
  it("el botón lleva a cargar el registro actualizado y no hay nota de ejemplo (el corregido es ficticio)", () => {
    const l = llamadaDe(sinCopias(lote()), registroEjemploCompleto(), { copiado: true, datosPropios: true });
    const registro = l?.actual;
    expect(registro?.id).toBe("registro");
    expect(registro?.boton).toBe("Cargar el registro actualizado");
    expect(registro?.breve).toBe("cargar el registro actualizado");
    expect(registro?.nota).toBeNull();
    expect(registro?.accion).toBe("cargar-registro");
  });

  it("con el ejemplo, el mismo paso cruza el registro corregido", () => {
    const l = llamadaDe(sinCopias(lote()), registroEjemploCompleto(), { copiado: true });
    expect(l?.actual?.accion).toBe("cruzar-ejemplo");
  });
});

describe("cuando no hay llamada", () => {
  it("sin datos, sin registro o sin facturas la llamada no está", () => {
    for (const regla of [
      construirRegla({ filas: [], conciliacion: null, lineasDelRegistro: null }),
      construirRegla({ filas: lote(), conciliacion: null, lineasDelRegistro: null }),
      construirRegla({ filas: [], conciliacion: { porFila: new Map(), soloEnRegistro: [] }, lineasDelRegistro: 4 }),
    ]) expect(armarLlamada({ regla, filas: [], copiado: false, datosPropios: false, cargadasDosVeces: 0 })).toBeNull();
  });

  it("si lo único que queda por corregir en el sistema es un comprobante cargado dos veces, el paso del registro lo dice", () => {
    const filas = lote().filter((f) => [1, 3, 5, 12].includes(f.id)); // tres cierran y una es copia de la 1
    const e = entrada(filas, registroEjemploCompleto());
    const con = (dosVeces: number) => armarLlamada({ regla: construirRegla(e), filas, copiado: true, datosPropios: false, cargadasDosVeces: dosVeces });
    expect(con(0)?.pendientes.map((p) => p.id)).toEqual(["quitar-copias"]);
    expect(con(1)?.pendientes.find((p) => p.id === "registro")?.descripcion).toBe("Hay 1 comprobante cargado dos veces en su sistema.");
    expect(con(2)?.pendientes.find((p) => p.id === "registro")?.descripcion).toBe("Hay 2 comprobantes cargados dos veces en su sistema.");
  });

  it("si todas cierran no queda ningún paso, pero la llamada dice lo que el sistema todavía trae: un solo número, el de «Solo en el sistema»", () => {
    const filas = lote().filter((f) => [1, 3, 12].includes(f.id));
    const e = entrada(filas, registroEjemploCompleto());
    const l = armarLlamada({ regla: construirRegla(e), filas, copiado: false, datosPropios: false, cargadasDosVeces: 1 });
    expect(l?.pendientes).toEqual([]);
    expect(l?.nada?.texto).toBe("Todas las facturas recibidas cierran. En su sistema queda 1 comprobante cargado dos veces. Puede exportar la planilla.");
    const las = armarLlamada({ regla: construirRegla(e), filas, copiado: false, datosPropios: false, cargadasDosVeces: 1, sinFacturaRecibida: 2 });
    expect(las?.nada?.texto).toBe("Todas las facturas recibidas cierran. En su sistema quedan 2 líneas sin factura recibida y 1 comprobante cargado dos veces. Puede exportar la planilla.");
    expect(las?.nada?.quedanEnElSistema).toBe(true);
  });
});

describe("anuncios al terminar cada paso", () => {
  it("copiar: dice qué se copió y qué sigue", () => {
    expect(anuncioDeDatosCopiados(2, "N.º 1251")).toBe("Se copiaron los datos de 2 facturas. Péguelos donde los necesite y, con su registro al día, vuelva a cruzar.");
    expect(anuncioDeDatosCopiados(1, "N.º 1251")).toBe("Se copiaron los datos de la factura N.º 1251. Péguelos donde los necesite y, con su registro al día, vuelva a cruzar.");
  });

  it("quitar copias: cuántas y cuántas siguen sin cerrar", () => {
    expect(anuncioDeCopiasQuitadas(2, 8)).toBe("Se quitaron 2 copias. No cierran 8.");
    expect(anuncioDeCopiasQuitadas(1, 9)).toBe("Se quitó 1 copia. No cierran 9.");
    expect(anuncioDeCopiasQuitadas(1, 1)).toBe("Se quitó 1 copia. No cierra 1.");
    expect(anuncioDeCopiasQuitadas(2, 0)).toBe("Se quitaron 2 copias. Todas cierran con el sistema.");
  });

  it("registro corregido: cuántas no cierran, o que cierran todas", () => {
    expect(anuncioDelRegistroCorregido(19, 1)).toBe("Registro corregido de ejemplo cruzado: no cierra 1.");
    expect(anuncioDelRegistroCorregido(19, 3)).toBe("Registro corregido de ejemplo cruzado: no cierran 3.");
    expect(anuncioDelRegistroCorregido(19, 0)).toBe("Registro corregido de ejemplo cruzado: cierran las 19.");
    expect(anuncioDelRegistroCorregido(1, 0)).toBe("Registro corregido de ejemplo cruzado: cierra la factura.");
  });

  it("factura completada: cuántas cierran o cuántas siguen", () => {
    expect(anuncioDeFacturaCompletada("N.º 905", 21, 0)).toBe("Factura N.º 905 completada: las 21 cierran con el sistema.");
    expect(anuncioDeFacturaCompletada("N.º 905", 21, 1)).toBe("Factura N.º 905 completada. No cierra 1.");
    expect(anuncioDeFacturaCompletada("N.º 905", 21, 3)).toBe("Factura N.º 905 completada. No cierran 3.");
    expect(anuncioDeFacturaCompletada("N.º 1", 1, 0)).toBe("Factura N.º 1 completada: la factura cierra con el sistema.");
  });

  it("conciliado", () => {
    expect(anuncioDeConciliado(21)).toBe("Conciliado: las 21 facturas cierran con el sistema.");
    expect(anuncioDeConciliado(1)).toBe("Conciliado: la factura cierra con el sistema.");
  });

  it("portapapeles negado: dice qué pasó, por qué y qué hacer, con un enlace que nombra el filtro", () => {
    expect(AVISO_PORTAPAPELES_NEGADO).toBe("El navegador no permitió copiar al portapapeles. Los datos están en la planilla: use «Exportar CSV».");
    expect(ENLACE_PORTAPAPELES_NEGADO).toBe("Ver en la planilla las facturas por cargar");
  });
});

describe("la nota de ejemplo sigue marcando la escena (D6)", () => {
  it("en los estados siguientes al registro corregido, la nota es la breve", () => {
    expect(NOTA_DEL_REGISTRO_CORREGIDO_BREVE).toBe("Ejemplo: el registro corregido es ficticio.");
    for (const e of ["corregido", "completada", "conciliado"] as const) expect(notaDelRegistroCorregido(e)).toBe(NOTA_DEL_REGISTRO_CORREGIDO_BREVE);
    for (const e of ["copiado", "sin-copias", undefined] as const) expect(notaDelRegistroCorregido(e)).toBeNull();
  });
});

describe("escenas: cada una aplica los pasos anteriores (14.7.3)", () => {
  it("copiado, sin-copias, corregido, completada y conciliado, acumulando", () => {
    const esperado: Record<(typeof ESCENAS)[number], IdDePaso[]> = {
      copiado: ["copiar"],
      "sin-copias": ["copiar", "quitar-copias"],
      corregido: ["copiar", "quitar-copias", "registro"],
      completada: ["copiar", "quitar-copias", "registro", "completar"],
      conciliado: ["copiar", "quitar-copias", "registro", "completar"],
    };
    for (const e of ESCENAS) expect(pasosDeLaEscena(e), e).toEqual(esperado[e]);
  });
});

describe("la dirección manda: volver a un paso anterior (14.7.3)", () => {
  it("sin pasos dados de más, no hay que rehacer nada", () => {
    expect(pasosDeMas([], "copiado")).toEqual([]);
    expect(pasosDeMas(["copiar", "quitar-copias"], "sin-copias")).toEqual([]);
    expect(pasosDeMas(["copiar"], "conciliado")).toEqual([]);
  });
  it("si ya se dieron pasos que la escena pedida no incluye, los dice (hay que volver al ejemplo y aplicar solo los de la escena)", () => {
    expect(pasosDeMas(["copiar", "quitar-copias", "registro", "completar"], "corregido")).toEqual(["completar"]);
    expect(pasosDeMas(["copiar", "quitar-copias", "registro"], "copiado")).toEqual(["quitar-copias", "registro"]);
  });
});

describe("datosParaCopiar: un renglón por factura, separados por punto y coma", () => {
  it("con el encabezado y los datos de cada factura (CUIT, tipo, punto de venta, número, fecha, importe)", () => {
    const filas = lote().filter((f) => f.id === 4 || f.id === 7);
    const texto = datosParaCopiar(filas);
    const lineas = texto.trimEnd().split("\r\n");
    expect(lineas[0]).toBe("CUIT;Tipo;Punto de venta;Número;Fecha;Importe");
    expect(lineas).toHaveLength(3);
    expect(lineas[1]).toMatch(/^\d{11};1;3;1251;12\/10\/2026;1\.250,00$/);
    expect(lineas[2]).toMatch(/^\d{11};6;2;77;15\/10\/2026;6\.120,00$/);
  });

  it("un dato que falta queda vacío y un texto raro en la fecha no se cuela (el portapapeles va a un sistema de afuera)", () => {
    const base = lote()[3] as Fila;
    const raro = { ...base, datos: { ...base.datos, fecha: "=1+1;HYPERLINK", importe: null, ptoVta: null } };
    const lineas = datosParaCopiar([raro]).trimEnd().split("\r\n");
    expect(lineas[1]).toBe(`${base.datos.cuit};1;;1251;;`);
  });

  it("sin facturas, solo el encabezado", () => {
    expect(datosParaCopiar([])).toBe("CUIT;Tipo;Punto de venta;Número;Fecha;Importe\r\n");
  });
});
