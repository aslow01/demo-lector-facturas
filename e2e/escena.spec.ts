// La llamada ① «Acción del día» y la escena «Conciliado» (la especificación de la interfaz, 14.7): los pasos en orden y en orden inverso, el portapapeles negado, y las escenas abiertas por dirección.
// Todo con el lote de ejemplo (ficticio). Los textos salen de los datos: acá se comprueba lo que pasa, no las cifras escritas.
import { CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO } from "../src/ejemplos.ts";
import { cargarElEjemploCompleto, cargarUnLote, expect, irA, test, vigilar } from "./ayuda.ts";
import type { Page } from "@playwright/test";

async function noCierran(page: Page): Promise<number> {
  const m = /(\d+) facturas? no cierra/.exec((await page.locator("#regla-cota").textContent()) ?? "");
  return m === null ? 0 : Number(m[1]);
}

/** Completa a mano, en el cajón abierto, la factura sin QR con los datos de ejemplo (cada campo se aplica al salir de él, como lo hace una persona). */
async function completarEnElCajon(page: Page): Promise<void> {
  for (const [campo, texto] of CAMPOS_DE_LA_FACTURA_SIN_QR_DE_EJEMPLO) {
    const etiquetas: Record<string, string> = { importe: "Importe", moneda: "Moneda", cuit: "CUIT emisor", tipoCmp: "Tipo", ptoVta: "Punto de venta", nroCmp: "Número", fecha: "Fecha", codAut: "CAE" };
    const control = page.locator("#cajon").getByLabel(etiquetas[campo] ?? campo, { exact: true });
    // «Tipo» es una lista (el valor es el código de ARCA); los demás son campos de texto.
    if (campo === "tipoCmp") await control.selectOption(texto);
    else await control.fill(texto);
    await control.blur();
  }
}

test.describe("la llamada y la escena", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("los pasos van uno por vez y cada uno deja su escena, su anuncio y el foco donde corresponde", async ({ page }) => {
    const vigilancia = await vigilar(page);
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const boton = page.locator("#llamada-boton");
    const aviso = page.locator("#aviso-efimero");

    // Paso 1: copiar los datos de lo que falta cargar. No cambia la regla.
    await expect(boton).toHaveText(/^Copiar los datos de \d+ facturas?$/);
    await expect(page.locator("#llamada")).toHaveAttribute("aria-label", /^Acción del día, paso 1 de \d+$/);
    const antes = await noCierran(page);
    await boton.click();
    await expect(aviso).toContainText("Se copiaron los datos de");
    expect(new URL(page.url()).hash).toBe("#/cruce?escena=copiado");
    expect(await noCierran(page)).toBe(antes);
    // T17: el aviso efímero no tapa las acciones del encabezado de la lámina («Exportar CSV» y «Cargar otro lote»).
    const cajaDelAviso = await aviso.boundingBox();
    expect(cajaDelAviso).not.toBeNull();
    for (const accion of [page.locator("#exportar-cruce"), page.locator("#lamina-cruce").getByRole("link", { name: "Cargar otro lote" })]) {
      const caja = await accion.boundingBox();
      expect(caja).not.toBeNull();
      if (cajaDelAviso === null || caja === null) continue;
      const seSuperponen = cajaDelAviso.x < caja.x + caja.width && caja.x < cajaDelAviso.x + cajaDelAviso.width && cajaDelAviso.y < caja.y + caja.height && caja.y < cajaDelAviso.y + cajaDelAviso.height;
      expect(seSuperponen, "el aviso efímero tapa una acción del encabezado").toBe(false);
    }
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^CUIT;Tipo;Punto de venta;Número;Fecha;Importe/);

    // Paso 2: quitar las copias de la planilla, con confirmación en dos pasos en el mismo botón.
    await expect(boton).toHaveText(/^Quitar (la copia|las \d+ copias) de la planilla$/);
    await boton.click();
    await expect(boton).toHaveText(/^Confirmar: quitar/);
    await expect(boton).toHaveAttribute("data-confirmando", "true");
    await page.waitForTimeout(700);
    await boton.click();
    await expect(aviso).toContainText(/Se quit(ó 1 copia|aron \d+ copias)\./);
    expect(new URL(page.url()).hash).toBe("#/cruce?escena=sin-copias");
    await expect(page.locator("#regla-titulo")).toBeFocused();

    // Paso 3: el registro corregido de ejemplo, con su nota obligatoria (P3). La regla se mueve.
    await expect(boton).toHaveText("Cruzar el registro corregido de ejemplo");
    await expect(page.locator("#llamada-nota")).toBeVisible();
    await expect(page.locator("#llamada-nota-texto")).toContainText("registro corregido de ejemplo");
    const antesDelRegistro = await noCierran(page);
    await boton.click();
    await expect(aviso).toContainText("Registro corregido de ejemplo cruzado");
    expect(await noCierran(page)).toBeLessThan(antesDelRegistro);
    expect(new URL(page.url()).hash).toBe("#/cruce?escena=corregido");

    // Paso 4: completar a mano la factura sin QR, en el cajón, con «Editar los datos» abierto.
    await expect(boton).toHaveText(/^Completar a mano la factura del archivo \S+$/);
    await boton.click();
    await expect(page.locator("#cajon")).toHaveAttribute("open", "");
    await expect(page.locator('#cajon details[data-seccion="editar"]')).toHaveAttribute("open", "");
    await completarEnElCajon(page);
    // Al cruzar, el cajón se cierra solo, el foco va al título de la regla y no queda nada pendiente.
    await expect(page.locator("#cajon")).not.toHaveAttribute("open", "");
    await expect(aviso).toContainText(/Factura N\.º \d+ completada: las \d+ cierran con el sistema\./);
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "conciliado");
    await expect(page.locator("#sello-goma")).toBeVisible();
    await expect(page.locator("#llamada-nada")).toBeVisible();
    // Un solo número (T17 bloqueante): lo que dice la llamada es lo que dice el filtro «Solo en el sistema» y el renglón de la mesa; ningún anuncio viejo cuenta otra cifra.
    const sinFactura = Number(/(\d+) líneas? sin factura recibida/.exec((await page.locator("#llamada-nada-texto").textContent()) ?? "")?.[1]);
    expect(sinFactura).toBeGreaterThan(0);
    await expect(page.locator("#llamada-nada-texto")).not.toContainText("Nada pendiente");
    await expect(page.locator("#sello-goma")).not.toContainText("todas cierran");
    await expect(page.locator("#conteo-cruce-sistema")).toHaveText(String(sinFactura));
    await expect(page.locator("#mesa-sistema")).toContainText(`${sinFactura} líneas`);
    expect(await page.locator("#anuncios").textContent()).not.toMatch(/\d+ cargadas en el sistema y no recibidas/);
    await expect(page.locator("#regla-titulo")).toBeFocused();
    expect(new URL(page.url()).hash).toBe("#/cruce?escena=conciliado");
    // El contador del lateral pasa a «todas cierran» (sigue en tinta: nunca rojo).
    await expect(page.locator('#lateral a[data-vista="cruce"]')).toHaveAttribute("aria-label", "Cruce, todas cierran");
    expect(vigilancia.problemas).toEqual([]);
  });

  test("en orden inverso (primero la factura sin QR) el registro corregido concilia directo hasta el total", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    // Se completa la factura sin QR antes que nada, desde su cajón.
    await irA(page, "#/cruce?fila=11");
    await completarEnElCajon(page);
    // Con el registro de hoy la factura completada todavía no está en el sistema: el cajón queda abierto (lo que sigue es del registro) y se cierra con Escape.
    await expect(page.locator("#aviso-efimero")).toContainText(/Factura N\.º \d+ completada\./);
    await page.keyboard.press("Escape");
    await expect(page.locator("#cajon")).not.toHaveAttribute("open", "");
    // Con las copias quitadas y el registro corregido, todo cierra.
    const boton = page.locator("#llamada-boton");
    while ((await page.locator("#llamada").isVisible()) && (await boton.textContent()) !== "Cruzar el registro corregido de ejemplo") {
      await boton.click();
      if ((await boton.getAttribute("data-confirmando")) === "true") {
        await page.waitForTimeout(700);
        await boton.click();
      }
    }
    await boton.click();
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "conciliado");
  });

  test("con el portapapeles negado el paso no se da por hecho: dice qué pasó y ofrece ir a la planilla", async ({ browser }) => {
    const contexto = await browser.newContext({ locale: "es-AR", reducedMotion: "reduce" });
    const page = await contexto.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("negado")) }, configurable: true });
    });
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const textoDelBoton = (await page.locator("#llamada-boton").textContent()) ?? "";
    await page.locator("#llamada-boton").click();
    await expect(page.locator("#aviso-efimero")).toContainText("El navegador no permitió copiar al portapapeles");
    await expect(page.locator("#llamada-enlace")).toBeVisible();
    await expect(page.locator("#llamada-enlace a")).toHaveAttribute("href", "#/planilla?ver=faltan");
    await expect(page.locator("#llamada-boton")).toHaveText(textoDelBoton);
    expect(new URL(page.url()).hash).toBe("#/cruce");
    await contexto.close();
  });

  test("la escena abierta por dirección sin datos carga el ejemplo, lo avisa y aplica los pasos de una vez", async ({ page }) => {
    await page.goto("/#/cruce?escena=conciliado");
    await expect(page.locator("#regla")).toHaveAttribute("data-estado", "conciliado");
    await expect(page.locator("#aviso-efimero")).toHaveText("Se cargó el ejemplo completo para mostrar este paso.");
    await expect(page.locator("#sello-goma")).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/cruce?escena=conciliado");
  });

  test("cada escena intermedia se abre directo con sus pasos ya dados", async ({ page }) => {
    await page.goto("/#/cruce?escena=sin-copias");
    await expect(page.locator("#regla")).toHaveAttribute("data-escena", "sin-copias");
    await expect(page.locator("#llamada-boton")).toHaveText("Cruzar el registro corregido de ejemplo");
    await page.goto("/#/cruce?escena=corregido");
    await expect(page.locator("#llamada-boton")).toHaveText(/^Completar a mano la factura del archivo \S+$/);
    // Con la escena «corregido» la nota de ejemplo queda, en su versión breve.
    await expect(page.locator("#llamada-nota-texto")).toContainText("el registro corregido es ficticio");
  });

  test("con datos propios la escena no se muestra y lo dice", async ({ page }) => {
    await page.goto("/");
    await cargarUnLote(page, 4, 2);
    await irA(page, "#/cruce?escena=conciliado");
    await expect(page.locator("#aviso-efimero")).toHaveText("La escena es solo del ejemplo: con sus datos no se muestra.");
    expect(new URL(page.url()).hash).toBe("#/cruce");
    // Con datos propios, el paso del registro lleva a cargar el registro actualizado y nunca cruza el corregido de ejemplo.
    await expect(page.locator("#llamada-nota")).toBeHidden();
  });

  test("«Reiniciar los datos» pide confirmación, borra todo y vuelve a Carga", async ({ page }) => {
    await page.goto("/");
    await cargarElEjemploCompleto(page);
    const reiniciar = page.locator("#reiniciar-datos");
    await reiniciar.click();
    await expect(reiniciar).toContainText("Confirmar: borrar los datos cargados");
    await expect(page.locator("#aviso-efimero")).toContainText("Se borran las facturas, el registro y el extracto.");
    await page.waitForTimeout(700);
    await reiniciar.click();
    await expect(page.locator("#lamina-carga")).toBeVisible();
    await expect(page.locator("#ver-cruce")).toBeDisabled();
    await expect(page.locator("#aviso-efimero")).toHaveText(/Se borraron los datos cargados/);
    await expect(page.locator('#lateral a[data-vista="cruce"]')).not.toHaveAttribute("aria-label", /.+/);
  });
});
