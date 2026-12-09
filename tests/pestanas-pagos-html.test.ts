// Contrato entre `index.html` y la lámina «Pagos»: cada id que pide `pagos-pantalla.ts` existe, y no hay ids repetidos.

import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import mainFuente from "../src/main.ts?raw";
import pantalla from "../src/pagos-pantalla.ts?raw";
import { ID_BLOQUE } from "../src/vista-pagos.ts";

describe("index.html y la pestaña «Pagos»", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] as string);

  it("no repite ningún id", () => {
    const repetidos = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(repetidos).toEqual([]);
  });

  it("existen todos los ids que `pagos-pantalla.ts` busca con el(...)", () => {
    const pedidos = [...pantalla.matchAll(/\bel(?:<[^>]+>)?\("([^"]+)"\)/g)].map((m) => m[1] as string);
    expect(pedidos.length).toBeGreaterThan(25);
    for (const id of pedidos) expect(ids, `falta id="${id}" en index.html`).toContain(id);
  });

  it("existen los ids de las listas de excepciones y de los filtros", () => {
    for (const bloque of [...Object.values(ID_BLOQUE), "exc-omitidas"]) {
      expect(ids).toContain(bloque);
      expect(ids).toContain(`lista-${bloque}`);
    }
    for (const id of ["filtro-fp-todas", "filtro-fp-falta", "filtro-fp-pagadas", "filtro-lp-todos", "filtro-lp-emparejados", "filtro-lp-excepciones"]) {
      expect(ids).toContain(id);
    }
  });

  it("los cuatro botones de ejemplo de pagos que cablea main.ts existen", () => {
    expect(mainFuente).toContain('["pagos-ejemplo", "pagos-ejemplo-2", "pagos-ejemplo-3", "pagos-ejemplo-4"]');
    for (const id of ["pagos-ejemplo", "pagos-ejemplo-2", "pagos-ejemplo-3", "pagos-ejemplo-4"]) expect(ids).toContain(id);
  });

  // Desde «Pie de rey» (decisión P1) los módulos no son pestañas: son láminas con su dirección. Pagos es una lámina que arranca oculta y su contenedor sigue siendo `#panel-pagos`.
  it("Pagos es una lámina que arranca oculta y no quedan pestañas de módulos", () => {
    expect(html).toMatch(/id="panel-pagos"[^>]*data-vista="pagos"[^>]*hidden/);
    expect(html).not.toMatch(/id="panel-facturas"[^>]*hidden/);
    expect(html).not.toContain('id="pestana-pagos"');
    expect(html).not.toContain('id="pestana-facturas"');
  });

  it("las fichas de Pagos ya no se pliegan: no hay botones de plegar y todo lo que referencian existe", () => {
    expect(html).not.toContain("ventana-plegar");
    const desde = html.indexOf('id="panel-pagos"');
    const controles = [...html.slice(desde).matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1] as string);
    expect(controles.length).toBeGreaterThanOrEqual(3);
    for (const lista of controles) for (const id of lista.split(/\s+/)) expect(ids).toContain(id);
  });

  it("el nombre de cada tabla de pagos y cada encabezado de columna están declarados (th con scope y caption)", () => {
    const desde = html.indexOf('id="tabla-facturas-pagos"');
    const tablas = html.slice(desde);
    expect((tablas.match(/<caption/g) ?? []).length).toBe(2);
    expect((tablas.match(/<th scope="col"/g) ?? []).length).toBe(12);
  });
});
