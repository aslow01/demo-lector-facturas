// La «Regla de saldo» de Pagos (la especificación de la interfaz, 14.9): los datos de la pieza firma de Pagos a partir de `cuentas-a-pagar.ts` (que no se toca). Funciones puras, sin DOM.
//
// MIDE PESOS, no facturas (corregido en T3c): el total de la caja es la suma de los importes de las facturas que se concilian (todas en pesos: el extracto no trae moneda), la mordaza
// es lo pagado a esas facturas y la zona es lo que falta pagar, partida en tramos: impagas recientes, con pago parcial y con N días o más (con prioridad la antigüedad, así cada factura
// está en un solo tramo). La cifra monumental es lo que FALTA pagar, sin tambores. Todo se calcula en centavos enteros para que las sumas cuadren.
//
// Cada total se puede reconstruir desde la pantalla (14.9.4): `resumenFueraDePagos` dice cuántas facturas de la planilla quedan afuera y por qué.

import { textoDias } from "./antiguedad.ts";
import { conMiles, formatearMonto } from "./comprobante.ts";
import type { CodigoDeOmision, ConciliacionPagos, FacturaOmitida } from "./cuentas-a-pagar.ts";
import type { Fila } from "./planilla.ts";
import { plural, unir } from "./regla.ts";

function centavos(importe: number): number {
  return Math.round(importe * 100);
}

/** `$ 215.935,65` desde centavos enteros. */
export function enPesos(cantidadEnCentavos: number): string {
  return formatearMonto("PES", cantidadEnCentavos / 100);
}

/** Un número de la escala: sin «,00» si es redondo (`$ 100.000`), con sus centavos si no (el total: `$ 577.426,19`). Más corto, y las marcas no se pisan. */
export function enPesosDeLaEscala(cantidadEnCentavos: number): string {
  return cantidadEnCentavos % 100 === 0 ? enPesos(cantidadEnCentavos).replace(/,00$/, "") : enPesos(cantidadEnCentavos);
}

export type MaterialDeSaldo = "impaga" | "parcial" | "antigua";
export type EstadoDeLaReglaDeSaldo = "sin-extracto" | "sin-facturas" | "medida" | "todo-pagado";

export interface TramoDeSaldo {
  material: MaterialDeSaldo;
  cantidad: number;
  /** Lo que falta pagar de estas facturas (en parcial y antigua, su saldo). */
  saldoCentavos: number;
  /** Fracción del total en pesos, de 0 a 1 (`--medida`). */
  medida: number;
  /** Los `id` de las facturas (los de las filas de la planilla). */
  filas: number[];
  palabra: string;
  /** El importe que lleva la leyenda: «$ 184.835,40». */
  importe: string;
  /** Nombre accesible del tramo y de su renglón de leyenda (E2): empieza con la palabra visible. */
  nombre: string;
}

export interface ReglaDeSaldo {
  estado: EstadoDeLaReglaDeSaldo;
  /** Facturas que se concilian (todas en pesos). */
  facturas: number;
  totalCentavos: number;
  pagadoCentavos: number;
  faltaCentavos: number;
  /** Fracción de lo pagado sobre el total, de 0 a 1 (`--pagado`). */
  medidaPagado: number;
  /** Facturas impagas o con pago parcial: lo que dice la cota y el contador del lateral. */
  porPagar: number;
  rotuloDeLaCifra: string;
  /** «$ 215.935,65», o «Todo pagado». */
  cifra: string;
  /** «Pagado $ … de $ … · 16 facturas en pesos · …». */
  lectura: string;
  /** «9 facturas por pagar»: el único lugar donde se dice la cantidad. `null` si no hay nada por pagar. */
  cota: string | null;
  mordaza: { rotulo: string; importe: string } | null;
  tramos: TramoDeSaldo[];
  titulo: string;
  conclusion: string;
  notaDeMonedas: string;
}

export interface EntradaDeLaReglaDeSaldo {
  /** `null` si no hay extracto cargado. */
  conciliacion: ConciliacionPagos | null;
  /** El umbral de antigüedad en días (el mismo que usó el cruce). */
  umbral: number;
}

export const NOTA_DE_MONEDAS = "Solo se concilian facturas en pesos: el extracto no trae moneda.";

function palabraDe(material: MaterialDeSaldo, cantidad: number, umbral: number): string {
  if (material === "impaga") return cantidad === 1 ? "Impaga reciente" : "Impagas recientes";
  if (material === "parcial") return "Con pago parcial";
  return `Con ${textoDias(umbral)} o más`;
}

/** Los tres tramos llevan al mismo lugar (la tabla filtrada por «falta pagar»): el nombre lo dice, para no prometer un filtro propio que no existe (2.4.4). */
export const DESTINO_DE_LOS_TRAMOS = "Ver en la tabla las que faltan pagar.";

function nombreDe(material: MaterialDeSaldo, cantidad: number, saldo: number, umbral: number): string {
  const palabra = palabraDe(material, cantidad, umbral);
  const facturas = plural(cantidad, "factura", "facturas");
  return `${palabra}: ${facturas}, ${material === "parcial" ? "saldo " : ""}${enPesos(saldo)}. ${DESTINO_DE_LOS_TRAMOS}`;
}

function lecturaDe(total: number, pagado: number, facturas: number, pagos: number, sumaDelExtracto: number): string {
  const base = `Pagado ${enPesos(pagado)} de ${enPesos(total)} · ${plural(facturas, "factura en pesos", "facturas en pesos")}`;
  const delExtracto = pagos === 0 ? "ningún pago en el extracto" : plural(pagos, "pago", "pagos") + " en el extracto";
  if (sumaDelExtracto === pagado) return `${base} · ${delExtracto}`;
  return `${base} · el extracto suma ${enPesos(sumaDelExtracto)} en ${plural(pagos, "pago", "pagos")}: la diferencia está en las excepciones`;
}

function conclusionDe(estado: EstadoDeLaReglaDeSaldo, facturas: number, total: number, falta: number, pagado: number, tramos: readonly TramoDeSaldo[], umbral: number): string {
  if (estado === "todo-pagado") return facturas === 1 ? "La factura en pesos está pagada." : `Las ${conMiles(facturas)} facturas en pesos están pagadas.`;
  const causas = unir(
    tramos.map((t) => {
      const n = t.cantidad;
      if (t.material === "impaga") return `${n} ${n === 1 ? "impaga reciente" : "impagas recientes"}`;
      if (t.material === "parcial") return `${n} con pago parcial`;
      return `${n} con ${textoDias(umbral)} o más`;
    }),
  );
  return `Falta pagar ${enPesos(falta)} de ${enPesos(total)} en ${plural(facturas, "factura en pesos", "facturas en pesos")}: ${causas}. Se pagaron ${enPesos(pagado)}.`;
}

/**
 * Arma los datos de la regla de saldo. Sin extracto, sin facturas que se puedan conciliar, con algo por pagar (incluido «nada pagado») o con todo pagado.
 * Una factura pagada con una diferencia de centavos dentro de la tolerancia está pagada: su saldo no entra en «falta pagar».
 */
export function construirReglaDeSaldo(entrada: EntradaDeLaReglaDeSaldo): ReglaDeSaldo {
  const { conciliacion, umbral } = entrada;
  const vacia = (estado: EstadoDeLaReglaDeSaldo): ReglaDeSaldo => ({
    estado, facturas: 0, totalCentavos: 0, pagadoCentavos: 0, faltaCentavos: 0, medidaPagado: 0, porPagar: 0,
    rotuloDeLaCifra: "Falta pagar", cifra: "", lectura: "", cota: null, mordaza: null, tramos: [], titulo: "Resultado de los pagos", conclusion: "", notaDeMonedas: NOTA_DE_MONEDAS,
  });
  if (conciliacion === null) return vacia("sin-extracto");
  if (conciliacion.facturas.length === 0) return vacia("sin-facturas");

  const acumulado: Record<MaterialDeSaldo, { filas: number[]; saldo: number }> = {
    impaga: { filas: [], saldo: 0 },
    parcial: { filas: [], saldo: 0 },
    antigua: { filas: [], saldo: 0 },
  };
  let total = 0;
  let pagado = 0;
  for (const s of conciliacion.facturas) {
    total += centavos(s.factura.importe);
    pagado += centavos(s.pagado);
    if (s.estado === "pagada") continue;
    // La antigüedad tiene prioridad: así cada factura está en un solo tramo.
    const material: MaterialDeSaldo = s.antigua ? "antigua" : s.estado === "parcial" ? "parcial" : "impaga";
    acumulado[material].filas.push(s.factura.id);
    acumulado[material].saldo += centavos(s.saldo);
  }
  const orden: MaterialDeSaldo[] = ["impaga", "parcial", "antigua"];
  const tramos: TramoDeSaldo[] = orden
    .filter((m) => acumulado[m].filas.length > 0)
    .map((m) => {
      const { filas, saldo } = acumulado[m];
      return {
        material: m,
        cantidad: filas.length,
        saldoCentavos: saldo,
        medida: total === 0 ? 0 : saldo / total,
        filas,
        palabra: palabraDe(m, filas.length, umbral),
        importe: enPesos(saldo),
        nombre: nombreDe(m, filas.length, saldo, umbral),
      };
    });
  const porPagar = tramos.reduce((s, t) => s + t.cantidad, 0);
  const falta = tramos.reduce((s, t) => s + t.saldoCentavos, 0);
  const facturas = conciliacion.facturas.length;
  const estado: EstadoDeLaReglaDeSaldo = porPagar === 0 ? "todo-pagado" : "medida";
  const sumaDelExtracto = conciliacion.pagos.reduce((s, p) => s + centavos(p.pago.importe), 0);

  return {
    estado,
    facturas,
    totalCentavos: total,
    pagadoCentavos: pagado,
    faltaCentavos: falta,
    medidaPagado: total === 0 ? 0 : Math.min(1, pagado / total),
    porPagar,
    rotuloDeLaCifra: "Falta pagar",
    cifra: estado === "todo-pagado" ? "Todo pagado" : enPesos(falta),
    lectura: lecturaDe(total, pagado, facturas, conciliacion.pagos.length, sumaDelExtracto),
    cota: porPagar === 0 ? null : `${plural(porPagar, "factura", "facturas")} por pagar`,
    mordaza: { rotulo: "Pagado", importe: enPesos(pagado) },
    tramos,
    titulo: "Resultado de los pagos",
    conclusion: conclusionDe(estado, facturas, total, falta, pagado, tramos, umbral),
    notaDeMonedas: NOTA_DE_MONEDAS,
  };
}

// ---------------------------------------------------------------- Escala en pesos

/** Entre marcas de la escala: 6 px como mínimo. Entre números: 5 rem (80 px), porque los importes son anchos. */
export const SEPARACION_MINIMA_DE_MARCAS_EN_PESOS_PX = 6;
export const SEPARACION_MINIMA_DE_NUMEROS_EN_PESOS_PX = 80;

export interface DivisionesEnPesos {
  /** El paso redondo de las marcas, en centavos (1, 2 o 5 por una potencia de diez). */
  pasoCentavos: number;
  /** Las marcas, en centavos, de 0 hasta el último múltiplo del paso que no pasa del total. */
  marcas: number[];
  /** Las marcas con número: múltiplos de un escalón redondo mayor, a 5 rem o más entre sí y del total. Nunca el $ 0 ni el total (se ven siempre). */
  conNumero: number[];
  /** `--paso-marca`: la separación entre marcas como fracción del total. */
  pasoMarca: number;
}

function escalonesRedondos(): number[] {
  const lista: number[] = [];
  for (let potencia = 1; potencia <= 10 ** 13; potencia *= 10) lista.push(potencia, potencia * 2, potencia * 5);
  return lista;
}

/**
 * Las marcas y los números de la escala de una regla de saldo cuyo total es `totalCentavos` y que mide `anchoPx`. El paso es el primero de 1, 2 o 5 por una potencia de diez que deja
 * 6 px o más entre marcas. Con un total o un ancho que no sirven, nada.
 */
export function divisionesEnPesos(totalCentavos: number, anchoPx: number): DivisionesEnPesos {
  if (!(totalCentavos > 0) || !(anchoPx > 0)) return { pasoCentavos: 1, marcas: [], conNumero: [], pasoMarca: 0 };
  const px = (c: number): number => (anchoPx * c) / totalCentavos;
  const escalones = escalonesRedondos();
  const paso = escalones.find((e) => px(e) >= SEPARACION_MINIMA_DE_MARCAS_EN_PESOS_PX) ?? totalCentavos;
  const marcas: number[] = [];
  for (let m = 0; m <= totalCentavos; m += paso) marcas.push(m);
  const paraNumeros = escalones.find((e) => e >= paso && e % paso === 0 && px(e) >= SEPARACION_MINIMA_DE_NUMEROS_EN_PESOS_PX) ?? totalCentavos;
  const conNumero = marcas.filter((m) => m > 0 && m < totalCentavos && m % paraNumeros === 0 && px(totalCentavos - m) >= SEPARACION_MINIMA_DE_NUMEROS_EN_PESOS_PX);
  return { pasoCentavos: paso, marcas, conNumero, pasoMarca: paso / totalCentavos };
}

// ---------------------------------------------------------------- Lo que queda afuera (14.9.4)

export type MotivoDeExclusion = CodigoDeOmision;

export interface GrupoDeOmitidas {
  motivo: MotivoDeExclusion;
  cantidad: number;
  /** El título del grupo en la pieza «Facturas que no se concilian»: «En dólares · 2». */
  titulo: string;
  /** Para el renglón de totales: «2 en dólares». */
  etiqueta: string;
  /** Los `id` de las filas de la planilla. */
  ids: number[];
}

export interface ResumenFueraDePagos {
  planilla: number;
  conciliadas: number;
  afuera: number;
  /** En el orden de E12 (dólares, copias, sin importe, faltan datos, notas de crédito, bajo la tolerancia). */
  grupos: GrupoDeOmitidas[];
  /** «21 facturas en la planilla: 16 se concilian con pagos y 5 quedan afuera (2 copias, 1 en dólares, 1 sin importe y 1 más)», sin el enlace. */
  texto: string;
  /** «Ver por qué»; `null` si no queda ninguna afuera. */
  enlace: string | null;
  nombreDelEnlace: string | null;
}

/** El orden de la pieza y de los desempates. */
const ORDEN_DE_MOTIVOS: readonly MotivoDeExclusion[] = ["otra-moneda", "copia", "sin-importe", "faltan-datos", "nota-de-credito", "bajo-tolerancia"];

function tituloYEtiqueta(motivo: MotivoDeExclusion, n: number, enDolares: boolean): { titulo: string; etiqueta: string } {
  switch (motivo) {
    case "otra-moneda":
      return { titulo: `${enDolares ? "En dólares" : "En otra moneda"} · ${n}`, etiqueta: `${n} ${enDolares ? "en dólares" : "en otra moneda"}` };
    case "copia":
      return { titulo: `Copias en la planilla · ${n}`, etiqueta: `${n} ${n === 1 ? "copia" : "copias"}` };
    case "sin-importe":
      return { titulo: `Sin importe · ${n}`, etiqueta: `${n} sin importe` };
    case "faltan-datos":
      return { titulo: `Faltan datos del comprobante · ${n}`, etiqueta: `${n} sin todos los datos` };
    case "nota-de-credito":
      return { titulo: `Notas de crédito · ${n}`, etiqueta: `${n} ${n === 1 ? "nota de crédito" : "notas de crédito"}` };
    case "bajo-tolerancia":
      return { titulo: `Importe por debajo de la tolerancia · ${n}`, etiqueta: `${n} con importe por debajo de la tolerancia` };
  }
}

/**
 * Agrupa por motivo las facturas que quedan afuera de Pagos y arma el renglón de totales (E11). `filas` sirve para saber si lo que está en otra moneda es solo dólares; `planilla` es el total
 * de facturas de la planilla (por defecto, `filas.length`). Siempre vale `planilla = conciliadas + afuera`.
 */
export function resumenFueraDePagos(omitidas: readonly FacturaOmitida[], filas: readonly Fila[], planilla: number = filas.length): ResumenFueraDePagos {
  const porMotivo = new Map<MotivoDeExclusion, number[]>();
  for (const o of omitidas) {
    const motivo = o.codigo;
    porMotivo.set(motivo, [...(porMotivo.get(motivo) ?? []), o.id]);
  }
  const grupos: GrupoDeOmitidas[] = ORDEN_DE_MOTIVOS.filter((m) => porMotivo.has(m)).map((motivo) => {
    const ids = porMotivo.get(motivo) ?? [];
    const monedas = ids.map((id) => filas.find((f) => f.id === id)?.datos.moneda ?? "");
    const enDolares = monedas.length > 0 && monedas.every((m) => m === "DOL");
    return { motivo, cantidad: ids.length, ids, ...tituloYEtiqueta(motivo, ids.length, enDolares) };
  });
  const afuera = omitidas.length;
  const conciliadas = Math.max(0, planilla - afuera);
  if (afuera === 0) {
    return {
      planilla, conciliadas, afuera, grupos,
      texto: planilla === 1 ? "La factura de la planilla se concilia con pagos." : `Las ${conMiles(planilla)} facturas de la planilla se concilian con pagos.`,
      enlace: null,
      nombreDelEnlace: null,
    };
  }
  const principales = [...grupos].sort((a, b) => b.cantidad - a.cantidad || ORDEN_DE_MOTIVOS.indexOf(a.motivo) - ORDEN_DE_MOTIVOS.indexOf(b.motivo)).slice(0, 3);
  const nombrados = principales.reduce((s, g) => s + g.cantidad, 0);
  const resto = grupos.length > principales.length ? ` y ${afuera - nombrados} más` : "";
  const texto =
    `${plural(planilla, "factura", "facturas")} en la planilla: ` +
    `${conMiles(conciliadas)} ${conciliadas === 1 ? "se concilia" : "se concilian"} con pagos y ` +
    `${conMiles(afuera)} ${afuera === 1 ? "queda" : "quedan"} afuera (${principales.map((g) => g.etiqueta).join(", ")}${resto})`;
  return {
    planilla,
    conciliadas,
    afuera,
    grupos,
    texto,
    enlace: "Ver por qué",
    nombreDelEnlace: `Ver por qué ${afuera === 1 ? "queda" : "quedan"} afuera ${plural(afuera, "factura", "facturas")}`,
  };
}

