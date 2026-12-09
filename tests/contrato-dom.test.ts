// Contrato del DOM: lo que el código y las pruebas de punta a punta piden a `index.html` y no puede desaparecer sin que alguien lo decida.
// Congela el inventario de T0 (`id`, `role`, `aria-*` y `data-*` que usa el código de hoy). Es lo que deja a los maquetadores y al programador reordenar
// `index.html` (láminas, lateral, barras) sin miedo: si se va un elemento que el código busca, esto falla antes de que falle la pantalla.
// Cuando el rediseño retire o sume algo a propósito, se cambia ACÁ y se anota por qué: el cambio queda a la vista en la revisión.
// Además de las listas congeladas hay controles que no se desactualizan: cada referencia (`aria-labelledby`, `aria-controls`, `for`, `<use href>`, `data-saltar`, `data-ir`)
// apunta a un id que existe, ningún id se repite, y cada id que el código pide por su nombre está en el inventario.
import { describe, expect, it } from "vitest";
import htmlCrudo from "../index.html?raw";
import { ICONOS } from "../src/iconos.ts";

// Los comentarios de index.html nombran ids y atributos de ejemplo: no cuentan.
const html = htmlCrudo.replace(/<!--[\s\S]*?-->/g, "");
const FUENTES = import.meta.glob("../src/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** Los `id` que el código (o `scripts/e2e-pdf-ejemplo.py`) busca en `index.html`. Los de nombre armado (`conteo-${filtro}`, `lista-${id}`) están escritos completos. */
const IDS_QUE_USA_EL_CODIGO = [
  "abrir-mas", "antiguedad-activo", "antiguedad-lectura", "archivo-extracto",
  "archivo-registro", "archivos", "aviso-efimero", "aviso-global",
  "barra-antiguedad", "barra-planilla", "borrar-busqueda", "busqueda-planilla",
  "cajon", "cajon-cerrar", "cajon-codigo", "cajon-cuerpo",
  "cajon-pie", "cajon-titulo", "concilia-atencion", "concilia-avisos",
  "concilia-menor", "concilia-principal", "concilia-resumen", "conteo-diferencias", "conteo-duplicadas", "conteo-sinqr",
  "conteo-faltan", "conteo-fp-falta", "conteo-fp-pagadas", "conteo-fp-todas",
  "conteo-lp-emparejados", "conteo-lp-excepciones", "conteo-lp-todos", "conteo-revisar",
  "conteo-todas", "control-detalle", "control-filtrar", "control-icono",
  "control-resumen", "control-titular", "cruce-con-datos", "cruce-meta",
  "cuerpo", "cuerpo-cruce", "cuerpo-facturas-pagos", "cuerpo-lista-pagos",
  "cuerpo-regla", "descargar-pdf", "detalle-formato", "dos-veces",
  "ejemplo-completo", "ejemplo-completo-2", "ejemplo-completo-3", "ejemplos",
  "enlace-codigo", "envoltorio", "envoltorio-mesa", "estado-zona",
  "estado-zona-extracto", "estado-zona-registro", "exc-cuit", "exc-duplicados",
  "exc-ilegibles", "exc-omitidas", "exc-operacion", "exc-revisar",
  "exc-sin-factura", "exc-usuario", "exportar", "exportar-facturas-pagos",
  "exportar-lista-pagos", "facturas-a-conciliar", "facturas-pdf", "fecha-referencia",
  "fecha-texto", "fichero", "filtro-diferencias", "filtro-duplicadas", "filtro-faltan",
  "filtro-fp-falta", "filtro-fp-pagadas", "filtro-fp-todas", "filtro-lp-emparejados",
  "filtro-lp-excepciones", "filtro-lp-todos", "filtro-revisar", "filtro-sinqr", "filtro-todas",
  "filtros", "filtros-facturas-pagos", "filtros-lista-pagos", "form-url",
  "fuente-comprobantes", "fuente-registro", "guia", "guia-abrir",
  "guia-panel-pasos", "guia-panel-preguntas", "guia-tab-pasos", "guia-tab-preguntas",
  "hoja-mas", "hoja-mas-cerrar", "hoja-mas-titulo", "interior-planilla",
  "lamina-codigo", "lamina-cruce", "lectora-datos", "lectora-estado",
  "lectura-resumen", "leyenda-lista", "lista-dos-veces", "lista-exc-cuit",
  "lista-exc-duplicados", "lista-exc-ilegibles", "lista-exc-omitidas", "lista-exc-operacion",
  "lista-exc-revisar", "lista-exc-sin-factura", "lista-exc-usuario", "lista-no-recibidas",
  "lista-totales", "llamada", "llamada-boton", "llamada-descripcion", "llamada-globo", "saltar-llamada",
  "llamada-enlace", "llamada-nada", "llamada-nada-sistema", "llamada-nada-texto", "llamada-nota", "llamada-nota-texto",
  "llamada-siguientes", "mas-cruce", "mas-cruce-caja", "mas-facturas-pagos",
  "mas-facturas-pagos-caja", "mas-lista-pagos", "mas-lista-pagos-caja", "mensajes",
  "mensajes-pagos", "mensajes-registro", "mesa-plegadas", "mesa-plegadas-enlace",
  "mesa-plegadas-texto", "mesa-sistema", "mesa-sistema-texto", "mesa-vacia",
  "mesa-vacia-titulo", "meta-comprobantes", "meta-excepciones-pagos", "meta-extracto",
  "meta-facturas-pagos", "meta-lista-pagos", "meta-mesa", "meta-planilla",
  "meta-registro", "meta-resultado", "meta-resultado-pagos", "mordaza",
  "mordaza-rotulo", "no-recibidas", "nota-dias", "nota-ejemplo",
  "odometro", "orden-planilla", "pagos-atencion", "pagos-ejemplo",
  "pagos-ejemplo-2", "pagos-ejemplo-3", "pagos-ejemplo-nota", "pagos-menor",
  "pagos-principal", "pagos-sin-facturas", "pagos-totales", "panel-facturas",
  "panel-pagos", "papel-continuo", "papel-continuo-lista", "papel-continuo-resto",
  "planilla", "planilla-sin-resultados", "planilla-sin-resultados-titulo", "planilla-vacia",
  "progreso", "quitar-extracto", "quitar-registro", "referencia-antiguedad",
  "registro-ejemplo", "registro-ejemplo-2", "regla", "regla-caja",
  "regla-conclusion", "regla-cota", "regla-escala", "regla-leyenda",
  "regla-mini", "regla-mini-caja", "regla-mini-texto", "regla-saldo",
  "regla-titulo", "regla-vacio", "regla-vacio-acciones", "regla-vacio-texto",
  "regla-vacio-titulo", "regla-zona", "resultado", "resultado-pagos",
  "resultado-resumen", "resumen-pagos", "riel", "saldo-caja",
  "saldo-conclusion", "saldo-cota", "saldo-escala", "saldo-importe",
  "saldo-lectura", "saldo-leyenda", "saldo-leyenda-lista", "saldo-mordaza-importe",
  "saldo-mordaza-rotulo", "saldo-nota-monedas", "saldo-rotulo", "saldo-titulo",
  "saldo-zona", "sello-goma", "siguiente-paso", "sin-excepciones",
  "tabla", "tabla-cruce", "tabla-facturas-pagos", "tabla-lista-pagos",
  "titulo-facturas-pagos", "titulo-mesa", "titulo-planilla", "titulo-resultado",
  "titulo-resultado-pagos", "totales", "umbral-antiguedad", "url-qr",
  "vaciar", "vacio", "vacio-pagos", "vacio-resultado",
  "ver-cruce", "ver-cruce-motivo", "ver-tabla", "zona",
  "zona-extracto", "zona-registro",
] as const;

/** Atributos de valor fijo que el código lee del HTML estático (`dataset.hash`, `dataset.saltar`, `dataset.ir`…). */
const ATRIBUTOS_FIJOS = [
  'data-ir="detalle-formato"',
  'data-estado="vacia"',
  // Los de «Pie de rey» (T9): el enrutador, el lateral y las láminas.
  'data-vista="carga"',
  'data-vista="cruce"',
  'data-vista="planilla"',
  'data-vista="pagos"',
  'data-vista="como-funciona"',
  'data-mov',
  'data-tema="automatico"',
] as const;

/** Roles y regiones vivas: cuántas veces como mínimo tiene que aparecer cada una (las pestañas, la guía y los avisos que anuncian a lectores de pantalla). */
const MINIMOS_DE_ROLES: readonly (readonly [string, number])[] = [
  // Una lista y dos pestañas con sus dos paneles: las de la guía (los módulos ya no son pestañas, son láminas con su dirección).
  ['role="tablist"', 1],
  ['role="tab"', 2],
  ['role="tabpanel"', 2],
  ['role="status"', 3],
  ['aria-live="polite"', 3],
];

/** Valores que el código busca con `input[name="filtro"]` y con las clases de la guía (`.guia-paso[data-paso]`, `.guia-punto[data-paso]`). */
const VALORES_DE_FILTRO = ["todas", "faltan", "duplicadas", "diferencias", "revisar", "sinqr"] as const;

const idsDelHtml = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] as string);

describe("los id que usa el código", () => {
  it("el inventario no se repite a sí mismo", () => {
    expect(new Set(IDS_QUE_USA_EL_CODIGO).size).toBe(IDS_QUE_USA_EL_CODIGO.length);
  });
  it("cada uno existe en index.html", () => {
    const faltan = IDS_QUE_USA_EL_CODIGO.filter((id) => !idsDelHtml.includes(id));
    expect(faltan, "ids que el código pide y index.html ya no tiene").toEqual([]);
  });
  it("ningún id está repetido en index.html", () => {
    const repetidos = idsDelHtml.filter((id, i) => idsDelHtml.indexOf(id) !== i);
    expect(repetidos).toEqual([]);
  });
  it("cada id que el código pide por su nombre (getElementById, elemento, el) está en el inventario: si el código suma uno, se suma acá", () => {
    const pedidos = new Set<string>();
    for (const texto of Object.values(FUENTES)) for (const m of texto.matchAll(/(?:getElementById|elemento(?:<[^>]*>)?|\bel(?:<[^>]*>)?)\(\s*"([a-z0-9-]+)"\s*\)/g)) pedidos.add(m[1] as string);
    expect(pedidos.size, "el análisis encontró pedidos").toBeGreaterThan(50);
    const sinInventariar = [...pedidos].filter((id) => !(IDS_QUE_USA_EL_CODIGO as readonly string[]).includes(id));
    expect(sinInventariar).toEqual([]);
  });
  it("cada ícono de `ICONOS` tiene su `<symbol id=\"i-…\">` en el sprite", () => {
    const sinDibujo = ICONOS.filter((nombre) => !idsDelHtml.includes(`i-${nombre}`));
    expect(sinDibujo).toEqual([]);
  });
});

describe("las referencias entre elementos apuntan a algo que existe", () => {
  const existe = (id: string) => idsDelHtml.includes(id);
  const rotas = (patron: RegExp, separar: boolean): string[] =>
    [...html.matchAll(patron)].flatMap((m) => ((m[1] as string).trim().split(separar ? /\s+/ : /$^/) as string[]).filter((id) => id !== "" && !existe(id)));

  it("aria-labelledby, aria-controls y aria-describedby", () => {
    expect(rotas(/\saria-(?:labelledby|controls|describedby)="([^"]+)"/g, true)).toEqual([]);
  });
  it("label for y <use href=\"#…\">", () => {
    expect(rotas(/<label\b[^>]*\sfor="([^"]+)"/g, false)).toEqual([]);
    expect(rotas(/<use\b[^>]*\shref="#([^"]+)"/g, false)).toEqual([]);
  });
  it("data-saltar y data-ir (los lee el código para llevar el foco)", () => {
    expect(rotas(/\sdata-(?:saltar|ir)="([^"]+)"/g, false)).toEqual([]);
  });
});

describe("atributos, roles y valores que lee el código", () => {
  for (const a of ATRIBUTOS_FIJOS) {
    it(`index.html trae ${a}`, () => {
      expect(html.includes(a)).toBe(true);
    });
  }
  for (const [rol, minimo] of MINIMOS_DE_ROLES) {
    it(`${rol} aparece al menos ${minimo} veces`, () => {
      expect(html.split(rol).length - 1).toBeGreaterThanOrEqual(minimo);
    });
  }
  it('los filtros de la planilla son radios con name="filtro" y los cuatro valores', () => {
    for (const v of VALORES_DE_FILTRO) expect(html, v).toMatch(new RegExp(`<input[^>]*name="filtro"[^>]*value="${v}"`));
  });
  it("la guía tiene sus cuatro pasos visibles a la vez, cada uno con su id `guia-paso-N` y su enlace", () => {
    for (const n of [1, 2, 3, 4]) {
      expect(html, `paso ${n}`).toMatch(new RegExp(`class="guia-paso"[^>]*id="guia-paso-${n}"[^>]*data-paso="${n}"|data-paso="${n}"[^>]*class="guia-paso"|id="guia-paso-${n}"[^>]*data-paso="${n}"`));
    }
  });
  it("la guía flotante (globo, minimizar, barra, pasos de a uno) se fue con las láminas (decisión P1): ninguno de esos id sigue", () => {
    for (const id of ["guia-cerrar", "guia-minimizar", "guia-mostrar", "guia-globo", "guia-globo-abrir", "guia-globo-cerrar", "guia-anterior", "guia-siguiente", "guia-barra-anterior", "guia-barra-siguiente"]) {
      expect(idsDelHtml, id).not.toContain(id);
    }
    expect(html).not.toContain("guia-punto");
    expect(html).not.toContain("pestana-facturas");
  });
  it("hay una lámina por vista, cada una con su `h1`, y solo la primera visible tras el enrutador (todas arrancan ocultas)", () => {
    for (const vista of ["como-funciona", "carga", "cruce", "planilla", "pagos"]) {
      const m = new RegExp(`<section[^>]*class="lamina[^"]*"[^>]*data-vista="${vista}"[^>]*>`).exec(html);
      expect(m, `lámina ${vista}`).not.toBeNull();
      expect(m?.[0]).toContain("hidden");
    }
    expect((html.match(/<h1[\s>]/g) ?? []).length).toBe(5);
  });
  it("los ganchos de la entrada y de la regla para la hoja de estilos (14.11.5) están en el DOM", () => {
    expect(html).toContain('id="regla"');
    expect(html).toMatch(/<figure[^>]*id="regla"[^>]*data-estado="cuadro-cero"/);
    expect(html).toMatch(/id="riel"[^>]*data-modo-talones=/);
    expect(html).toContain('id="odometro"');
    expect(html).toContain('id="regla-saldo"');
  });
});
