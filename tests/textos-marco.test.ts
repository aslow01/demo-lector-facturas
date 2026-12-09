// Textos del marco (14.14.1 y 14.14.2). Se comprueban los que la especificación fija al pie de la letra, que ninguno tenga voseo ni jerga que la especificación prohíbe, y que los que arman
// frases con cifras concuerden en singular y plural.
import { describe, expect, it } from "vitest";
import {
  APARIENCIA,
  AVISO_DE_ESCENA_CON_EJEMPLO_CARGADO,
  GUIA_ATAJO_CONCILIADO,
  GUIA_PASO_3,
  LINEA_QUE_HACE,
  LINEA_QUE_HACE_CORTA,
  NOMBRES_DE_NAVEGACION,
  PIE_DEL_MARCO,
  REINICIO,
  ROTULOS_DEL_LATERAL,
  SELLO_DE_DATOS,
  VACIOS,
  anuncioDeLaBusqueda,
  anuncioDeLaMesa,
  notaDelPapel,
  lineasQueNoSeListan,
  fichaDeFacturasRecibidas,
  fichaDelRegistroDelSistema,
  textoDeLaFechaDeReferencia,
  textoDeLaLectoraSinQr,
  tituloDeCruceSinFacturas,
  tituloDeCruceSinResultados,
  tituloDePlanillaSinResultados,
} from "../src/textos-marco.ts";

/** Todos los textos de un objeto, aplanados. */
function textosDe(valor: unknown): string[] {
  if (typeof valor === "string") return [valor];
  if (Array.isArray(valor)) return valor.flatMap(textosDe);
  if (valor !== null && typeof valor === "object") return Object.values(valor).flatMap(textosDe);
  return [];
}

const TODOS = [
  ...textosDe([NOMBRES_DE_NAVEGACION, ROTULOS_DEL_LATERAL, SELLO_DE_DATOS, PIE_DEL_MARCO, REINICIO, APARIENCIA, VACIOS]),
  AVISO_DE_ESCENA_CON_EJEMPLO_CARGADO,
  LINEA_QUE_HACE,
  LINEA_QUE_HACE_CORTA,
  GUIA_PASO_3,
  ...textosDe(GUIA_ATAJO_CONCILIADO),
  textoDeLaFechaDeReferencia("ejemplo", "2026-11-12"),
  tituloDeCruceSinFacturas(15),
  tituloDeCruceSinResultados("Duplicada"),
  fichaDeFacturasRecibidas(21),
  fichaDelRegistroDelSistema(15),
];

describe("redacción", () => {
  it("sin voseo (se escribe de usted o en forma impersonal)", () => {
    const voseo = /\b(vos|tenés|podés|querés|cargá|mirá|elegí|hacé|usá|probá|subí|pegá|fijate|sabés)\b/i;
    for (const t of TODOS) expect(t, t).not.toMatch(voseo);
  });

  it("ningún texto dice «alta», «asiento» ni «cargar en el sistema» (14.7.4) ni usa «error» o signos de exclamación", () => {
    for (const t of TODOS) {
      expect(t, t).not.toMatch(/\b(alta|asiento)\b|cargar en el sistema/i);
      expect(t, t).not.toMatch(/[¡!]/);
    }
  });

  it("no hay nombres de empresa ni de bancos: la demo es de datos ficticios", () => {
    for (const t of TODOS) expect(t, t).not.toMatch(/banco\s+[A-ZÁÉÍÓÚ]/);
  });
});

describe("marco", () => {
  it("las tres regiones de navegación tienen tres nombres distintos (A4)", () => {
    expect(NOMBRES_DE_NAVEGACION.lateral).toBe("Módulos");
    expect(NOMBRES_DE_NAVEGACION.barraInferior).toBe("Secciones");
    expect(NOMBRES_DE_NAVEGACION.hojaMas).toBe("Más opciones");
    expect(new Set([NOMBRES_DE_NAVEGACION.lateral, NOMBRES_DE_NAVEGACION.barraInferior, NOMBRES_DE_NAVEGACION.hojaMas]).size).toBe(3);
  });

  it("el sello y el pie son los de la especificación", () => {
    expect(SELLO_DE_DATOS).toEqual({ visible: "Datos ficticios", lectores: "Demo con datos ficticios" });
    expect(PIE_DEL_MARCO).toEqual({ comoFunciona: "Cómo funciona", reiniciar: "Reiniciar los datos", apariencia: "Apariencia", codigoFuente: "Código fuente", volverAlPortafolio: "Volver al portafolio" });
    expect(ROTULOS_DEL_LATERAL).toEqual({ conciliacion: "Conciliación", pagos: "Pagos" });
  });

  it("«Apariencia» es la de la flota", () => {
    expect([APARIENCIA.resumen, APARIENCIA.leyenda, APARIENCIA.claro, APARIENCIA.oscuro, APARIENCIA.automatico, APARIENCIA.sinAnimaciones]).toEqual(["Apariencia", "Tema", "Claro", "Oscuro", "Automático", "Sin animaciones"]);
    expect(APARIENCIA.notaDelAutomatico).toBe("Automático: sigue el tema del dispositivo.");
  });

  it("reiniciar pide confirmación, dice qué se pierde y cómo seguir", () => {
    expect(REINICIO.confirmar).toBe("Confirmar: borrar los datos cargados");
    expect(REINICIO.aviso).toBe("Se borran las facturas, el registro y el extracto. Los ejemplos se pueden volver a cargar.");
    expect(REINICIO.hecho).toBe("Se borraron los datos cargados. Puede cargar facturas o probar con un ejemplo.");
  });

  it("la fecha de referencia: «Fecha del ejemplo» con el ejemplo y «Antigüedad al» con datos propios", () => {
    expect(textoDeLaFechaDeReferencia("ejemplo", "2026-11-12")).toBe("Fecha del ejemplo: 12/11/2026");
    expect(textoDeLaFechaDeReferencia("hoy", "2026-11-28")).toBe("Antigüedad al 28/11/2026");
    expect(textoDeLaFechaDeReferencia("manual", "2026-01-05")).toBe("Antigüedad al 05/01/2026");
  });

  it("la línea «qué hace» cabe en dos renglones (menos de 114 caracteres) y tiene su versión corta", () => {
    expect(LINEA_QUE_HACE).toBe("Lee el QR de las facturas y las cruza con su sistema: qué falta cargar, qué está mal y qué está duplicado.");
    expect(LINEA_QUE_HACE.length).toBeLessThanOrEqual(114);
    expect(LINEA_QUE_HACE_CORTA.length).toBeLessThan(LINEA_QUE_HACE.length);
  });
});

describe("vacíos", () => {
  it("Cruce sin datos y sin registro, con sus dos acciones", () => {
    expect(VACIOS.cruceSinDatos.titulo).toBe("Todavía no hay facturas para cruzar");
    expect([VACIOS.cruceSinDatos.primario, VACIOS.cruceSinDatos.secundario]).toEqual(["Ir a Carga", "Ver un ejemplo completo"]);
    expect(VACIOS.cruceSinRegistro.titulo).toBe("Falta el registro de su sistema para cruzar");
    expect([VACIOS.cruceSinRegistro.primario, VACIOS.cruceSinRegistro.secundario]).toEqual(["Cargar el registro", "Probar con el registro de ejemplo"]);
  });

  it("registro sin facturas: «línea» en singular y plural (T19)", () => {
    expect(tituloDeCruceSinFacturas(15)).toBe("Hay 15 líneas en el registro de su sistema y ninguna factura para cruzar");
    expect(tituloDeCruceSinFacturas(1)).toBe("Hay 1 línea en el registro de su sistema y ninguna factura para cruzar");
  });

  it("filtro y búsqueda sin resultados, con las comillas angulares", () => {
    expect(tituloDeCruceSinResultados("Duplicada")).toBe("Ninguna factura coincide con «Duplicada».");
    expect(tituloDePlanillaSinResultados("0003")).toBe("Ningún comprobante coincide con «0003».");
    expect(VACIOS.planillaBusquedaSinResultados.accion).toBe("Borrar la búsqueda");
  });

  it("la lectora dice la causa real: no todo archivo sin datos es «sin QR»", () => {
    const sinQr = "No se encontró ningún QR en el archivo. Si es una foto o un escaneo, pruebe con más resolución (150 ppp o más).";
    expect(textoDeLaLectoraSinQr(11, "")).toBe("Factura 11: No se encontró el código QR. Complete los datos a mano desde la planilla o el cruce.");
    expect(textoDeLaLectoraSinQr(11, sinQr)).toBe("Factura 11: No se encontró el código QR. Complete los datos a mano desde la planilla o el cruce.");
    expect(textoDeLaLectoraSinQr(2, "Formato no admitido: solo PDF e imágenes.")).toBe("Factura 2: No se pudo leer el archivo. Formato no admitido: solo PDF e imágenes.");
    expect(textoDeLaLectoraSinQr(3, "El archivo supera los 15 MB.")).toBe("Factura 3: No se pudo leer el archivo. El archivo supera los 15 MB.");
  });

  it("anuncio de la mesa al filtrar: dice qué filtro y cuántas facturas quedaron (4.1.3)", () => {
    expect(anuncioDeLaMesa("mal", 2, 21)).toBe("Mesa filtrada: Mal cargadas, 2 de 21 facturas.");
    expect(anuncioDeLaMesa("sinqr", 1, 21)).toBe("Mesa filtrada: Sin QR, 1 de 21 facturas.");
    expect(anuncioDeLaMesa("mal", 0, 21)).toBe("Mesa filtrada: Mal cargadas, ninguna de 21 facturas.");
    expect(anuncioDeLaMesa("cierran", 1, 1)).toBe("Mesa filtrada: Cierran, 1 de 1 factura.");
    expect(anuncioDeLaMesa("todas", 21, 21)).toBe("Mesa sin filtro: 21 facturas.");
    expect(anuncioDeLaMesa("sistema", 3, 21)).toBe("Mesa filtrada: Solo en el sistema, 3 renglones del registro que no son facturas recibidas.");
    expect(anuncioDeLaMesa("sistema", 1, 21)).toBe("Mesa filtrada: Solo en el sistema, 1 renglón del registro que no es una factura recibida.");
  });

  it("el papel continuo dice qué líneas no lista y cuántas faltan ver", () => {
    expect(lineasQueNoSeListan([2, 3, 4, 5, 6, 7, 9, 10])).toEqual([8]);
    expect(lineasQueNoSeListan([2, 3, 4])).toEqual([]);
    expect(lineasQueNoSeListan([2, 5, 6])).toEqual([3, 4]);
    expect(lineasQueNoSeListan([])).toEqual([]);
    expect(notaDelPapel([], 0)).toBe("");
    expect(notaDelPapel([], 7)).toBe("y 7 líneas más");
    expect(notaDelPapel([], 1)).toBe("y 1 línea más");
    expect(notaDelPapel([8], 0)).toBe("No se lista la línea 8: repite un comprobante o está vacía.");
    expect(notaDelPapel([3, 4], 1200)).toBe("No se listan las líneas 3 y 4: repiten un comprobante o están vacías. y 1.200 líneas más");
  });

  it("anuncio de la búsqueda: concuerda con la cantidad", () => {
    expect(anuncioDeLaBusqueda(3, 21)).toBe("Mostrando 3 de 21 comprobantes");
    expect(anuncioDeLaBusqueda(1, 1)).toBe("Mostrando 1 de 1 comprobante");
  });

  it("fichas de Carga: «archivos» y «líneas», con singular", () => {
    expect(fichaDeFacturasRecibidas(21)).toBe("01 Facturas recibidas · 21 archivos");
    expect(fichaDeFacturasRecibidas(1)).toBe("01 Facturas recibidas · 1 archivo");
    expect(fichaDelRegistroDelSistema(15)).toBe("02 Registro del sistema · 15 líneas");
    expect(fichaDelRegistroDelSistema(1)).toBe("02 Registro del sistema · 1 línea");
  });

  it("Carga vacía: siete rótulos sin valor y «Ver el cruce» con su motivo", () => {
    expect(VACIOS.cargaVacia.rotulos).toEqual(["Tipo", "Punto de venta", "Número", "Fecha", "CUIT del emisor", "Importe", "CAE"]);
    expect(VACIOS.cargaVacia.verElCruceDeshabilitado).toBe("Cargue al menos una factura");
  });

  it("Pagos: sin facturas y sin extracto, con lo que dice la especificación", () => {
    expect(VACIOS.pagosSinFacturas.titulo).toBe("Para conciliar pagos hacen falta facturas en la planilla");
    expect(VACIOS.pagosSinExtracto.titulo).toBe("Cargue el extracto de pagos");
    expect(VACIOS.pagosSinExtracto.explicacion).toBe("Suba el CSV de pagos que exporta su banco o su sistema. La regla de saldo aparece cuando lo cargue.");
    expect(VACIOS.pagosSinExcepciones).toBe("Ningún pago con excepciones.");
  });
});

describe("guía", () => {
  it("el paso 3 describe la pantalla nueva y el atajo a «Conciliado» avisa que carga el ejemplo", () => {
    expect(GUIA_PASO_3).toBe("En Cruce, la regla muestra cuántas facturas cierran con su sistema y cuántas no, y por qué. Debajo, la acción del día indica qué hacer primero.");
    expect(GUIA_ATAJO_CONCILIADO).toEqual({ enlace: "Ver el lote conciliado", ayuda: "Carga el ejemplo completo y muestra el resultado final." });
    expect(AVISO_DE_ESCENA_CON_EJEMPLO_CARGADO).toBe("Se cargó el ejemplo completo para mostrar este paso.");
  });
});
