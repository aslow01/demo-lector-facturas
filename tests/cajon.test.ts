import { describe, expect, it } from "vitest";
import { avisoDelCajon, filasDelCotejo, reglaDeTres, avisoDeLineaRepetida, resumenDelControl, seccionAbierta, veredictoDeLaFila } from "../src/cajon.ts";
import { comprobanteVacio } from "../src/comprobante.ts";
import type { Registro, Resultado } from "../src/conciliacion.ts";
import { crearFila, type Fila } from "../src/planilla.ts";
import type { ObservacionVista } from "../src/vista-control.ts";

function factura(campos: Partial<ReturnType<typeof comprobanteVacio>> = {}, conQr = true): Fila {
  const f = crearFila(2, "archivo.pdf", { ...comprobanteVacio(), moneda: "PES", cuit: "30990001010", tipoCmp: 6, ptoVta: 1, nroCmp: 876, importe: 45200, fecha: "2026-10-07", ...campos });
  return conQr ? f : { ...f, conQr: false };
}
const registro: Registro = { cuit: "30990001010", tipoCmp: 6, ptoVta: 1, nroCmp: 876, importe: 45020, linea: 3 };
const ERROR: ObservacionVista = { severidad: "error", mensaje: "El total no cierra" };
const AVISO: ObservacionVista = { severidad: "aviso", mensaje: "CAE vencido" };

describe("aviso del renglón cargado más de una vez", () => {
  it("nombra las líneas con «y» y dice qué hacer", () => {
    expect(avisoDeLineaRepetida([7, 8])).toBe("Está en las líneas 7 y 8 del registro. Dé de baja la copia que sobra.");
    expect(avisoDeLineaRepetida([3, 9, 12])).toBe("Está en las líneas 3, 9 y 12 del registro. Dé de baja la copia que sobra.");
  });
});

describe("resumen de la sección «Control del comprobante»", () => {
  it("cuenta errores y avisos", () => {
    expect(resumenDelControl([ERROR], true)).toBe("Control del comprobante · 1 error");
    expect(resumenDelControl([ERROR, AVISO, AVISO], true)).toBe("Control del comprobante · 1 error y 2 avisos");
  });
  it("con QR y sin observaciones, «sin observaciones»", () => {
    expect(resumenDelControl([], true)).toBe("Control del comprobante · sin observaciones");
  });
  it("sin QR no hay nada que controlar: lo dice, no afirma «sin observaciones»", () => {
    expect(resumenDelControl([], false)).toBe("Control del comprobante · sin controlar (no se leyó el QR)");
  });
});

describe("veredicto del cajón", () => {
  it("sin observaciones es simple: una palabra y su forma", () => {
    const v = veredictoDeLaFila(factura(), { tipo: "ya-cargada" }, []);
    expect(v).toMatchObject({ id: "cierra", texto: "Cierra", compuesto: false, observaciones: null, icono: "check" });
  });

  it("dice cada resultado con su palabra", () => {
    const f = factura();
    const casos: [Resultado, string][] = [
      [{ tipo: "otro-importe", importeFila: 45200, importeRegistro: 45020 }, "Otro importe"],
      [{ tipo: "otro-emisor", cuitRegistro: "27123456780" }, "Otro emisor"],
      [{ tipo: "falta" }, "Falta cargar"],
      [{ tipo: "duplicada", original: 1 }, "Duplicada"],
      [{ tipo: "revisar" }, "Revisar"],
    ];
    for (const [r, texto] of casos) expect(veredictoDeLaFila(f, r, []).texto).toBe(texto);
  });

  it("una factura sin QR dice «Sin QR» aunque no tenga resultado", () => {
    expect(veredictoDeLaFila(factura({}, false), undefined, []).texto).toBe("Sin QR");
    expect(veredictoDeLaFila(factura({}, false), { tipo: "no-conciliable" }, []).id).toBe("sin-qr");
  });

  it("con observaciones del control es compuesto y no da una tranquilidad falsa (T3c)", () => {
    const v = veredictoDeLaFila(factura(), { tipo: "ya-cargada" }, [ERROR]);
    expect(v).toMatchObject({ texto: "Cierra, con 1 error de control", compuesto: true, observaciones: "error", tono: "critico" });
    // La forma es la del error de control (rombo), no la de «mal cargada» (≠): esta factura cierra (14.8.1).
    expect(v.icono).toBe("rombo");
    expect(veredictoDeLaFila(factura(), { tipo: "ya-cargada" }, [AVISO]).icono).toBe("alerta");
    expect(veredictoDeLaFila(factura(), { tipo: "ya-cargada" }, [AVISO, AVISO]).texto).toBe("Cierra, con 2 avisos de control");
  });

  it("con un error y un aviso toma la forma del más grave", () => {
    const v = veredictoDeLaFila(factura(), { tipo: "otro-importe", importeFila: 1, importeRegistro: 2 }, [AVISO, ERROR]);
    expect(v.texto).toBe("Otro importe, con 1 error de control");
    expect(v.observaciones).toBe("error");
  });
});

describe("regla de tres casillas", () => {
  it("con otro importe coinciden 2 de 3 y dice la diferencia", () => {
    const r = reglaDeTres(factura(), { tipo: "otro-importe", importeFila: 45200, importeRegistro: 45020 }, registro);
    expect(r.coinciden).toBe(2);
    expect(r.texto).toBe("2 de 3 datos coinciden");
    expect(r.casillas.map((c) => c.coincide)).toEqual([true, true, false]);
    expect(r.diferencia).toBe("$ 180,00");
    expect(r.nombre).toContain("Coinciden 2 de 3 datos: emisor y número.");
    expect(r.nombre).toContain("$ 45.200,00");
    expect(r.nombre).toContain("$ 45.020,00");
  });

  it("con otro emisor traba el emisor", () => {
    const r = reglaDeTres(factura(), { tipo: "otro-emisor", cuitRegistro: "27123456780" }, { ...registro, cuit: "27123456780" });
    expect(r.casillas.map((c) => c.coincide)).toEqual([false, true, true]);
  });

  it("cuando cierra coinciden las tres", () => {
    const r = reglaDeTres(factura(), { tipo: "ya-cargada" }, { ...registro, importe: 45200 });
    expect(r.coinciden).toBe(3);
  });

  it("sin renglón (falta cargar) las tres casillas quedan vacías y lo dice", () => {
    const r = reglaDeTres(factura(), { tipo: "falta" }, undefined);
    expect(r.coinciden).toBeNull();
    expect(r.texto).toBe("Sin línea en el sistema");
    expect(r.casillas.every((c) => c.coincide === null && c.sistema === null)).toBe(true);
  });

  it("sin QR no hay casillas: dice que no se leyó", () => {
    const r = reglaDeTres(factura({}, false), { tipo: "no-conciliable" }, undefined);
    expect(r.casillas).toEqual([]);
    expect(r.texto).toBe("No se leyó el QR");
  });
});

describe("qué sección se abre", () => {
  const f = factura();
  it("sin QR abre Editar los datos", () => expect(seccionAbierta(factura({}, false), { tipo: "no-conciliable" }, [])).toBe("editar"));
  it("con observaciones abre el control, aunque cierre", () => expect(seccionAbierta(f, { tipo: "ya-cargada" }, [AVISO])).toBe("control"));
  it("mal cargada, falta cargar y revisar abren el cotejo", () => {
    for (const r of [{ tipo: "otro-importe", importeFila: 1, importeRegistro: 2 }, { tipo: "falta" }, { tipo: "revisar" }] as Resultado[]) expect(seccionAbierta(f, r, [])).toBe("cotejo");
  });
  it("duplicada y cierra sin observaciones no abren ninguna", () => {
    expect(seccionAbierta(f, { tipo: "duplicada", original: 1 }, [])).toBeNull();
    expect(seccionAbierta(f, { tipo: "ya-cargada" }, [])).toBeNull();
  });
});

describe("aviso con qué hacer", () => {
  it("cierra no lleva aviso y con veredicto compuesto tampoco", () => {
    expect(avisoDelCajon(factura(), { tipo: "ya-cargada" }, registro, null, false)).toBeNull();
    expect(avisoDelCajon(factura(), { tipo: "falta" }, undefined, null, true)).toBeNull();
  });
  it("otro importe dice los dos importes y la diferencia, sin decir «cargar encima»", () => {
    const a = avisoDelCajon(factura(), { tipo: "otro-importe", importeFila: 45200, importeRegistro: 45020 }, registro, null, false) ?? "";
    expect(a).toContain("$ 45.200,00");
    expect(a).toContain("$ 45.020,00");
    expect(a).toContain("Diferencia de $ 180,00");
    expect(a).toContain("Dé de baja la carga en el sistema");
  });
  it("duplicada dice de cuál es copia", () => {
    expect(avisoDelCajon(factura(), { tipo: "duplicada", original: 1 }, undefined, 1, false)).toBe("Es una copia de la factura 1.");
  });
  it("no usa el vocabulario de una carga en el sistema (14.7.4)", () => {
    const textos = [
      avisoDelCajon(factura(), { tipo: "falta" }, undefined, null, false),
      avisoDelCajon(factura(), { tipo: "revisar" }, undefined, null, false),
    ].join(" ");
    expect(textos).not.toMatch(/baltab|asiento|preparar la carga/i);
  });
});

describe("cotejo campo por campo", () => {
  it("marca como distinto solo el importe cuando es lo único que cambia", () => {
    const filas = filasDelCotejo(factura(), registro);
    expect(filas.filter((x) => x.distinto).map((x) => x.campo)).toEqual(["Importe"]);
  });
  it("sin renglón no hay tabla", () => expect(filasDelCotejo(factura(), undefined)).toEqual([]));
});
