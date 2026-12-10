// Cómo se busca el QR en las páginas de un PDF (QA M2 y B1): a escala normal y, si en todo el archivo no apareció ninguno, otra vez a una escala mayor.
import { describe, expect, it } from "vitest";
import {
  ESCALA_PDF,
  ESCALAS_PDF_REINTENTO,
  PAGINAS_MAXIMAS,
  buscarEnPaginas,
  escalaEfectiva,
  mensajeSinQrEnArchivo,
} from "../src/paginas-pdf.ts";

describe("escalaEfectiva: la escala pedida sin pasar del lado máximo", () => {
  it("una A4 (595 × 842 pt) a escala 2 sale entera y a escala 4 se frena en el tope de 3000 px", () => {
    expect(escalaEfectiva(595, 842, ESCALA_PDF, 3000)).toBe(2);
    const e = escalaEfectiva(595, 842, 4, 3000);
    expect(e).toBeCloseTo(3000 / 842, 6);
    expect(e * 842).toBeLessThanOrEqual(3000);
  });
  it("una página enorme baja de la escala 2", () => {
    expect(escalaEfectiva(6000, 3000, 2, 3000)).toBe(0.5);
  });
  it("una página sin medidas no rompe la cuenta", () => {
    expect(escalaEfectiva(0, 0, 2, 3000)).toBe(2);
  });
});

describe("buscarEnPaginas", () => {
  /** Un buscador falso: `hallazgos[pagina][escala]` es el texto que se encuentra; si no está, no hay QR. */
  function falso(hallazgos: Record<number, Record<number, string>>) {
    const llamadas: Array<[number, number]> = [];
    const buscar = async (pagina: number, escala: number): Promise<string | null> => {
      llamadas.push([pagina, escala]);
      return hallazgos[pagina]?.[escala] ?? null;
    };
    return { buscar, llamadas };
  }

  it("con QR a escala normal no vuelve a mirar a una escala mayor (el caso común no cuesta más)", async () => {
    const { buscar, llamadas } = falso({ 1: { [ESCALA_PDF]: "A" } });
    const r = await buscarEnPaginas(3, buscar);
    expect(r).toEqual(["A"]);
    expect(llamadas).toEqual([[1, ESCALA_PDF], [2, ESCALA_PDF], [3, ESCALA_PDF]]);
  });

  it("si en todo el archivo no hubo QR, repasa las páginas a la escala mayor", async () => {
    const { buscar, llamadas } = falso({ 1: { 3: "chico" } });
    const r = await buscarEnPaginas(2, buscar);
    expect(r).toEqual(["chico"]);
    expect(llamadas).toEqual([[1, ESCALA_PDF], [2, ESCALA_PDF], [1, 3], [2, 3]]);
  });

  it("si la primera escala mayor tampoco lo alcanza, prueba la siguiente", async () => {
    const { buscar, llamadas } = falso({ 1: { 4: "diminuto" } });
    expect(await buscarEnPaginas(1, buscar)).toEqual(["diminuto"]);
    expect(llamadas).toEqual([[1, 2], [1, 3], [1, 4]]);
  });

  it("sin QR en ninguna escala, devuelve vacío tras repasar cada escala", async () => {
    const { buscar, llamadas } = falso({});
    expect(await buscarEnPaginas(2, buscar)).toEqual([]);
    expect(llamadas).toHaveLength(2 * (1 + ESCALAS_PDF_REINTENTO.length));
  });

  it("no repite textos iguales de distintas páginas", async () => {
    const { buscar } = falso({ 1: { [ESCALA_PDF]: "A" }, 2: { [ESCALA_PDF]: "A" }, 3: { [ESCALA_PDF]: "B" } });
    expect(await buscarEnPaginas(3, buscar)).toEqual(["A", "B"]);
  });

  it("sin páginas no busca nada", async () => {
    const { buscar, llamadas } = falso({});
    expect(await buscarEnPaginas(0, buscar)).toEqual([]);
    expect(llamadas).toEqual([]);
  });
});

describe("mensajeSinQrEnArchivo", () => {
  it("un PDF de hasta 3 páginas (o una imagen) no habla de páginas sin revisar", () => {
    expect(mensajeSinQrEnArchivo(1)).not.toMatch(/página/);
    expect(mensajeSinQrEnArchivo(PAGINAS_MAXIMAS)).not.toMatch(/página/);
    expect(mensajeSinQrEnArchivo(1)).toMatch(/^No se encontró ningún QR en el archivo\./);
  });
  it("con más de 3 páginas dice que solo se revisan las 3 primeras y cuántas tiene", () => {
    const m = mensajeSinQrEnArchivo(60);
    expect(m).toMatch(/^No se encontró ningún QR en el archivo\./);
    expect(m).toContain("El PDF tiene 60 páginas y solo se revisan las 3 primeras.");
  });
  it("cuatro páginas, en plural", () => {
    expect(mensajeSinQrEnArchivo(4)).toContain("El PDF tiene 4 páginas y solo se revisan las 3 primeras.");
  });
});
