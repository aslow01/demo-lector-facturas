import { describe, expect, it } from "vitest";
import { buscarEnLaPlanilla, coincideConLaBusqueda } from "../src/buscar.ts";
import { comprobanteVacio } from "../src/comprobante.ts";
import { crearFila, type Fila } from "../src/planilla.ts";

function fila(id: number, campos: Partial<ReturnType<typeof comprobanteVacio>>, origen = "factura.pdf"): Fila {
  return crearFila(id, origen, { ...comprobanteVacio(), moneda: "PES", ...campos });
}

const A = fila(1, { cuit: "30990001010", tipoCmp: 1, ptoVta: 3, nroCmp: 1245, importe: 45200, fecha: "2026-10-07" });
const B = fila(2, { cuit: "27123456780", tipoCmp: 6, ptoVta: 1, nroCmp: 77, importe: 1250.5, fecha: "2026-10-09" }, "otra.png");

describe("búsqueda de la Planilla", () => {
  it("una búsqueda vacía o de espacios coincide con todo", () => {
    expect(buscarEnLaPlanilla([A, B], "")).toEqual([A, B]);
    expect(buscarEnLaPlanilla([A, B], "   ")).toEqual([A, B]);
  });

  it("encuentra por número completo, por el número solo y por punto de venta y número", () => {
    expect(buscarEnLaPlanilla([A, B], "0003-00001245")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "1245")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "3-1245")).toEqual([A]);
  });

  it("encuentra por CUIT con o sin guiones y por una parte", () => {
    expect(buscarEnLaPlanilla([A, B], "30990001010")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "30-99000101-0")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "123456")).toEqual([B]);
  });

  it("encuentra por importe escrito de varias maneras", () => {
    expect(buscarEnLaPlanilla([A, B], "45.200,00")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "45200")).toEqual([A]);
    expect(buscarEnLaPlanilla([A, B], "1.250,50")).toEqual([B]);
  });

  it("sin coincidencias devuelve la lista vacía", () => {
    expect(buscarEnLaPlanilla([A, B], "zzz")).toEqual([]);
  });

  it("no distingue mayúsculas ni tildes, y encuentra el nombre del archivo", () => {
    expect(coincideConLaBusqueda(B, "OTRA")).toBe(true);
    expect(coincideConLaBusqueda(fila(3, {}, "Facturación.pdf"), "facturacion")).toBe(true);
  });

  it("trata el texto como texto: los caracteres de una expresión regular o de HTML no rompen nada", () => {
    for (const q of ["(", "[", ".*", "\\", "<img src=x onerror=alert(1)>", "a".repeat(60)]) {
      expect(() => buscarEnLaPlanilla([A, B], q)).not.toThrow();
    }
    expect(buscarEnLaPlanilla([A, B], ".*")).toEqual([]);
  });

  it("una fila sin datos no rompe la búsqueda", () => {
    expect(coincideConLaBusqueda(fila(9, {}), "1")).toBe(false);
  });
});
