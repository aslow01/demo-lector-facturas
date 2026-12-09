// Enrutador por dirección (la especificación de la interfaz, 14.4.6). Puro: recibe texto y datos, devuelve la ruta saneada y la dirección canónica. El hash es entrada externa: se acota, se valida y NUNCA se
// repite tal cual en la interfaz.
import { describe, expect, it } from "vitest";
import {
  CODIGOS_DE_LAMINA,
  ESCENAS,
  LARGO_MAXIMO_BUSQUEDA,
  LARGO_MAXIMO_HASH,
  ORDENES_DE_PLANILLA,
  VER_DE_CRUCE,
  VER_DE_PAGOS,
  VER_DE_PLANILLA,
  VISTAS,
  aplicarCambios,
  construirHash,
  verDeLaVista,
  entradaPorDefecto,
  etiquetaDeLamina,
  leerHash,
  pideElEjemplo,
  tipoDeCambio,
  tituloDePagina,
  usaHistorial,
  type ContextoDeRuta,
} from "../src/enrutador.ts";

const SIN_DATOS: ContextoDeRuta = { hayDatos: false };
const CON_DATOS: ContextoDeRuta = { hayDatos: true };

describe("las cinco vistas", () => {
  it("son Carga, Cruce, Planilla, Pagos y Cómo funciona, con su código de lámina", () => {
    expect([...VISTAS].sort()).toEqual(["carga", "como-funciona", "cruce", "pagos", "planilla"]);
    expect(CODIGOS_DE_LAMINA).toEqual({ "como-funciona": "FA-00", carga: "FA-01", cruce: "FA-02", planilla: "FA-03", pagos: "FA-04" });
  });

  it("el código nunca va solo: «FA-02 · Cruce» (regla 25)", () => {
    expect(etiquetaDeLamina("cruce")).toBe("FA-02 · Cruce");
    expect(etiquetaDeLamina("pagos")).toBe("FA-04 · Pagos");
    expect(etiquetaDeLamina("como-funciona")).toBe("FA-00 · Cómo funciona");
    expect(etiquetaDeLamina("carga")).toBe("FA-01 · Carga");
    expect(etiquetaDeLamina("planilla")).toBe("FA-03 · Planilla");
  });

  it("el título de la página sigue la tabla de 14.4.6 (Pagos conserva el de hoy)", () => {
    expect(tituloDePagina("como-funciona")).toBe("Cómo funciona · Lector y conciliador de facturas");
    expect(tituloDePagina("carga")).toBe("Carga · Lector y conciliador de facturas");
    expect(tituloDePagina("cruce")).toBe("Cruce · Lector y conciliador de facturas");
    expect(tituloDePagina("planilla")).toBe("Planilla · Lector y conciliador de facturas");
    expect(tituloDePagina("pagos")).toBe("Conciliador de pagos · Lector y conciliador de facturas");
  });
});

describe("entrada por defecto", () => {
  it("sin datos, Carga; con datos, Cruce", () => {
    expect(entradaPorDefecto(false)).toBe("carga");
    expect(entradaPorDefecto(true)).toBe("cruce");
  });

  it("una dirección vacía, «#» o «#/» se reescribe a la de entrada, sin aviso (no es un error)", () => {
    for (const hash of ["", "#", "#/"]) {
      const sin = leerHash(hash, SIN_DATOS);
      expect(sin.ruta).toEqual({ vista: "carga" });
      expect(sin.hash).toBe("#/carga");
      expect(sin.reescribir).toBe(true);
      expect(sin.aviso).toBeNull();
      const con = leerHash(hash, CON_DATOS);
      expect(con.ruta).toEqual({ vista: "cruce" });
      expect(con.hash).toBe("#/cruce");
    }
  });

  it("una dirección desconocida se reemplaza por la de entrada y avisa sin repetir lo que se escribió", () => {
    const sin = leerHash("#/inventario?x=1", SIN_DATOS);
    expect(sin.ruta).toEqual({ vista: "carga" });
    expect(sin.reescribir).toBe(true);
    expect(sin.aviso).toBe("La dirección no existe: se muestra Carga.");
    expect(sin.aviso).not.toContain("inventario");
    expect(leerHash("#/inventario", CON_DATOS).aviso).toBe("La dirección no existe: se muestra Cruce.");
    expect(leerHash("#cualquier-cosa", SIN_DATOS).aviso).toBe("La dirección no existe: se muestra Carga.");
  });

  it("una dirección demasiado larga es desconocida, aunque empiece bien", () => {
    const larga = `#/planilla?q=${"a".repeat(LARGO_MAXIMO_HASH)}`;
    const r = leerHash(larga, CON_DATOS);
    expect(r.ruta).toEqual({ vista: "cruce" });
    expect(r.aviso).not.toBeNull();
  });
});

describe("la dirección más larga que la propia aplicación arma se lee de vuelta (no la rechaza el tope)", () => {
  it("con una búsqueda de 60 letras que se codifican a 150 caracteres y todos los demás parámetros", () => {
    // El buscador deja escribir 60 caracteres; cada «ñ» codificada son 6 (%C3%B1): 360. La dirección que arma la aplicación ya la corta (lo codificado no pasa de 150): si no, ella misma
    // se rechazaría al leerla («La dirección no existe»).
    const q = "ñ".repeat(LARGO_MAXIMO_BUSQUEDA);
    const larga = construirHash({ vista: "planilla", ver: "diferencias", fila: 9999999, linea: 9999999, q, orden: "importe", umbral: 3650, escena: "conciliado" });
    expect(larga.length).toBeLessThanOrEqual(LARGO_MAXIMO_HASH);
    const r = leerHash(larga, CON_DATOS);
    expect(r.aviso, "no la toma por desconocida").toBeNull();
    expect(r.ruta.vista).toBe("planilla");
    expect(r.ruta.q?.length).toBeGreaterThan(0);
    expect(construirHash({ vista: "planilla", q })).toBe(construirHash({ vista: "planilla", ...(r.ruta.q === undefined ? {} : { q: r.ruta.q }) }));
  });
  it("una búsqueda larga y común (60 letras que no se alargan al codificar) viaja entera", () => {
    const q = "a".repeat(LARGO_MAXIMO_BUSQUEDA);
    expect(construirHash({ vista: "planilla", q })).toBe(`#/planilla?q=${q}`);
  });
  it("la búsqueda ya codificada más el resto de los parámetros cabe en el tope con margen", () => {
    const peor = "#/planilla?ver=diferencias&fila=9999999&linea=9999999&q=" + "x".repeat(150) + "&orden=importe&umbral=3650&escena=conciliado";
    expect(peor.length).toBeLessThanOrEqual(LARGO_MAXIMO_HASH);
  });
});

describe("verDeLaVista: el valor de un filtro de la interfaz, validado para su vista", () => {
  it("devuelve el valor si es de esa vista, y nada para «todas» (el valor por defecto no viaja) o para uno ajeno", () => {
    expect(verDeLaVista("cruce", "mal")).toBe("mal");
    expect(verDeLaVista("planilla", "faltan")).toBe("faltan");
    expect(verDeLaVista("pagos", "pagadas")).toBe("pagadas");
    expect(verDeLaVista("cruce", "todas")).toBeUndefined();
    expect(verDeLaVista("cruce", "faltan")).toBeUndefined();
    expect(verDeLaVista("carga", "mal")).toBeUndefined();
    expect(verDeLaVista("cruce", "<script>")).toBeUndefined();
  });
});

describe("aplicarCambios: una ruta nueva a partir de otra, sin perder el tipo", () => {
  it("suma, cambia y quita parámetros; un valor «undefined» lo quita", () => {
    const base = { vista: "cruce", ver: "falta", fila: 3, umbral: 45 } as const;
    expect(aplicarCambios(base, { ver: "mal" })).toEqual({ vista: "cruce", ver: "mal", fila: 3, umbral: 45 });
    expect(aplicarCambios(base, { fila: undefined, linea: undefined })).toEqual({ vista: "cruce", ver: "falta", umbral: 45 });
    expect(Object.keys(aplicarCambios(base, { fila: undefined }))).not.toContain("fila");
    expect(aplicarCambios(base, { q: "abc", escena: "copiado" })).toEqual({ ...base, q: "abc", escena: "copiado" });
  });
  it("no toca la ruta original", () => {
    const base = { vista: "pagos", ver: "falta" } as const;
    aplicarCambios(base, { ver: undefined });
    expect(base).toEqual({ vista: "pagos", ver: "falta" });
  });
  it("cambiar de vista conserva lo que el nuevo destino admite solo si se lo pide: la vista sí cambia", () => {
    expect(aplicarCambios({ vista: "cruce", ver: "mal" }, { vista: "pagos", ver: undefined }).vista).toBe("pagos");
  });
});

describe("direcciones de cada vista y las de hoy", () => {
  it("las cinco direcciones canónicas se leen tal cual y no se reescriben", () => {
    for (const v of VISTAS) {
      const r = leerHash(`#/${v}`, CON_DATOS);
      expect(r.ruta).toEqual({ vista: v });
      expect(r.hash).toBe(`#/${v}`);
      expect(r.reescribir).toBe(false);
      expect(r.aviso).toBeNull();
    }
  });

  it("`#pagos` y `#planilla` (las de hoy) se reescriben a `#/pagos` y `#/planilla`, sin aviso", () => {
    const p = leerHash("#pagos", SIN_DATOS);
    expect(p).toMatchObject({ ruta: { vista: "pagos" }, hash: "#/pagos", reescribir: true, aviso: null });
    const l = leerHash("#planilla", SIN_DATOS);
    expect(l).toMatchObject({ ruta: { vista: "planilla" }, hash: "#/planilla", reescribir: true, aviso: null });
  });

  it("mayúsculas y barra final se aceptan y se reescriben a la forma canónica", () => {
    const r = leerHash("#/Cruce/", CON_DATOS);
    expect(r.ruta).toEqual({ vista: "cruce" });
    expect(r.hash).toBe("#/cruce");
    expect(r.reescribir).toBe(true);
  });

  it("se puede ir a cualquier vista con o sin datos (la entrada por defecto solo vale para la dirección vacía)", () => {
    expect(leerHash("#/cruce", SIN_DATOS).ruta).toEqual({ vista: "cruce" });
    expect(leerHash("#/pagos", SIN_DATOS).ruta).toEqual({ vista: "pagos" });
  });
});

describe("parámetros: saneados y por vista", () => {
  it("`?ver=` de Cruce acepta los nueve valores y descarta el resto en silencio", () => {
    expect(VER_DE_CRUCE).toEqual(["todas", "abiertas", "cierran", "falta", "duplicada", "mal", "revisar", "sinqr", "sistema"]);
    for (const v of VER_DE_CRUCE.filter((x) => x !== "todas")) expect(leerHash(`#/cruce?ver=${v}`, CON_DATOS).ruta).toEqual({ vista: "cruce", ver: v });
    const malo = leerHash("#/cruce?ver=<script>", CON_DATOS);
    expect(malo.ruta).toEqual({ vista: "cruce" });
    expect(malo.hash).toBe("#/cruce");
    expect(malo.reescribir).toBe(true);
    expect(malo.aviso).toBeNull();
  });

  it("`?ver=todas` es el valor por defecto: vale, pero no viaja en la dirección", () => {
    const r = leerHash("#/cruce?ver=todas", CON_DATOS);
    expect(r.ruta).toEqual({ vista: "cruce" });
    expect(r.hash).toBe("#/cruce");
  });

  it("`?ver=` de Planilla y de Pagos usan sus propios valores", () => {
    expect(VER_DE_PLANILLA).toEqual(["todas", "faltan", "duplicadas", "diferencias", "revisar", "sinqr"]);
    expect(VER_DE_PAGOS).toEqual(["todas", "falta", "pagadas"]);
    expect(leerHash("#/planilla?ver=diferencias", CON_DATOS).ruta).toEqual({ vista: "planilla", ver: "diferencias" });
    expect(leerHash("#/planilla?ver=duplicada", CON_DATOS).ruta).toEqual({ vista: "planilla" }); // es de Cruce
    expect(leerHash("#/pagos?ver=pagadas", CON_DATOS).ruta).toEqual({ vista: "pagos", ver: "pagadas" });
    expect(leerHash("#/pagos?ver=faltan", CON_DATOS).ruta).toEqual({ vista: "pagos" });
  });

  it("`?ver=` no existe en Carga ni en Cómo funciona", () => {
    expect(leerHash("#/carga?ver=falta", CON_DATOS).ruta).toEqual({ vista: "carga" });
    expect(leerHash("#/como-funciona?ver=falta", CON_DATOS).ruta).toEqual({ vista: "como-funciona" });
  });

  it("`?fila=N` vale en Carga, Cruce y Planilla; con número entero positivo", () => {
    expect(leerHash("#/carga?fila=3", CON_DATOS).ruta).toEqual({ vista: "carga", fila: 3 });
    expect(leerHash("#/cruce?fila=12", CON_DATOS).ruta).toEqual({ vista: "cruce", fila: 12 });
    expect(leerHash("#/planilla?fila=1", CON_DATOS).ruta).toEqual({ vista: "planilla", fila: 1 });
    expect(leerHash("#/pagos?fila=1", CON_DATOS).ruta).toEqual({ vista: "pagos" });
    for (const raro of ["0", "-1", "1.5", "abc", "", "1e3", "99999999", " 3", "0x10"]) expect(leerHash(`#/cruce?fila=${raro}`, CON_DATOS).ruta, raro).toEqual({ vista: "cruce" });
  });

  it("`?fila=N` y `?linea=N` solo valen si existen, cuando quien llama sabe cuáles existen", () => {
    const ctx: ContextoDeRuta = { hayDatos: true, existeFila: (n) => n <= 21, existeLinea: (n) => n >= 2 && n <= 16 };
    expect(leerHash("#/cruce?fila=21", ctx).ruta).toEqual({ vista: "cruce", fila: 21 });
    expect(leerHash("#/cruce?fila=22", ctx)).toMatchObject({ ruta: { vista: "cruce" }, hash: "#/cruce", reescribir: true });
    expect(leerHash("#/cruce?linea=16", ctx).ruta).toEqual({ vista: "cruce", linea: 16 });
    expect(leerHash("#/cruce?linea=1", ctx).ruta).toEqual({ vista: "cruce" });
    expect(leerHash("#/cruce?linea=3", { hayDatos: true }).ruta).toEqual({ vista: "cruce", linea: 3 });
  });

  it("`?linea=N` es solo de Cruce, y con `fila` y `linea` juntas gana la fila (un solo cajón)", () => {
    expect(leerHash("#/planilla?linea=2", CON_DATOS).ruta).toEqual({ vista: "planilla" });
    expect(leerHash("#/cruce?fila=3&linea=2", CON_DATOS).ruta).toEqual({ vista: "cruce", fila: 3 });
  });

  it("`?q=` es solo de Planilla, sin caracteres de control ni invisibles y hasta 60 caracteres", () => {
    expect(leerHash("#/planilla?q=1245", CON_DATOS).ruta).toEqual({ vista: "planilla", q: "1245" });
    expect(leerHash("#/cruce?q=1245", CON_DATOS).ruta).toEqual({ vista: "cruce" });
    const sucio = leerHash(`#/planilla?q=${encodeURIComponent("ab‮cd​\u0007ef")}`, CON_DATOS);
    expect(sucio.ruta).toEqual({ vista: "planilla", q: "abcdef" });
    const largo = leerHash(`#/planilla?q=${"x".repeat(100)}`, CON_DATOS);
    expect(largo.ruta).toEqual({ vista: "planilla", q: "x".repeat(LARGO_MAXIMO_BUSQUEDA) });
    expect(leerHash("#/planilla?q=", CON_DATOS).ruta).toEqual({ vista: "planilla" });
    expect(leerHash("#/planilla?q=%E0%A4%A", CON_DATOS).ruta.vista).toBe("planilla"); // codificación rota: no tira
  });

  it("la búsqueda con letras acentuadas, espacios y símbolos sobrevive a ida y vuelta", () => {
    const ruta = { vista: "planilla" as const, q: "Insumos del Valle & Cía. 100%" };
    expect(leerHash(construirHash(ruta), CON_DATOS).ruta).toEqual(ruta);
  });

  it("`?orden=` es solo de Planilla: planilla (por defecto, no viaja), fecha o importe", () => {
    expect(ORDENES_DE_PLANILLA).toEqual(["planilla", "fecha", "importe"]);
    expect(leerHash("#/planilla?orden=fecha", CON_DATOS).ruta).toEqual({ vista: "planilla", orden: "fecha" });
    expect(leerHash("#/planilla?orden=importe", CON_DATOS).ruta).toEqual({ vista: "planilla", orden: "importe" });
    expect(leerHash("#/planilla?orden=planilla", CON_DATOS).hash).toBe("#/planilla");
    expect(leerHash("#/planilla?orden=nombre", CON_DATOS).ruta).toEqual({ vista: "planilla" });
    expect(leerHash("#/cruce?orden=fecha", CON_DATOS).ruta).toEqual({ vista: "cruce" });
  });

  it("`?umbral=` vale en Cruce, Planilla y Pagos con el rango de hoy (1 a 3650 días); el de por defecto (30) no viaja", () => {
    expect(leerHash("#/cruce?umbral=45", CON_DATOS).ruta).toEqual({ vista: "cruce", umbral: 45 });
    expect(leerHash("#/planilla?umbral=1", CON_DATOS).ruta).toEqual({ vista: "planilla", umbral: 1 });
    expect(leerHash("#/pagos?umbral=3650", CON_DATOS).ruta).toEqual({ vista: "pagos", umbral: 3650 });
    expect(leerHash("#/carga?umbral=45", CON_DATOS).ruta).toEqual({ vista: "carga" });
    expect(leerHash("#/cruce?umbral=30", CON_DATOS)).toMatchObject({ ruta: { vista: "cruce" }, hash: "#/cruce" });
    for (const raro of ["0", "3651", "-5", "1.5", "treinta", "", "1e2", "99999999999999999999"]) expect(leerHash(`#/cruce?umbral=${raro}`, CON_DATOS).ruta, raro).toEqual({ vista: "cruce" });
  });

  it("`?escena=` es solo de Cruce y solo vale con los cinco nombres", () => {
    expect(ESCENAS).toEqual(["copiado", "sin-copias", "corregido", "completada", "conciliado"]);
    for (const e of ESCENAS) expect(leerHash(`#/cruce?escena=${e}`, CON_DATOS).ruta).toEqual({ vista: "cruce", escena: e });
    expect(leerHash("#/cruce?escena=base", CON_DATOS).ruta).toEqual({ vista: "cruce" });
    expect(leerHash("#/planilla?escena=conciliado", CON_DATOS).ruta).toEqual({ vista: "planilla" });
  });

  it("parámetros que no existen o repetidos no rompen: vale el primero y el resto se descarta", () => {
    const r = leerHash("#/cruce?ver=falta&ver=mal&x=1&__proto__=2&constructor=3", CON_DATOS);
    expect(r.ruta).toEqual({ vista: "cruce", ver: "falta" });
    expect(r.hash).toBe("#/cruce?ver=falta");
    expect(r.reescribir).toBe(true);
  });

  it("varios parámetros juntos, en orden canónico", () => {
    const r = leerHash("#/planilla?umbral=45&q=ab&orden=fecha&ver=faltan", CON_DATOS);
    expect(r.ruta).toEqual({ vista: "planilla", ver: "faltan", q: "ab", orden: "fecha", umbral: 45 });
    expect(r.hash).toBe("#/planilla?ver=faltan&q=ab&orden=fecha&umbral=45");
  });
});

describe("escena: solo del ejemplo (14.7.3)", () => {
  it("sin datos, la dirección pide cargar el ejemplo completo primero", () => {
    const r = leerHash("#/cruce?escena=corregido", SIN_DATOS);
    expect(r.ruta).toEqual({ vista: "cruce", escena: "corregido" });
    expect(r.cargarEjemplo).toBe(true);
  });

  it("con el ejemplo ya cargado, no hace falta cargar nada", () => {
    const r = leerHash("#/cruce?escena=corregido", { hayDatos: true, datosPropios: false });
    expect(r.cargarEjemplo).toBe(false);
    expect(r.ruta.escena).toBe("corregido");
  });

  it("con datos propios, el parámetro se descarta y se anuncia por qué", () => {
    const r = leerHash("#/cruce?escena=conciliado", { hayDatos: true, datosPropios: true });
    expect(r.ruta).toEqual({ vista: "cruce" });
    expect(r.hash).toBe("#/cruce");
    expect(r.reescribir).toBe(true);
    expect(r.cargarEjemplo).toBe(false);
    expect(r.aviso).toBe("La escena es solo del ejemplo: con sus datos no se muestra.");
  });

  it("sin escena nunca se pide cargar el ejemplo", () => {
    expect(leerHash("#/cruce", SIN_DATOS).cargarEjemplo).toBe(false);
    expect(leerHash("#/cruce?ver=falta", SIN_DATOS).cargarEjemplo).toBe(false);
  });
});

describe("construirHash", () => {
  it("arma la dirección canónica, con los parámetros en un orden fijo y sin los valores por defecto", () => {
    expect(construirHash({ vista: "cruce" })).toBe("#/cruce");
    expect(construirHash({ vista: "cruce", ver: "falta", fila: 4 })).toBe("#/cruce?ver=falta&fila=4");
    expect(construirHash({ vista: "cruce", ver: "todas" })).toBe("#/cruce");
    expect(construirHash({ vista: "planilla", orden: "planilla", umbral: 30 })).toBe("#/planilla");
    expect(construirHash({ vista: "planilla", q: "a b" })).toBe("#/planilla?q=a%20b");
    expect(construirHash({ vista: "cruce", linea: 3, escena: "copiado" })).toBe("#/cruce?linea=3&escena=copiado");
  });

  it("ida y vuelta: leer lo construido devuelve la misma ruta", () => {
    const rutas = [
      { vista: "carga" as const, fila: 2 },
      { vista: "cruce" as const, ver: "sinqr" as const, umbral: 90 },
      { vista: "cruce" as const, fila: 5, escena: "completada" as const },
      { vista: "planilla" as const, ver: "revisar" as const, q: "0003", orden: "importe" as const, umbral: 7 },
      { vista: "pagos" as const, ver: "falta" as const },
      { vista: "como-funciona" as const },
    ];
    for (const ruta of rutas) {
      const r = leerHash(construirHash(ruta), { hayDatos: true });
      expect(r.ruta).toEqual(ruta);
      expect(r.reescribir).toBe(false);
    }
  });
});

describe("tipo de cambio: qué hace el navegador al pasar de una ruta a otra (14.4.6)", () => {
  it("otra vista: cambio de vista (agrega historial, mueve el foco al h1 y cambia el título)", () => {
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "planilla" })).toBe("vista");
    expect(usaHistorial("vista")).toBe(true);
  });

  it("abrir, cambiar o cerrar un cajón agrega historial y no mueve el foco al h1", () => {
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "cruce", fila: 3 })).toBe("cajon");
    expect(tipoDeCambio({ vista: "cruce", fila: 3 }, { vista: "cruce", fila: 4 })).toBe("cajon");
    expect(tipoDeCambio({ vista: "cruce", fila: 3 }, { vista: "cruce" })).toBe("cajon");
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "cruce", linea: 2 })).toBe("cajon");
    expect(usaHistorial("cajon")).toBe(true);
  });

  it("filtro, orden, búsqueda, umbral y escena reemplazan el historial y no mueven el foco", () => {
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "cruce", ver: "falta" })).toBe("consulta");
    expect(tipoDeCambio({ vista: "planilla" }, { vista: "planilla", q: "a" })).toBe("consulta");
    expect(tipoDeCambio({ vista: "planilla" }, { vista: "planilla", orden: "fecha" })).toBe("consulta");
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "cruce", umbral: 45 })).toBe("consulta");
    expect(tipoDeCambio({ vista: "cruce" }, { vista: "cruce", escena: "copiado" })).toBe("consulta");
    expect(usaHistorial("consulta")).toBe(false);
  });

  it("la misma ruta no es un cambio", () => {
    expect(tipoDeCambio({ vista: "cruce", ver: "falta" }, { vista: "cruce", ver: "falta" })).toBe("nada");
    expect(usaHistorial("nada")).toBe(false);
  });

  it("al cambiar de vista con un cajón abierto, gana el cambio de vista", () => {
    expect(tipoDeCambio({ vista: "cruce", fila: 3 }, { vista: "planilla" })).toBe("vista");
  });
});

describe("`?fila=` en Carga no es un cajón", () => {
  it("elegir otra factura en la lectora de Carga es un cambio de consulta (no agrega historial)", () => {
    expect(tipoDeCambio({ vista: "carga" }, { vista: "carga", fila: 2 })).toBe("consulta");
    expect(tipoDeCambio({ vista: "carga", fila: 2 }, { vista: "carga", fila: 3 })).toBe("consulta");
  });
});

describe("?ejemplo=1: la entrada desde el portafolio", () => {
  it("solo vale el parámetro ejemplo con el valor 1, escrito así", () => {
    expect(pideElEjemplo("?ejemplo=1")).toBe(true);
    expect(pideElEjemplo("ejemplo=1")).toBe(true);
    expect(pideElEjemplo("?utm=x&ejemplo=1")).toBe(true);
  });
  it("cualquier otra cosa se ignora", () => {
    for (const texto of ["", "?", "?ejemplo", "?ejemplo=", "?ejemplo=0", "?ejemplo=11", "?ejemplo=si", "?EJEMPLO=1", "?ejemplos=1", "?x=ejemplo=1", "?ejemplo=1&ejemplo=2"]) {
      expect(pideElEjemplo(texto), texto).toBe(false);
    }
  });
  it("una consulta enorme se descarta sin leerla", () => {
    expect(pideElEjemplo("?" + "a=b&".repeat(500) + "ejemplo=1")).toBe(false);
  });
});
