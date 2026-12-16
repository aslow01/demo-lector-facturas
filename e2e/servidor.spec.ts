// El servidor de las pruebas (`scripts/servir-dist.mjs`) hace lo que Cloudflare Pages con `public/404.html`: lo que no es un archivo de `dist/` da 404 con esa página, no el index con 200 (soft 404).
import { desbordaEnHorizontal, expect, test, vigilar, violacionesDeAxe, violacionesDeCsp } from "./ayuda.ts";

test("lo que no es un archivo de dist/ da 404 con la página de public/404.html, no el index con 200", async ({ request }) => {
  for (const direccion of ["/assets/no-existe-AbC123.js", "/no-existe.png", "/alguna/ruta"]) {
    const r = await request.get(direccion);
    expect(r.status(), direccion).toBe(404);
    expect(r.headers()["content-type"], direccion).toContain("text/html");
    expect(await r.text(), direccion).toContain("No se encontró la página");
  }
});

test("la página «No se encontró la página»: texto, un enlace al inicio que anda, sin violaciones de la CSP ni de axe y sin desborde a 360 px", async ({ page }) => {
  const vigilancia = await vigilar(page);
  const respuesta = await page.goto("/alguna/ruta");
  expect(respuesta?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "No se encontró la página" })).toBeVisible();
  expect(await violacionesDeCsp(page), "violaciones de la CSP").toEqual([]);
  expect(await violacionesDeAxe(page), "axe a 1280 px").toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });
  expect((await desbordaEnHorizontal(page)).desborda, "desborde horizontal a 360 px").toBe(false);
  expect(await violacionesDeAxe(page), "axe a 360 px").toEqual([]);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await violacionesDeAxe(page), "axe en oscuro").toEqual([]);
  // El 404 mismo se cuenta como pedido con error: es lo esperado; no tiene que haber otro problema.
  expect(vigilancia.problemas.filter((p) => !p.includes("respuesta 404") && !p.includes("status of 404"))).toEqual([]);

  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/(#.*)?$/);
  await expect(page.locator("h1:visible")).toHaveCount(1);
});
