import { describe, expect, it } from "vitest";
import { tambores } from "../src/odometro.ts";

describe("tambores de la cifra monumental", () => {
  it("de 21 a 11: dos tambores, ninguno plegado", () => {
    expect(tambores(21, 11)).toEqual([
      { desde: 2, hasta: 1, plegado: false },
      { desde: 1, hasta: 1, plegado: false },
    ]);
  });

  it("de 21 a 5: el tambor de las decenas gira hasta cero y se pliega (nunca «05»)", () => {
    expect(tambores(21, 5)).toEqual([
      { desde: 2, hasta: 0, plegado: true },
      { desde: 1, hasta: 5, plegado: false },
    ]);
  });

  it("cero es un número: el único tambor se ve", () => {
    expect(tambores(0, 0)).toEqual([{ desde: 0, hasta: 0, plegado: false }]);
    expect(tambores(7, 0)).toEqual([{ desde: 7, hasta: 0, plegado: false }]);
  });

  it("de 300 a 25: la centena se pliega y las otras dos se ven", () => {
    expect(tambores(300, 25).map((t) => t.plegado)).toEqual([true, false, false]);
  });

  it("sin movimiento (desde igual a hasta) cada tambor ya está en su dígito", () => {
    for (const t of tambores(19, 19)) expect(t.desde).toBe(t.hasta);
  });

  it("valores que no son enteros no negativos no rompen: se trunca y se pisa a cero", () => {
    expect(tambores(-3, 2.9)).toEqual([{ desde: 0, hasta: 2, plegado: false }]);
  });
});
