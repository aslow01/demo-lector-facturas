// La «Regla de conciliación» (la especificación de la interfaz, 14.6): los datos de la pieza firma de Cruce, a partir del resultado de `conciliacion.ts` (que no se toca). Funciones puras, sin DOM.
// Todo sale de los datos: ninguna cifra es fija (el lote de ejemplo tiene 21 facturas, pero la regla se prueba de 0 a 300). Acá se decide QUÉ se dice y QUÉ mide cada tramo; dónde cae cada
// cosa en la pantalla (anchos, rem, `ResizeObserver`) lo resuelve la vista con `divisionesDeLaEscala` y `planearTalones`, que reciben el ancho medido.
//
// Número de factura: el número del globo («Factura 4») es la posición de la fila en la planilla, empezando en 1, como la columna «Fila» de la tabla; cambia si se quitan copias.
// La llamada y los avisos de los pasos NO lo usan: nombran la factura por su número de comprobante («N.º 1251») o, si no se leyó, por el nombre del archivo, que no cambia (`referenciaDeLaFactura`).

import {
  conMiles,
  formatearMonto,
  formatearNumeroCmp,
  listarMontos,
  motivosDeLectura,
  pesosPrimero,
  type Comprobante,
} from "./comprobante.ts";
import { diferenciaImporte, filasCargadasDosVeces, type ClaveRepetida, type Conciliacion, type Resultado } from "./conciliacion.ts";
import { letraDe } from "./control.ts";
import { controlesDeFila, totalesPorMoneda, type Fila, type TotalMoneda } from "./planilla.ts";

// ---------------------------------------------------------------- Materiales

/** Los materiales de la zona, en el orden de 14.6.2: del trabajo pendiente («falta») a lo que no se puede («sin QR»). El mismo orden en la regla, la leyenda, los filtros y los talones. */
export const MATERIALES = ["falta", "duplicada", "mal", "revisar", "sinqr"] as const;
export type Material = (typeof MATERIALES)[number];

/** El material de un resultado de conciliación; `null` si la factura cierra (`ya-cargada`). */
export function materialDe(resultado: Resultado): Material | null {
  switch (resultado.tipo) {
    case "ya-cargada":
      return null;
    case "falta":
      return "falta";
    case "duplicada":
      return "duplicada";
    case "otro-importe":
    case "otro-emisor":
      return "mal";
    case "revisar":
      return "revisar";
    case "no-conciliable":
      return "sinqr";
  }
}

/** Texto de cantidad con su sustantivo: «1 factura», «2 facturas». */
export function plural(n: number, uno: string, varios: string): string {
  return `${conMiles(n)} ${n === 1 ? uno : varios}`;
}

/** «a, b y c». */
export function unir(items: readonly string[]): string {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

const PALABRA: Record<Material, readonly [string, string]> = {
  falta: ["Falta cargar", "Falta cargar"],
  duplicada: ["Duplicada", "Duplicadas"],
  mal: ["Mal cargada", "Mal cargadas"],
  revisar: ["Revisar", "Revisar"],
  sinqr: ["Sin QR", "Sin QR"],
};

/** La palabra del material en el DOM (minúscula de oración; las mayúsculas de las placas las pone la hoja de estilos). */
export function palabraDelMaterial(material: Material, cantidad: number): string {
  return PALABRA[material][cantidad === 1 ? 0 : 1];
}

/** El material dentro de la enumeración de la conclusión: «2 por cargar», «2 duplicadas», «2 mal cargadas», «3 para revisar», «1 sin QR» (T3c, T7). */
function enEnumeracion(material: Material, n: number): string {
  switch (material) {
    case "falta":
      return `${n} por cargar`;
    case "duplicada":
      return `${n} ${n === 1 ? "duplicada" : "duplicadas"}`;
    case "mal":
      return `${n} mal ${n === 1 ? "cargada" : "cargadas"}`;
    case "revisar":
      return `${n} para revisar`;
    case "sinqr":
      return `${n} sin QR`;
  }
}

/** Una sola factura que no cierra: qué le pasa. */
const FRASE_DE_UNA: Record<Material, string> = {
  falta: "falta cargar",
  duplicada: "está duplicada",
  mal: "está mal cargada",
  revisar: "hay que revisarla",
  sinqr: "no tiene un QR legible",
};

// ---------------------------------------------------------------- Datos de la regla

export interface TramoDeLaRegla {
  material: Material;
  cantidad: number;
  /** Fracción del total, de 0 a 1 (`--medida`). */
  medida: number;
  /** Los `id` de las filas del tramo, en el orden de la planilla. */
  filas: number[];
  /** Los números de fila (posición, desde 1) del tramo. */
  numeros: number[];
  /** Cómo se nombra cada factura del tramo en la llamada y en los avisos: «N.º 1251», o el nombre del archivo si no se leyó el número (`referenciaDeLaFactura`). Mismo orden que `numeros`. */
  referencias: string[];
  /** Importes por moneda; solo en «falta». */
  importes: TotalMoneda[];
  /** «Falta cargar», «Duplicadas»…: la palabra de la placa y de la leyenda. */
  palabra: string;
  /** La línea corta de la leyenda desde 45 rem (14.14.1, C6, y 14.14.2, T6); vacía si no hay nada que decir. */
  lineaCorta: string;
  /** El nombre accesible del tramo y de su renglón de leyenda (C7): empieza con la palabra visible y dice a dónde lleva. */
  nombre: string;
}

export interface TalonDeLaRegla {
  /** `id` de la fila. */
  id: number;
  /** Posición de la fila en la planilla, desde 1. */
  numero: number;
  /** `null` si la factura cierra. */
  material: Material | null;
  cierra: boolean;
  /** Cierra, pero el sistema tiene el comprobante dos veces («×2»). */
  dosVeces: boolean;
  /** Completada a mano («a mano»). */
  aMano: boolean;
  /** «A», «B», «C», «M» o «?» (sin QR). */
  letra: string;
  /** «N.º 1251», o «Sin QR». */
  numeroCorto: string;
  /** Todo lo que se ve escrito en el talón, en el orden en que se ve: letra, número, placa («×2», «a mano») y el número de factura del globo. */
  visible: string;
  /** El nombre accesible (WCAG 2.5.3): empieza con `visible`, tal cual, y dice a dónde lleva. */
  nombre: string;
}

export type EstadoDeLaRegla = "sin-datos" | "sin-registro" | "sin-facturas" | "medida" | "conciliado";

export interface ReglaDeConciliacion {
  /** `data-estado` (14.11.5), salvo `cuadro-cero`, que es del arranque y no depende de los datos. */
  estado: EstadoDeLaRegla;
  total: number;
  cierran: number;
  noCierran: number;
  /** Fracción de lo que cierra, de 0 a 1 (`--cierran`). */
  medidaCierran: number;
  /** Rótulo de la mordaza: «Cierran» (o «Cierra») y «de 21». `null` sin mordaza. */
  mordaza: { rotulo: string; de: string } | null;
  /** «10 facturas no cierran»: el único lugar de la lámina donde se dice cuántas no cierran. `null` si todas cierran o no hay cruce. */
  cota: string | null;
  /** Un tramo por material con al menos una factura, en el orden de 14.6.2. */
  tramos: TramoDeLaRegla[];
  /** La conclusión para lectores de pantalla (`figcaption`). */
  conclusion: string;
  /** «21 facturas recibidas · 15 líneas en el registro de su sistema» (desde 45 rem); `null` si no hay cruce. */
  meta: string | null;
  /** Todas las facturas, en el orden de la planilla. */
  talones: TalonDeLaRegla[];
}

export interface EntradaDeLaRegla {
  filas: readonly Fila[];
  /** `null` si no hay registro cargado. */
  conciliacion: Conciliacion | null;
  /** Cuántas líneas tiene el registro cargado; `null` si no hay registro. */
  lineasDelRegistro: number | null;
  /** Los comprobantes que el registro trae más de una vez (marcan los talones «×2»). */
  clavesRepetidas?: readonly ClaveRepetida[];
  /** Para decir qué datos están dudosos; por defecto, ahora. */
  hoy?: Date;
}

/** Lo que suman las filas por moneda, pesos primero. */
function importeDe(filas: readonly Fila[]): TotalMoneda[] {
  return totalesPorMoneda(filas).sort((a, b) => pesosPrimero(a.moneda, b.moneda));
}

function listaConPuntos(totales: readonly TotalMoneda[]): string {
  return totales.map((t) => formatearMonto(t.moneda, t.total)).join(" · ");
}

/** «Copia de la 1 y de la 12» (hasta dos números distintos); con más, «Copias de 5 facturas». */
function lineaCortaDeDuplicadas(cantidad: number, originales: readonly number[]): string {
  const unicos = [...new Set(originales)].sort((a, b) => a - b);
  if (unicos.length > 2) return `Copias de ${cantidad} facturas`;
  return `${cantidad === 1 ? "Copia" : "Copias"} de ${unicos.map((n) => `la ${n}`).join(" y de ")}`;
}

/** Los datos dudosos de una fila «para revisar», en el orden de la leyenda: «CUIT · total · fecha». */
function datosDudosos(fila: Fila, hoy: Date): string[] {
  const codigos = new Set(motivosDeLectura(fila.datos, hoy).map((m) => m.codigo));
  const dudosos: string[] = [];
  if (codigos.has("cuit-emisor")) dudosos.push("CUIT");
  if (codigos.has("total")) dudosos.push("total");
  if (codigos.has("fecha") || codigos.has("fecha-futura")) dudosos.push("fecha");
  if (codigos.has("datos-faltantes")) dudosos.push("datos");
  if (codigos.has("version-qr")) dudosos.push("versión del QR");
  if (controlesDeFila(fila, hoy).length > 0) dudosos.push("control");
  return dudosos;
}

function lineaCortaDeRevisar(filas: readonly Fila[], hoy: Date): string {
  const dudosos = new Set<string>();
  for (const f of filas) for (const d of datosDudosos(f, hoy)) dudosos.add(d);
  const orden = ["CUIT", "total", "fecha", "datos", "versión del QR", "control"];
  const ordenados = orden.filter((d) => dudosos.has(d));
  return ordenados.length === 0 ? "datos dudosos" : ordenados.join(" · ");
}

/** «diferencia $ 180,00 · otro emisor» (solo lo que hay). Con varios importes distintos, la suma por moneda. */
function lineaCortaDeMal(filas: readonly Fila[], resultados: readonly Resultado[]): string {
  const partes: string[] = [];
  const porMoneda = new Map<string, number>();
  let conImporte = 0;
  let otroEmisor = 0;
  filas.forEach((fila, i) => {
    const r = resultados[i];
    if (r?.tipo === "otro-emisor") otroEmisor++;
    if (r?.tipo !== "otro-importe") return;
    conImporte++;
    const d = diferenciaImporte(r.importeFila, r.importeRegistro, fila.datos.tipoCmp);
    if (d === null) return;
    const moneda = fila.datos.moneda === "" ? "PES" : fila.datos.moneda;
    porMoneda.set(moneda, (porMoneda.get(moneda) ?? 0) + Math.round(d * 100));
  });
  if (conImporte > 0 && porMoneda.size > 0) {
    const montos = listarMontos([...porMoneda.entries()].map(([moneda, centavos]) => ({ moneda, total: centavos / 100 })));
    partes.push(`${conImporte > 1 ? "diferencia total" : "diferencia"} ${montos}`);
  } else if (conImporte > 0) partes.push("sin importe en la planilla");
  if (otroEmisor > 0) partes.push("otro emisor");
  return partes.join(" · ");
}

function nombreDelTramo(material: Material, cantidad: number, filas: readonly Fila[], resultados: readonly Resultado[], importes: readonly TotalMoneda[]): string {
  const palabra = palabraDelMaterial(material, cantidad);
  const facturas = plural(cantidad, "factura", "facturas");
  let detalle: string;
  switch (material) {
    case "falta": {
      const montos = listarMontos(importes);
      detalle = montos === "" ? facturas : `${facturas}, ${montos}`;
      break;
    }
    case "duplicada":
      detalle = `${facturas} ${cantidad === 1 ? "repetida" : "repetidas"} en la planilla`;
      break;
    case "mal": {
      const importe = resultados.filter((r) => r.tipo === "otro-importe").length;
      const emisor = resultados.filter((r) => r.tipo === "otro-emisor").length;
      const causas = [importe > 0 ? `${importe} con otro importe` : "", emisor > 0 ? `${emisor} con otro emisor` : ""].filter((c) => c !== "");
      detalle = filas.length === 0 ? facturas : `${facturas}, ${unir(causas)}`;
      break;
    }
    case "revisar":
      detalle = `${facturas} con datos dudosos`;
      break;
    case "sinqr":
      detalle = `${facturas} sin código QR legible`;
      break;
  }
  return `${palabra}: ${detalle}. Ver en la mesa.`;
}

function estadoDelTalon(fila: Fila, numeroDelOriginal: number | null, resultado: Resultado, dosVeces: boolean): string {
  switch (resultado.tipo) {
    case "ya-cargada":
      return dosVeces ? "cierra, cargada dos veces en el sistema" : "cierra con el sistema";
    case "falta":
      return "falta cargar";
    case "duplicada":
      return `duplicada de la factura ${numeroDelOriginal ?? "?"}`;
    case "otro-importe":
      return "mal cargada: otro importe";
    case "otro-emisor":
      return "mal cargada: otro emisor";
    case "revisar":
      return "para revisar";
    case "no-conciliable":
      return fila.conQr ? "sin datos suficientes" : "sin QR legible";
  }
}

/** Cómo se nombra una factura donde el número del globo no sirve (cambia al quitar copias): «N.º 1251», o el nombre del archivo si no se leyó el número. */
export function referenciaDeLaFactura(fila: Fila): string {
  return fila.datos.nroCmp === null ? fila.origen : `N.º ${fila.datos.nroCmp}`;
}

function talonDe(fila: Fila, numero: number, resultado: Resultado, numeroDelOriginal: number | null, dosVeces: boolean): TalonDeLaRegla {
  const material = materialDe(resultado);
  const d: Comprobante = fila.datos;
  const sinQr = resultado.tipo === "no-conciliable";
  const numeroCorto = sinQr ? "Sin QR" : `N.º ${d.nroCmp ?? "?"}`;
  const letra = sinQr ? "?" : (letraDe(d.tipoCmp) ?? "?");
  const estado = estadoDelTalon(fila, numeroDelOriginal, resultado, dosVeces);
  const dosVecesVisible = material === null && dosVeces;
  const aMano = fila.editados.length > 0 && !fila.conQr;
  const placa = dosVecesVisible ? " ×2" : aMano ? " a mano" : "";
  const visible = `${letra} ${numeroCorto}${placa} ${numero}`;
  let nombre: string;
  if (sinQr) {
    nombre = `${visible}. Factura ${numero}, ${estado}. Abrir el detalle.`;
  } else {
    const comprobante = `${letra === "?" ? "" : `${letra} `}${formatearNumeroCmp(d.ptoVta, d.nroCmp)}`;
    const monto = d.importe === null ? "" : `, ${formatearMonto(d.moneda === "" ? "PES" : d.moneda, d.importe)}`;
    nombre = `${visible}. Factura ${numero}, ${comprobante}${monto}: ${estado}. Abrir el detalle.`;
  }
  return { id: fila.id, numero, material, cierra: material === null, dosVeces: dosVecesVisible, aMano, letra, numeroCorto, visible, nombre };
}

/** La conclusión para lectores (C5, con las correcciones de T3c y T7). */
function conclusionDe(estado: EstadoDeLaRegla, total: number, cierran: number, noCierran: number, cuentas: Record<Material, number>, lineas: number | null): string {
  switch (estado) {
    case "sin-datos":
      return "";
    case "sin-registro":
      return `${plural(total, "factura recibida", "facturas recibidas")}. Falta el registro de su sistema para cruzar.`;
    case "sin-facturas":
      return `Hay ${plural(lineas ?? 0, "línea", "líneas")} en el registro de su sistema y ninguna factura para cruzar.`;
    case "conciliado":
      return total === 1 ? "La factura cierra con el sistema." : `Las ${conMiles(total)} facturas cierran con el sistema.`;
    case "medida": {
      if (total === 1) {
        const material = MATERIALES.find((m) => cuentas[m] > 0);
        return `La factura no cierra con el sistema: ${material === undefined ? "hay que revisarla" : FRASE_DE_UNA[material]}.`;
      }
      const causas = unir(MATERIALES.filter((m) => cuentas[m] > 0).map((m) => enEnumeracion(m, cuentas[m])));
      if (cierran === 0) return `De ${conMiles(total)} facturas, ninguna cierra con el sistema: ${causas}.`;
      return `De ${conMiles(total)} facturas, ${conMiles(cierran)} ${cierran === 1 ? "cierra" : "cierran"} con el sistema y ${conMiles(noCierran)} no: ${causas}.`;
    }
  }
}

/** Texto de la meta de Cruce (T2): «21 facturas recibidas · 15 líneas en el registro de su sistema». */
export function metaDeCruce(facturas: number, lineas: number): string {
  return `${plural(facturas, "factura recibida", "facturas recibidas")} · ${plural(lineas, "línea", "líneas")} en el registro de su sistema`;
}

/**
 * Arma los datos de la regla. Estados: sin datos (ninguna factura ni registro), facturas sin registro (no hay cruce), registro sin facturas, lote con medida y todas cierran.
 * Una fila sin resultado en `conciliacion` no cuenta (el total es lo que se cruzó).
 */
export function construirRegla(entrada: EntradaDeLaRegla): ReglaDeConciliacion {
  const { filas, conciliacion, lineasDelRegistro } = entrada;
  const hoy = entrada.hoy ?? new Date();
  const vacia = (estado: EstadoDeLaRegla, total: number, conclusion: string): ReglaDeConciliacion => ({
    estado, total, cierran: 0, noCierran: 0, medidaCierran: 0, mordaza: null, cota: null, tramos: [], conclusion, meta: null, talones: [],
  });

  if (filas.length === 0 && lineasDelRegistro === null) return vacia("sin-datos", 0, "");
  if (filas.length === 0) return vacia("sin-facturas", 0, conclusionDe("sin-facturas", 0, 0, 0, cuentasVacias(), lineasDelRegistro));
  if (conciliacion === null || lineasDelRegistro === null) return vacia("sin-registro", filas.length, conclusionDe("sin-registro", filas.length, 0, 0, cuentasVacias(), null));

  const numeroDe = new Map<number, number>();
  filas.forEach((f, i) => numeroDe.set(f.id, i + 1));
  const repetidasEnElSistema = filasCargadasDosVeces(filas, conciliacion, entrada.clavesRepetidas ?? []);

  const cuentas = cuentasVacias();
  const porMaterial = new Map<Material, { filas: Fila[]; resultados: Resultado[] }>();
  const talones: TalonDeLaRegla[] = [];
  let cierran = 0;
  let total = 0;
  for (const fila of filas) {
    const resultado = conciliacion.porFila.get(fila.id);
    if (resultado === undefined) continue;
    total++;
    const material = materialDe(resultado);
    const numero = numeroDe.get(fila.id) ?? 0;
    const original = resultado.tipo === "duplicada" ? (numeroDe.get(resultado.original) ?? null) : null;
    talones.push(talonDe(fila, numero, resultado, original, repetidasEnElSistema.has(fila.id)));
    if (material === null) {
      cierran++;
      continue;
    }
    cuentas[material]++;
    const grupo = porMaterial.get(material) ?? { filas: [], resultados: [] };
    grupo.filas.push(fila);
    grupo.resultados.push(resultado);
    porMaterial.set(material, grupo);
  }

  // Hay facturas, pero la conciliación no tiene resultado para ninguna (quedó de antes): todavía no hay cruce que medir.
  if (total === 0) return vacia("sin-registro", filas.length, conclusionDe("sin-registro", filas.length, 0, 0, cuentasVacias(), null));

  const noCierran = total - cierran;
  const estado: EstadoDeLaRegla = noCierran === 0 && total > 0 ? "conciliado" : "medida";
  const tramos: TramoDeLaRegla[] = [];
  for (const material of MATERIALES) {
    const grupo = porMaterial.get(material);
    if (grupo === undefined) continue;
    const importes = material === "falta" ? importeDe(grupo.filas) : [];
    const originales = material === "duplicada" ? grupo.resultados.flatMap((r) => (r.tipo === "duplicada" ? [numeroDe.get(r.original) ?? 0] : [])) : [];
    const lineaCorta =
      material === "falta"
        ? listaConPuntos(importes)
        : material === "duplicada"
          ? lineaCortaDeDuplicadas(grupo.filas.length, originales)
          : material === "mal"
            ? lineaCortaDeMal(grupo.filas, grupo.resultados)
            : material === "revisar"
              ? lineaCortaDeRevisar(grupo.filas, hoy)
              : "No se leyó el código";
    tramos.push({
      material,
      cantidad: grupo.filas.length,
      medida: grupo.filas.length / total,
      filas: grupo.filas.map((f) => f.id),
      numeros: grupo.filas.map((f) => numeroDe.get(f.id) ?? 0),
      referencias: grupo.filas.map(referenciaDeLaFactura),
      importes,
      palabra: palabraDelMaterial(material, grupo.filas.length),
      lineaCorta,
      nombre: nombreDelTramo(material, grupo.filas.length, grupo.filas, grupo.resultados, importes),
    });
  }

  return {
    estado,
    total,
    cierran,
    noCierran,
    medidaCierran: total === 0 ? 0 : cierran / total,
    mordaza: { rotulo: cierran === 1 ? "Cierra" : "Cierran", de: `de ${conMiles(total)}` },
    cota: noCierran === 0 ? null : `${plural(noCierran, "factura", "facturas")} ${noCierran === 1 ? "no cierra" : "no cierran"}`,
    tramos,
    conclusion: conclusionDe(estado, total, cierran, noCierran, cuentas, lineasDelRegistro),
    meta: metaDeCruce(total, lineasDelRegistro),
    talones,
  };
}

function cuentasVacias(): Record<Material, number> {
  return { falta: 0, duplicada: 0, mal: 0, revisar: 0, sinqr: 0 };
}

// ---------------------------------------------------------------- Escala (14.6.3)

/** Entre marcas de la escala: 6 px (0,375 rem) como mínimo. */
export const SEPARACION_MINIMA_DE_MARCAS_PX = 6;
/** Entre números de la escala: 2,5 rem (40 px) como mínimo. */
export const SEPARACION_MINIMA_DE_NUMEROS_PX = 40;

export interface DivisionesDeLaEscala {
  /** Cada cuántas facturas hay una marca (1, 5, 10, 25, 50, 100…). */
  porMarca: number;
  /** Las marcas, en cantidad de facturas, de 0 hasta el total (múltiplos de `porMarca`). */
  marcas: number[];
  /** Las marcas con número: las mayores que dejan 2,5 rem entre sí y de los extremos y de la lectura (que se ven siempre). */
  conNumero: number[];
  /** `--paso-marca`: la separación entre marcas como fracción del total. */
  pasoMarca: number;
}

/** 1, 5, 10, 25, 50, 100, 250, 500…: el escalón de las marcas (y de los números), cada vez más grande. */
function escalones(): number[] {
  const lista = [1, 5];
  for (let potencia = 10; potencia <= 10_000_000; potencia *= 10) lista.push(potencia, potencia * 2.5, potencia * 5);
  return lista;
}

/**
 * Las marcas y los números de la escala de una regla de `n` facturas que mide `anchoPx`. Una marca por factura si caben a 6 px o más; si no, cada 5, 10, 25 o 50 facturas (la primera
 * que deje 6 px o más entre marcas). Los números van en las marcas mayores que dejan 40 px entre sí (nunca en 0, en el total ni cerca de la lectura, que se ven siempre).
 * Con un ancho o una cantidad que no sirven, nada.
 */
export function divisionesDeLaEscala(n: number, anchoPx: number, lectura?: number): DivisionesDeLaEscala {
  if (!(n >= 1) || !(anchoPx > 0)) return { porMarca: 1, marcas: [], conNumero: [], pasoMarca: 0 };
  const px = (facturas: number): number => (anchoPx * facturas) / n;
  const escalonesPosibles = escalones();
  const porMarca = escalonesPosibles.find((e) => px(e) >= SEPARACION_MINIMA_DE_MARCAS_PX) ?? n;
  const marcas: number[] = [];
  for (let m = 0; m <= n; m += porMarca) marcas.push(m);
  // Los números van en múltiplos de un escalón mayor (al menos 5) que sea múltiplo de la marca y deje 40 px.
  const paraNumeros = escalonesPosibles.find((e) => e >= 5 && e % porMarca === 0 && px(e) >= SEPARACION_MINIMA_DE_NUMEROS_PX) ?? n;
  const lejos = (valor: number, otro: number): boolean => Math.abs(px(valor) - px(otro)) >= SEPARACION_MINIMA_DE_NUMEROS_PX;
  const conNumero = marcas.filter((m) => m > 0 && m < n && m % paraNumeros === 0 && lejos(m, n) && lejos(m, 0) && (lectura === undefined || lejos(m, lectura)));
  return { porMarca, marcas, conNumero, pasoMarca: porMarca / n };
}

// ---------------------------------------------------------------- Talones (14.6.4)

export type ModoDeTalones = "marca" | "riel";

export interface PlanDeTalones {
  modo: ModoDeTalones;
  /** Los talones que se dibujan, en orden. */
  colgados: TalonDeLaRegla[];
  /** Cuántos quedan sin dibujar («y N más»); 0 si no hace falta. Cuando no es 0, siempre es 2 o más. */
  masN: number;
  /** Cuántos entran en el riel. */
  capacidad: number;
}

/**
 * Qué talones se cuelgan, dado el ancho de la regla `anchoPx` y el paso de un talón `pasoPx` (88 px el grande, 62 el chico). Siempre una sola fila.
 *  - `marca`: con `anchoPx / n >= pasoPx` hay lugar para uno por factura, todas, cada una bajo su división.
 *  - `riel`: solo las que no cierran, en el orden de los materiales y, dentro de cada uno, por número de fila. Si son más que la capacidad `C`, se cuelgan `C - 1` y el último lugar es «y N más».
 */
export function planearTalones(talones: readonly TalonDeLaRegla[], opciones: { anchoPx: number; pasoPx: number }): PlanDeTalones {
  const { anchoPx, pasoPx } = opciones;
  const capacidad = Math.max(1, Math.floor(anchoPx / Math.max(1, pasoPx)));
  const n = talones.length;
  if (n > 0 && anchoPx / n >= pasoPx) return { modo: "marca", colgados: [...talones], masN: 0, capacidad };
  const orden = (m: Material | null): number => (m === null ? MATERIALES.length : MATERIALES.indexOf(m));
  const abiertos = talones.filter((t) => !t.cierra).sort((a, b) => orden(a.material) - orden(b.material) || a.numero - b.numero);
  if (abiertos.length <= capacidad) return { modo: "riel", colgados: abiertos, masN: 0, capacidad };
  const colgados = abiertos.slice(0, capacidad - 1);
  return { modo: "riel", colgados, masN: abiertos.length - colgados.length, capacidad };
}

/** El talón «y N más»: lo visible y su nombre accesible (C10). */
export function textoDelTalonMas(n: number): { visible: string; nombre: string } {
  return { visible: `y ${conMiles(n)} más`, nombre: `y ${conMiles(n)} más: ver en la mesa las ${conMiles(n)} facturas que no cierran y no se muestran aquí.` };
}

