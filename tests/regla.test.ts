// La «Regla de conciliación» (14.6): los datos de la pieza firma de Cruce, a partir de `conciliacion.ts`. Se prueba con el lote de ejemplo (21 facturas) y con lotes armados a mano de
// 0, 1, 11 y 300 facturas (la «prueba de escala», que no es un dato de uso). Los números son los de la especificación: 11 cierran de 21; 2 por cargar, 2 duplicadas, 2 mal cargadas, 3 para
// revisar y 1 sin QR.
import { describe, expect, it } from "vitest";
import { comprobanteVacio } from "../src/comprobante.ts";
import { conciliar, leerRegistro, type Conciliacion, type Resultado } from "../src/conciliacion.ts";
import { generarEjemplosCompletos, registroEjemploCompleto } from "../src/ejemplos.ts";
import { crearFila, type Fila } from "../src/planilla.ts";
import { leerUrlQr } from "../src/qr-arca.ts";
import {
  MATERIALES,
  construirRegla,
  divisionesDeLaEscala,
  materialDe,
  planearTalones,
  textoDelTalonMas,
  type EntradaDeLaRegla,
  type Material,
} from "../src/regla.ts";

const HOY = new Date(2026, 10, 12, 12);

function loteDeEjemplo(): { filas: Fila[]; conciliacion: Conciliacion; lineas: number; clavesRepetidas: ReturnType<typeof leer>["clavesRepetidas"] } {
  const filas = generarEjemplosCompletos(HOY).map((e, i) => {
    if (e.url === null) return crearFila(i + 1, e.origen, null, "", e.caso);
    const c = leerUrlQr(e.url);
    if (c instanceof Error) throw c;
    return crearFila(i + 1, e.origen, c, "", e.caso);
  });
  const lectura = leer(registroEjemploCompleto());
  return { filas, conciliacion: conciliar(filas, lectura.registros, HOY), lineas: lectura.registros.length, clavesRepetidas: lectura.clavesRepetidas };
}

function leer(texto: string) {
  const r = leerRegistro(texto);
  if (r instanceof Error) throw r;
  return r;
}

function entradaDeEjemplo(): EntradaDeLaRegla {
  const l = loteDeEjemplo();
  return { filas: l.filas, conciliacion: l.conciliacion, lineasDelRegistro: l.lineas, clavesRepetidas: l.clavesRepetidas, hoy: HOY };
}

/** Un lote armado a mano: `cuentas` dice cuántas facturas de cada resultado. Todas en pesos y con números distintos. */
function sintetico(cuentas: Partial<Record<Resultado["tipo"], number>>, lineas = 10): EntradaDeLaRegla {
  const filas: Fila[] = [];
  const porFila = new Map<number, Resultado>();
  let id = 0;
  for (const [tipo, cantidad] of Object.entries(cuentas) as [Resultado["tipo"], number][]) {
    for (let i = 0; i < cantidad; i++) {
      id++;
      const c = { ...comprobanteVacio(), cuit: "30990000014", tipoCmp: 1, ptoVta: 1, nroCmp: id, fecha: "2026-10-01", importe: 1000 + id, moneda: "PES" };
      filas.push(crearFila(id, `ejemplo-${id}.png`, tipo === "no-conciliable" ? null : c));
      porFila.set(id, resultadoDe(tipo, id));
    }
  }
  return { filas, conciliacion: { porFila, soloEnRegistro: [] }, lineasDelRegistro: lineas, hoy: HOY };
}

function resultadoDe(tipo: Resultado["tipo"], id: number): Resultado {
  switch (tipo) {
    case "otro-importe":
      return { tipo, importeFila: 1000 + id, importeRegistro: 900 + id };
    case "otro-emisor":
      return { tipo, cuitRegistro: "30990000022" };
    case "duplicada":
      return { tipo, original: 1 };
    case "ya-cargada":
    case "falta":
    case "revisar":
    case "no-conciliable":
      return { tipo };
  }
}

describe("materialDe: cada resultado tiene un solo material (14.6.2)", () => {
  it("lo que cierra no tiene material", () => {
    expect(materialDe({ tipo: "ya-cargada" })).toBeNull();
    expect(materialDe({ tipo: "ya-cargada", copias: [1, 1] })).toBeNull();
  });
  it("los demás, el suyo; «mal cargada» junta otro importe y otro emisor", () => {
    expect(materialDe({ tipo: "falta" })).toBe("falta");
    expect(materialDe({ tipo: "duplicada", original: 1 })).toBe("duplicada");
    expect(materialDe({ tipo: "otro-importe", importeFila: 1, importeRegistro: 2 })).toBe("mal");
    expect(materialDe({ tipo: "otro-emisor", cuitRegistro: "30990000014" })).toBe("mal");
    expect(materialDe({ tipo: "revisar" })).toBe("revisar");
    expect(materialDe({ tipo: "no-conciliable" })).toBe("sinqr");
  });
  it("el orden es el de 14.6.2", () => {
    expect([...MATERIALES]).toEqual(["falta", "duplicada", "mal", "revisar", "sinqr"]);
  });
});

describe("el lote de ejemplo (21 facturas)", () => {
  const regla = construirRegla(entradaDeEjemplo());

  it("11 de 21 cierran y 10 no, con los cinco tramos en el orden de la especificación", () => {
    expect(regla.estado).toBe("medida");
    expect(regla.total).toBe(21);
    expect(regla.cierran).toBe(11);
    expect(regla.noCierran).toBe(10);
    expect(regla.tramos.map((t) => [t.material, t.cantidad])).toEqual([["falta", 2], ["duplicada", 2], ["mal", 2], ["revisar", 3], ["sinqr", 1]]);
  });

  it("las medidas salen de los datos: la de cada tramo es su parte del total y las de todos suman 1", () => {
    expect(regla.medidaCierran).toBeCloseTo(11 / 21, 10);
    for (const t of regla.tramos) expect(t.medida).toBeCloseTo(t.cantidad / 21, 10);
    const suma = regla.medidaCierran + regla.tramos.reduce((s, t) => s + t.medida, 0);
    expect(suma).toBeCloseTo(1, 10);
  });

  it("la mordaza y la cota dicen lo que dicen en 14.6.1; la cantidad que no cierra se dice solo en la cota", () => {
    expect(regla.mordaza).toEqual({ rotulo: "Cierran", de: "de 21" });
    expect(regla.cota).toBe("10 facturas no cierran");
  });

  it("la conclusión para lectores es la de T7 (14.14.2): «por cargar», con la lista de materiales en orden", () => {
    expect(regla.conclusion).toBe("De 21 facturas, 11 cierran con el sistema y 10 no: 2 por cargar, 2 duplicadas, 2 mal cargadas, 3 para revisar y 1 sin QR.");
  });

  it("la meta es la de T2: facturas recibidas y líneas del registro", () => {
    expect(regla.meta).toBe("21 facturas recibidas · 15 líneas en el registro de su sistema");
  });

  it("cada tramo lleva su palabra, su línea corta y su nombre accesible (C6, C7)", () => {
    const [falta, duplicada, mal, revisar, sinqr] = regla.tramos;
    expect(falta?.palabra).toBe("Falta cargar");
    expect(falta?.lineaCorta).toBe("$ 6.120,00 · US$ 1.250,00");
    expect(falta?.nombre).toBe("Falta cargar: 2 facturas, $ 6.120,00 y US$ 1.250,00. Ver en la mesa.");
    expect(duplicada?.palabra).toBe("Duplicadas");
    expect(duplicada?.lineaCorta).toBe("Copias de la 1 y de la 12");
    expect(duplicada?.nombre).toBe("Duplicadas: 2 facturas repetidas en la planilla. Ver en la mesa.");
    expect(mal?.palabra).toBe("Mal cargadas");
    expect(mal?.lineaCorta).toBe("diferencia $ 180,00 · otro emisor");
    expect(mal?.nombre).toBe("Mal cargadas: 2 facturas, 1 con otro importe y 1 con otro emisor. Ver en la mesa.");
    expect(revisar?.palabra).toBe("Revisar");
    expect(revisar?.lineaCorta).toBe("CUIT · total · fecha");
    expect(revisar?.nombre).toBe("Revisar: 3 facturas con datos dudosos. Ver en la mesa.");
    expect(sinqr?.palabra).toBe("Sin QR");
    expect(sinqr?.lineaCorta).toBe("No se leyó el código");
    expect(sinqr?.nombre).toBe("Sin QR: 1 factura sin código QR legible. Ver en la mesa.");
  });

  it("los números de fila de cada tramo son posiciones en la planilla, desde 1", () => {
    const porMaterial = Object.fromEntries(regla.tramos.map((t) => [t.material, t.numeros]));
    expect(porMaterial).toEqual({ falta: [4, 7], duplicada: [5, 21], mal: [2, 6], revisar: [8, 9, 10], sinqr: [11] });
  });

  it("hay un talón por factura, en el orden de la planilla, y solo cierran los que cierran", () => {
    expect(regla.talones).toHaveLength(21);
    expect(regla.talones.map((t) => t.numero)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    expect(regla.talones.filter((t) => t.cierra)).toHaveLength(11);
  });

  it("el talón dice lo visible y el nombre accesible empieza con eso (T9, T10)", () => {
    const t4 = regla.talones[3];
    expect(t4?.letra).toBe("A");
    expect(t4?.numeroCorto).toBe("N.º 1251");
    expect(t4?.visible).toBe("A N.º 1251 4");
    expect(t4?.nombre).toBe("A N.º 1251 4. Factura 4, A 0003-00001251, US$ 1.250,00: falta cargar. Abrir el detalle.");
    const t11 = regla.talones[10];
    expect(t11?.letra).toBe("?");
    expect(t11?.numeroCorto).toBe("Sin QR");
    expect(t11?.visible).toBe("? Sin QR 11");
    expect(t11?.nombre).toBe("? Sin QR 11. Factura 11, sin QR legible. Abrir el detalle.");
    expect(regla.talones[4]?.nombre).toContain("duplicada de la factura 1");
    expect(regla.talones[1]?.nombre).toContain("mal cargada: otro importe");
    expect(regla.talones[5]?.nombre).toContain("mal cargada: otro emisor");
    expect(regla.talones[7]?.nombre).toContain("para revisar");
    expect(regla.talones[0]?.nombre).toContain("cierra");
  });

  it("WCAG 2.5.3: el nombre accesible de CADA talón empieza con todo su texto visible (letra, número, placa y globo), en el mismo orden", () => {
    for (const t of regla.talones) {
      const placa = t.dosVeces ? " ×2" : t.aMano ? " a mano" : "";
      expect(t.visible).toBe(`${t.letra} ${t.numeroCorto}${placa} ${t.numero}`);
      expect(t.nombre.startsWith(`${t.visible}. `), t.nombre).toBe(true);
    }
  });

  it("la factura que el sistema trae dos veces cierra y lo dice («×2»)", () => {
    const t3 = regla.talones[2];
    expect(t3?.cierra).toBe(true);
    expect(t3?.dosVeces).toBe(true);
    expect(t3?.nombre).toContain("cierra, cargada dos veces en el sistema");
    expect(regla.talones.filter((t) => t.dosVeces)).toHaveLength(1);
  });

  it("no depende del orden de ejecución: dos veces da lo mismo", () => {
    expect(construirRegla(entradaDeEjemplo())).toEqual(regla);
  });
});

describe("los estados límite (14.6.5)", () => {
  it("sin datos: ni facturas ni registro", () => {
    const r = construirRegla({ filas: [], conciliacion: null, lineasDelRegistro: null });
    expect(r.estado).toBe("sin-datos");
    expect(r.total).toBe(0);
    expect(r.tramos).toEqual([]);
    expect(r.mordaza).toBeNull();
    expect(r.cota).toBeNull();
    expect(r.meta).toBeNull();
  });

  it("facturas sin registro: no hay cruce, y la conclusión dice qué falta", () => {
    const { filas } = loteDeEjemplo();
    const r = construirRegla({ filas, conciliacion: null, lineasDelRegistro: null, hoy: HOY });
    expect(r.estado).toBe("sin-registro");
    expect(r.total).toBe(21);
    expect(r.mordaza).toBeNull();
    expect(r.tramos).toEqual([]);
    expect(r.conclusion).toBe("21 facturas recibidas. Falta el registro de su sistema para cruzar.");
    const una = construirRegla({ filas: filas.slice(0, 1), conciliacion: null, lineasDelRegistro: null });
    expect(una.conclusion).toBe("1 factura recibida. Falta el registro de su sistema para cruzar.");
  });

  it("registro sin facturas", () => {
    const r = construirRegla({ filas: [], conciliacion: { porFila: new Map(), soloEnRegistro: [] }, lineasDelRegistro: 15 });
    expect(r.estado).toBe("sin-facturas");
    expect(r.total).toBe(0);
    expect(r.conclusion).toBe("Hay 15 líneas en el registro de su sistema y ninguna factura para cruzar.");
    expect(construirRegla({ filas: [], conciliacion: null, lineasDelRegistro: 1 }).conclusion).toBe("Hay 1 línea en el registro de su sistema y ninguna factura para cruzar.");
  });

  it("con registro y facturas, pero la conciliación todavía no está: se trata como sin registro", () => {
    const { filas } = loteDeEjemplo();
    expect(construirRegla({ filas, conciliacion: null, lineasDelRegistro: 15 }).estado).toBe("sin-registro");
  });

  it("con filas pero sin ningún resultado para ellas (conciliación vieja): no hay cruce, y nunca dice «De 0 facturas»", () => {
    const { filas } = loteDeEjemplo();
    const r = construirRegla({ filas, conciliacion: { porFila: new Map(), soloEnRegistro: [] }, lineasDelRegistro: 15, hoy: HOY });
    expect(r.estado).toBe("sin-registro");
    expect(r.total).toBe(21);
    expect(r.conclusion).not.toMatch(/De 0/);
    expect(r.mordaza).toBeNull();
    expect(r.talones).toEqual([]);
  });

  it("una factura que cierra: conciliado", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 1 }));
    expect(r.estado).toBe("conciliado");
    expect(r).toMatchObject({ total: 1, cierran: 1, noCierran: 0, cota: null, tramos: [] });
    expect(r.mordaza).toEqual({ rotulo: "Cierra", de: "de 1" });
    expect(r.conclusion).toBe("La factura cierra con el sistema.");
  });

  it("una factura que no cierra: toda la caja es el tramo de su material", () => {
    const r = construirRegla(sintetico({ falta: 1 }));
    expect(r.estado).toBe("medida");
    expect(r.cierran).toBe(0);
    expect(r.medidaCierran).toBe(0);
    expect(r.mordaza).toEqual({ rotulo: "Cierran", de: "de 1" });
    expect(r.cota).toBe("1 factura no cierra");
    expect(r.tramos).toHaveLength(1);
    expect(r.tramos[0]?.medida).toBe(1);
    expect(r.conclusion).toBe("La factura no cierra con el sistema: falta cargar.");
    expect(construirRegla(sintetico({ "otro-importe": 1 })).conclusion).toBe("La factura no cierra con el sistema: está mal cargada.");
    expect(construirRegla(sintetico({ revisar: 1 })).conclusion).toBe("La factura no cierra con el sistema: hay que revisarla.");
    expect(construirRegla(sintetico({ "no-conciliable": 1 })).conclusion).toBe("La factura no cierra con el sistema: no tiene un QR legible.");
  });

  it("todas cierran: conciliado, sin cota ni leyenda", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 21 }));
    expect(r.estado).toBe("conciliado");
    expect(r.cota).toBeNull();
    expect(r.tramos).toEqual([]);
    expect(r.medidaCierran).toBe(1);
    expect(r.conclusion).toBe("Las 21 facturas cierran con el sistema.");
  });

  it("ninguna cierra: mordaza de ancho cero y la conclusión lo dice", () => {
    const r = construirRegla(sintetico({ falta: 12, "otro-importe": 9 }));
    expect(r.estado).toBe("medida");
    expect(r.cierran).toBe(0);
    expect(r.medidaCierran).toBe(0);
    expect(r.cota).toBe("21 facturas no cierran");
    expect(r.conclusion).toBe("De 21 facturas, ninguna cierra con el sistema: 12 por cargar y 9 mal cargadas.");
  });

  it("una sola que cierra de varias: «cierra» en singular", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 1, falta: 3 }));
    expect(r.mordaza?.rotulo).toBe("Cierra");
    expect(r.conclusion).toBe("De 4 facturas, 1 cierra con el sistema y 3 no: 3 por cargar.");
  });

  it("los materiales en cero no se nombran ni se dibujan (C13)", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 5, revisar: 1 }));
    expect(r.tramos.map((t) => t.material)).toEqual(["revisar"]);
    expect(r.conclusion).toBe("De 6 facturas, 5 cierran con el sistema y 1 no: 1 para revisar.");
    expect(r.conclusion).not.toMatch(/\b0\b/);
  });

  it("una fila sin resultado en la conciliación no cuenta: el total es lo que se cruzó", () => {
    const e = sintetico({ "ya-cargada": 3 });
    const extra = crearFila(99, "ejemplo-99.png", null);
    const r = construirRegla({ ...e, filas: [...e.filas, extra] });
    expect(r.total).toBe(3);
    expect(r.talones).toHaveLength(3);
  });
});

describe("la prueba de escala: 11, 21 y 300 facturas (sin cifras fijas)", () => {
  it("11 facturas (el lote del prototipo)", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 5, falta: 2, duplicada: 1, "otro-importe": 1, revisar: 1, "no-conciliable": 1 }));
    expect(r.total).toBe(11);
    expect(r.cierran).toBe(5);
    expect(r.mordaza?.de).toBe("de 11");
    expect(r.cota).toBe("6 facturas no cierran");
    expect(r.tramos.map((t) => t.cantidad)).toEqual([2, 1, 1, 1, 1]);
  });

  it("300 facturas: las medidas suman 1, la cota y la conclusión dicen los números exactos, con miles", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 20, falta: 100, duplicada: 50, "otro-importe": 30, "otro-emisor": 20, revisar: 60, "no-conciliable": 20 }, 400));
    expect(r.total).toBe(300);
    expect(r.cierran).toBe(20);
    expect(r.noCierran).toBe(280);
    expect(r.cota).toBe("280 facturas no cierran");
    expect(r.tramos.map((t) => [t.material, t.cantidad])).toEqual([["falta", 100], ["duplicada", 50], ["mal", 50], ["revisar", 60], ["sinqr", 20]]);
    expect(r.medidaCierran + r.tramos.reduce((s, t) => s + t.medida, 0)).toBeCloseTo(1, 10);
    expect(r.conclusion).toBe("De 300 facturas, 20 cierran con el sistema y 280 no: 100 por cargar, 50 duplicadas, 50 mal cargadas, 60 para revisar y 20 sin QR.");
    expect(r.talones).toHaveLength(300);
    expect(r.meta).toBe("300 facturas recibidas · 400 líneas en el registro de su sistema");
  });

  it("1.250 facturas: los miles llevan punto", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 1000, falta: 250 }, 1500));
    expect(r.cota).toBe("250 facturas no cierran");
    expect(r.conclusion).toBe("De 1.250 facturas, 1.000 cierran con el sistema y 250 no: 250 por cargar.");
    expect(r.mordaza?.de).toBe("de 1.250");
  });
});

describe("«mal cargadas»: la línea corta dice solo lo que hay", () => {
  it("solo otro importe: la diferencia; solo otro emisor: «otro emisor»", () => {
    const soloImporte = construirRegla(sintetico({ "ya-cargada": 1, "otro-importe": 1 }));
    expect(soloImporte.tramos[0]?.lineaCorta).toBe("diferencia $ 100,00");
    expect(soloImporte.tramos[0]?.nombre).toBe("Mal cargada: 1 factura, 1 con otro importe. Ver en la mesa.");
    const soloEmisor = construirRegla(sintetico({ "ya-cargada": 1, "otro-emisor": 2 }));
    expect(soloEmisor.tramos[0]?.lineaCorta).toBe("otro emisor");
    expect(soloEmisor.tramos[0]?.nombre).toBe("Mal cargadas: 2 facturas, 2 con otro emisor. Ver en la mesa.");
  });

  it("varias diferencias de importe se suman y lo dice", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 1, "otro-importe": 3 }));
    expect(r.tramos[0]?.lineaCorta).toBe("diferencia total $ 300,00");
  });
});

describe("«duplicadas»: la línea corta nombra de cuál son copia", () => {
  it("una copia: «Copia de la 1»; dos de la misma: «Copias de la 1»; más de dos originales distintos: cuántas", () => {
    expect(construirRegla(sintetico({ "ya-cargada": 1, duplicada: 1 })).tramos[0]?.lineaCorta).toBe("Copia de la 1");
    expect(construirRegla(sintetico({ "ya-cargada": 1, duplicada: 2 })).tramos[0]?.lineaCorta).toBe("Copias de la 1");
    const e = sintetico({ "ya-cargada": 5, duplicada: 3 });
    // Tres copias de tres originales distintos.
    let i = 0;
    for (const [id, r] of e.conciliacion?.porFila ?? []) if (r.tipo === "duplicada") e.conciliacion?.porFila.set(id, { tipo: "duplicada", original: ++i });
    expect(construirRegla(e).tramos[0]?.lineaCorta).toBe("Copias de 3 facturas");
  });
});

describe("la escala (14.6.3): marcas y números según el ancho", () => {
  it("21 facturas a 1.148 px (55 px por factura): una marca por factura y números cada 5, todos con lugar", () => {
    const d = divisionesDeLaEscala(21, 1148, 11);
    expect(d.porMarca).toBe(1);
    expect(d.marcas).toEqual(Array.from({ length: 22 }, (_, i) => i));
    expect(d.conNumero).toEqual([5, 10, 15, 20]);
    expect(d.pasoMarca).toBeCloseTo(1 / 21, 10);
  });

  it("a 316 px (15 px por factura) la lectura y el total se ven siempre: ningún número a menos de 40 px de ellos", () => {
    expect(divisionesDeLaEscala(21, 316, 11).conNumero).toEqual([5, 15]); // el 10 queda a 15 px de la lectura y el 20 a 15 px del total
    expect(divisionesDeLaEscala(21, 316).conNumero).toEqual([5, 10, 15]); // sin lectura que cuidar, el 10 sí
  });

  it("a 316 px con 21 facturas hay 15 px por factura: una marca por factura, y números cada 5 si dejan 40 px", () => {
    const d = divisionesDeLaEscala(21, 316);
    expect(d.porMarca).toBe(1);
    // 5 facturas = 75 px y 21 queda a 15 px de la marca 20: el 20 no se numera.
    expect(d.conNumero).toEqual([5, 10, 15]);
  });

  it("300 facturas a 1.148 px (3,8 px por factura): cada 5 facturas y números cada 25 (95 px) o menos", () => {
    const d = divisionesDeLaEscala(300, 1148);
    expect(d.porMarca).toBe(5); // 5 × 3,83 = 19 px
    expect(d.marcas[0]).toBe(0);
    expect(d.marcas.at(-1)).toBe(300);
    for (const m of d.marcas) expect(m % 5).toBe(0);
    for (const n of d.conNumero) expect(n % 5).toBe(0);
    const separacion = d.conNumero.map((n, i) => (i === 0 ? Infinity : ((n - (d.conNumero[i - 1] ?? 0)) * 1148) / 300));
    for (const s of separacion) expect(s).toBeGreaterThanOrEqual(40);
  });

  it("300 facturas a 316 px (1,05 px por factura): cada 10 facturas, nunca una marca a menos de 6 px de la anterior", () => {
    const d = divisionesDeLaEscala(300, 316);
    expect(d.porMarca).toBe(10);
    expect(((d.marcas[1] ?? 0) * 316) / 300).toBeGreaterThanOrEqual(6);
  });

  it("muchísimas facturas: el escalón sigue creciendo (cada 50, 100, 250…) y no se dibujan más marcas de las que entran", () => {
    const d = divisionesDeLaEscala(5000, 316);
    expect(d.porMarca).toBeGreaterThanOrEqual(100);
    expect(d.marcas.length).toBeLessThanOrEqual(316 / 6 + 2);
  });

  it("una sola factura: dos marcas (0 y 1) y ningún número en el medio", () => {
    const d = divisionesDeLaEscala(1, 316);
    expect(d.marcas).toEqual([0, 1]);
    expect(d.conNumero).toEqual([]);
  });

  it("sin facturas o sin ancho no hay nada que dibujar y no tira", () => {
    expect(divisionesDeLaEscala(0, 316)).toMatchObject({ marcas: [], conNumero: [] });
    expect(divisionesDeLaEscala(21, 0)).toMatchObject({ marcas: [], conNumero: [] });
    expect(divisionesDeLaEscala(Number.NaN, 316).marcas).toEqual([]);
    expect(divisionesDeLaEscala(21, -5).marcas).toEqual([]);
  });
});

describe("los talones y su tope (14.6.4)", () => {
  const regla = construirRegla(entradaDeEjemplo());

  it("a 1.440 (regla de 1.148 px, talón grande de 88): caben 13, hay lugar por factura solo si 21 entran; con 21, se cuelgan las 10 que no cierran", () => {
    const plan = planearTalones(regla.talones, { anchoPx: 1148, pasoPx: 88 });
    expect(plan.capacidad).toBe(13);
    expect(plan.modo).toBe("riel");
    expect(plan.colgados).toHaveLength(10);
    expect(plan.masN).toBe(0);
    expect(plan.colgados.every((t) => !t.cierra)).toBe(true);
  });

  it("con el lote de 11 en escritorio cuelga uno por factura, también las que cierran, cada uno bajo su división", () => {
    const once = construirRegla(sintetico({ "ya-cargada": 5, falta: 2, duplicada: 1, "otro-importe": 1, revisar: 1, "no-conciliable": 1 }));
    const plan = planearTalones(once.talones, { anchoPx: 1148, pasoPx: 88 });
    expect(plan.modo).toBe("marca");
    expect(plan.colgados).toHaveLength(11);
    expect(plan.masN).toBe(0);
  });

  it("a 768 (8 caben): 7 y «y 3 más»", () => {
    const plan = planearTalones(regla.talones, { anchoPx: 720, pasoPx: 88 });
    expect(plan.capacidad).toBe(8);
    expect(plan.colgados).toHaveLength(7);
    expect(plan.masN).toBe(3);
  });

  it("a 390 y 360 (talón chico de 62, 5 caben): 4 y «y 6 más»; a 320 (4 caben): 3 y «y 7 más»", () => {
    const a390 = planearTalones(regla.talones, { anchoPx: 346, pasoPx: 62 });
    expect([a390.capacidad, a390.colgados.length, a390.masN]).toEqual([5, 4, 6]);
    const a360 = planearTalones(regla.talones, { anchoPx: 316, pasoPx: 62 });
    expect([a360.capacidad, a360.colgados.length, a360.masN]).toEqual([5, 4, 6]);
    const a320 = planearTalones(regla.talones, { anchoPx: 276, pasoPx: 62 });
    expect([a320.capacidad, a320.colgados.length, a320.masN]).toEqual([4, 3, 7]);
  });

  it("los colgados van en el orden de los materiales y, dentro de cada uno, por número de fila", () => {
    const plan = planearTalones(regla.talones, { anchoPx: 1148, pasoPx: 88 });
    expect(plan.colgados.map((t) => [t.material, t.numero])).toEqual([
      ["falta", 4], ["falta", 7], ["duplicada", 5], ["duplicada", 21], ["mal", 2], ["mal", 6], ["revisar", 8], ["revisar", 9], ["revisar", 10], ["sinqr", 11],
    ]);
  });

  it("«y N más» nunca es «y 1 más»: con una sola restante se dibuja su talón", () => {
    for (let abiertos = 1; abiertos <= 40; abiertos++) {
      const r = construirRegla(sintetico({ "ya-cargada": 100, falta: abiertos }));
      for (const ancho of [276, 316, 346, 720, 1148]) {
        const plan = planearTalones(r.talones, { anchoPx: ancho, pasoPx: ancho < 400 ? 62 : 88 });
        if (plan.modo === "riel") {
          expect(plan.colgados.length + plan.masN).toBe(abiertos);
          expect(plan.masN === 0 || plan.masN >= 2).toBe(true);
          expect(plan.colgados.length).toBeLessThanOrEqual(plan.capacidad);
        }
      }
    }
  });

  it("300 facturas: solo las que no cierran, hasta el tope, con «y N más»", () => {
    const r = construirRegla(sintetico({ "ya-cargada": 20, falta: 280 }));
    const plan = planearTalones(r.talones, { anchoPx: 1148, pasoPx: 88 });
    expect(plan.modo).toBe("riel");
    expect(plan.colgados).toHaveLength(12);
    expect(plan.masN).toBe(268);
    expect(textoDelTalonMas(plan.masN)).toEqual({
      visible: "y 268 más",
      nombre: "y 268 más: ver en la mesa las 268 facturas que no cierran y no se muestran aquí.",
    });
  });

  it("sin talones o con un ancho que no alcanza para uno, no tira y deja al menos un lugar", () => {
    expect(planearTalones([], { anchoPx: 316, pasoPx: 62 })).toMatchObject({ colgados: [], masN: 0 });
    const plan = planearTalones(regla.talones, { anchoPx: 10, pasoPx: 62 });
    expect(plan.capacidad).toBe(1);
    expect(plan.colgados).toHaveLength(0);
    expect(plan.masN).toBe(10);
  });
});

describe("mezcla de monedas y notas de crédito en «falta cargar»", () => {
  it("la línea corta de «falta» lista pesos primero y después las demás monedas", () => {
    const regla = construirRegla(entradaDeEjemplo());
    expect(regla.tramos[0]?.importes.map((t) => t.moneda)).toEqual(["PES", "DOL"]);
  });

  it("sin importe en las facturas que faltan, la línea corta queda vacía y el nombre no inventa montos", () => {
    const e = sintetico({ "ya-cargada": 1, falta: 1 });
    const filas = e.filas.map((f, i) => (i === 1 ? { ...f, datos: { ...f.datos, importe: null } } : f));
    const r = construirRegla({ ...e, filas });
    expect(r.tramos[0]?.lineaCorta).toBe("");
    expect(r.tramos[0]?.nombre).toBe("Falta cargar: 1 factura. Ver en la mesa.");
  });
});

describe("la regla no inventa marcas de material: todos los nombres de material cubren los resultados", () => {
  it("cada tipo de resultado de conciliación cae en un material o cierra", () => {
    const tipos: Resultado["tipo"][] = ["falta", "revisar", "ya-cargada", "otro-importe", "otro-emisor", "no-conciliable", "duplicada"];
    const materiales: (Material | null)[] = tipos.map((t) => materialDe(resultadoDe(t, 1)));
    expect(materiales.filter((m) => m === null)).toHaveLength(1);
  });
});
