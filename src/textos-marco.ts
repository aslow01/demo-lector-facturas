// Textos del marco y de los estados vacíos (la especificación de la interfaz, 14.14.1 y 14.14.2, de `redactor-ux`), como constantes y funciones. Es solo presentación: ninguna regla de negocio. Español neutro, al lector
// de usted, sin voseo. Los textos que arman la regla, la llamada y la regla de saldo están junto a su lógica (`regla.ts`, `llamada.ts`, `regla-saldo.ts`) porque dependen de las cifras de los datos;
// acá están los que no dependen de ninguna o dependen de una sola. Los números, importes y fechas de los ejemplos del documento son ilustrativos: el código los saca de los datos.

import { conMiles, formatearFecha } from "./comprobante.ts";
import { NOMBRE_DEL_FILTRO_DE_CRUCE } from "./mesa.ts";
import { plural, unir } from "./regla.ts";
import type { OrigenReferencia } from "./antiguedad.ts";
import type { VerDeCruce } from "./enrutador.ts";

/** La marca: «Lector de facturas» (el título de la pestaña conserva «· Lector y conciliador de facturas»). */
export const NOMBRE_DE_LA_APP = "Lector de facturas";

/** Nombres de las regiones de navegación (A4): tres nombres distintos para tres regiones. */
export const NOMBRES_DE_NAVEGACION = {
  lateral: "Módulos",
  barraInferior: "Secciones",
  hojaMas: "Más opciones",
  cerrarHojaMas: "Cerrar las opciones",
} as const;

/** Rótulos del lateral (`aria-hidden`): agrupan por tarea; «Carga» queda arriba, sin rótulo. */
export const ROTULOS_DEL_LATERAL = { conciliacion: "Conciliación", pagos: "Pagos" } as const;

/** El sello de la barra: lo visible y lo que oye un lector de pantalla. */
export const SELLO_DE_DATOS = { visible: "Datos ficticios", lectores: "Demo con datos ficticios" } as const;

/** Pie del lateral y hoja «Más» (A9): verbo y objeto donde hay acción. */
export const PIE_DEL_MARCO = {
  comoFunciona: "Cómo funciona",
  reiniciar: "Reiniciar los datos",
  apariencia: "Apariencia",
  codigoFuente: "Código fuente",
  volverAlPortafolio: "Volver al portafolio",
} as const;

/** «Reiniciar los datos» en dos pasos (A10). */
export const REINICIO = {
  confirmar: "Confirmar: borrar los datos cargados",
  aviso: "Se borran las facturas, el registro y el extracto. Los ejemplos se pueden volver a cargar.",
  hecho: "Se borraron los datos cargados. Puede cargar facturas o probar con un ejemplo.",
} as const;

/** Control «Apariencia» (F): los mismos textos que la flota, para que las tres demos hablen igual. */
export const APARIENCIA = {
  resumen: "Apariencia",
  leyenda: "Tema",
  claro: "Claro",
  oscuro: "Oscuro",
  automatico: "Automático",
  /** Si «Automático» no entra en el lateral se ve «Auto»; el nombre accesible sigue siendo «Automático». */
  automaticoCorto: "Auto",
  notaDelAutomatico: "Automático: sigue el tema del dispositivo.",
  sinAnimaciones: "Sin animaciones",
} as const;

/** La escena abierta por dirección (A12, A13). El texto de «solo del ejemplo» lo trae `enrutador.ts`. */
export const AVISO_DE_ESCENA_CON_EJEMPLO_CARGADO = "Se cargó el ejemplo completo para mostrar este paso.";

/** La línea «qué hace», debajo del `h1` de Carga y de Cruce (T1 de 14.14.2): un solo texto en todos los anchos. */
export const LINEA_QUE_HACE = "Lee el QR de las facturas y las cruza con su sistema: qué falta cargar, qué está mal y qué está duplicado.";
/** Solo si la prueba de 14.4.4 mide que la llamada no entra sobre la barra del celular. */
export const LINEA_QUE_HACE_CORTA = "Lee el QR de cada factura y la cruza con su sistema.";

/**
 * La fecha de referencia de la barra y del renglón de lámina (T3 de 14.14.2): con el ejemplo, «Fecha del ejemplo: 12/11/2026»; con datos propios, «Antigüedad al 28/11/2026».
 * La fecha viene de `resolverReferencia` (`AAAA-MM-DD`).
 */
export function textoDeLaFechaDeReferencia(origen: OrigenReferencia, fecha: string): string {
  return origen === "ejemplo" ? `Fecha del ejemplo: ${formatearFecha(fecha)}` : `Antigüedad al ${formatearFecha(fecha)}`;
}

/** Estados vacíos: dicen qué va ahí y cómo empezar (G). */
export const VACIOS = {
  cruceSinDatos: {
    titulo: "Todavía no hay facturas para cruzar",
    explicacion: "Cargue las facturas y, si quiere ver qué falta en su sistema, el registro (un CSV). O pruebe con un ejemplo.",
    primario: "Ir a Carga",
    secundario: "Ver un ejemplo completo",
  },
  cruceSinRegistro: {
    titulo: "Falta el registro de su sistema para cruzar",
    explicacion: "Es el CSV de lo ya cargado en su sistema. Sin él, las facturas se leen pero no se comparan.",
    primario: "Cargar el registro",
    secundario: "Probar con el registro de ejemplo",
  },
  cruceSinFacturas: {
    explicacion: "Cargue las facturas recibidas para compararlas.",
    primario: "Cargar facturas",
  },
  cruceNadaPendiente: { titulo: "Nada pendiente. Puede exportar la planilla.", primario: "Ir a la planilla" },
  cargaVacia: {
    titulo: "Cargue facturas para ver qué lee del QR",
    rotulos: ["Tipo", "Punto de venta", "Número", "Fecha", "CUIT del emisor", "Importe", "CAE"],
    primario: "Ver un ejemplo completo",
    secundario: "Probar solo con facturas de ejemplo",
    verElCruceDeshabilitado: "Cargue al menos una factura",
  },
  cargaSinQr: { titulo: "No se encontró el código QR", explicacion: "Complete los datos a mano desde la planilla o el cruce." },
  planillaVacia: {
    titulo: "Todavía no hay comprobantes",
    explicacion: "La planilla reúne las facturas leídas, con su estado, para corregirlas y exportarlas.",
    primario: "Ir a Carga",
    secundario: "Ver un ejemplo completo",
  },
  planillaBusquedaSinResultados: { accion: "Borrar la búsqueda" },
  pagosSinFacturas: {
    titulo: "Para conciliar pagos hacen falta facturas en la planilla",
    explicacion: "Cargue facturas en pesos o pruebe con el ejemplo: facturas y extracto ficticios.",
    primario: "Ir a Carga",
    secundario: "Ver un ejemplo de pagos",
  },
  pagosSinExtracto: {
    titulo: "Cargue el extracto de pagos",
    explicacion: "Suba el CSV de pagos que exporta su banco o su sistema. La regla de saldo aparece cuando lo cargue.",
    secundario: "Ver un ejemplo de pagos",
  },
  pagosSinExcepciones: "Ningún pago con excepciones.",
} as const;

/**
 * Lo que dice la lectora de una factura que no aportó datos del QR. Cuando la causa es otra (formato no admitido, archivo vacío o de más de 15 MB, QR que no es de ARCA),
 * se dice esa causa, no «No se encontró el código QR».
 */
export function textoDeLaLectoraSinQr(numero: number, nota: string): string {
  const sinMas = nota === "" || nota.startsWith("No se encontró ningún QR");
  if (sinMas) return `Factura ${numero}: ${VACIOS.cargaSinQr.titulo}. ${VACIOS.cargaSinQr.explicacion}`;
  return `Factura ${numero}: No se pudo leer el archivo. ${nota}`;
}

/** «Hay 15 líneas en el registro de su sistema y ninguna factura para cruzar» (G4, con «línea» de T19). */
export function tituloDeCruceSinFacturas(lineas: number): string {
  return `Hay ${plural(lineas, "línea", "líneas")} en el registro de su sistema y ninguna factura para cruzar`;
}

/** «Ninguna factura coincide con «Duplicada».» (G5): el nombre del filtro es de la lista de `enrutador.ts`, nunca lo escrito en la dirección. */
export function tituloDeCruceSinResultados(nombreDelFiltro: string): string {
  return `Ninguna factura coincide con «${nombreDelFiltro}».`;
}

/** «Ningún comprobante coincide con «{búsqueda}».» (G11). La búsqueda se pone con `textContent`, nunca como HTML, y llega acotada a 60 caracteres. */
export function tituloDePlanillaSinResultados(busqueda: string): string {
  return `Ningún comprobante coincide con «${busqueda}».`;
}

/** «Mostrando 3 de 21 comprobantes» (G12). */
export function anuncioDeLaBusqueda(visibles: number, total: number): string {
  return `Mostrando ${visibles} de ${total} ${total === 1 ? "comprobante" : "comprobantes"}`;
}

/**
 * Lo que se anuncia al filtrar la mesa de Cruce (WCAG 4.1.3): el filtro y cuántas facturas quedaron. «Solo en el sistema» no cuenta facturas sino renglones del registro.
 */
export function anuncioDeLaMesa(ver: VerDeCruce, visibles: number, total: number): string {
  if (ver === "todas") return `Mesa sin filtro: ${plural(total, "factura", "facturas")}.`;
  const nombre = NOMBRE_DEL_FILTRO_DE_CRUCE[ver];
  if (ver === "sistema") {
    return `Mesa filtrada: ${nombre}, ${visibles === 1 ? "1 renglón del registro que no es una factura recibida" : `${visibles} renglones del registro que no son facturas recibidas`}.`;
  }
  return `Mesa filtrada: ${nombre}, ${visibles === 0 ? "ninguna" : visibles} de ${plural(total, "factura", "facturas")}.`;
}

/** Los números de línea que faltan entre la primera y la última de las listadas (las que repiten una clave o están vacías no se listan). */
export function lineasQueNoSeListan(lineas: readonly number[]): number[] {
  const primera = lineas[0];
  const ultima = lineas[lineas.length - 1];
  if (primera === undefined || ultima === undefined) return [];
  const estan = new Set(lineas);
  const faltan: number[] = [];
  for (let n = primera + 1; n < ultima; n++) if (!estan.has(n)) faltan.push(n);
  return faltan;
}

/** El renglón al pie del papel continuo: qué líneas no se listan (y por qué) y cuántas hay más abajo. */
export function notaDelPapel(salteadas: readonly number[], masAbajo: number): string {
  const partes: string[] = [];
  if (salteadas.length === 1) partes.push(`No se lista la línea ${salteadas[0]}: repite un comprobante o está vacía.`);
  else if (salteadas.length > 1) partes.push(`No se listan las líneas ${unir(salteadas.map(String))}: repiten un comprobante o están vacías.`);
  if (masAbajo > 0) partes.push(`y ${conMiles(masAbajo)} ${masAbajo === 1 ? "línea" : "líneas"} más`);
  return partes.join(" ");
}

/** Fichas de Carga (G9): «01 Facturas recibidas · 21 archivos», «02 Registro del sistema · 15 líneas». */
export function fichaDeFacturasRecibidas(archivos: number): string {
  return `01 Facturas recibidas · ${plural(archivos, "archivo", "archivos")}`;
}
export function fichaDelRegistroDelSistema(lineas: number): string {
  return `02 Registro del sistema · ${plural(lineas, "línea", "líneas")}`;
}

/** Cuerpo del paso 3 de la guía («Lea el resultado»): reemplaza al de hoy, que describía la pantalla anterior (I3). Los títulos de los cuatro pasos no cambian. */
export const GUIA_PASO_3 = "En Cruce, la regla muestra cuántas facturas cierran con su sistema y cuántas no, y por qué. Debajo, la acción del día indica qué hacer primero.";
/** El atajo de la guía a la escena «Conciliado» y su ayuda (I2). */
export const GUIA_ATAJO_CONCILIADO = { enlace: "Ver el lote conciliado", ayuda: "Carga el ejemplo completo y muestra el resultado final." } as const;
