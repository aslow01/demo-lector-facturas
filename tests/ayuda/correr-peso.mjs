// Ayuda de `tests/peso.test.ts`: usa módulos de Node, que el proyecto no tipa (no hay @types/node).
// Arma `<tmp>/scripts/peso.mjs` y `<tmp>/dist/` con archivos casi incompresibles del tamaño pedido, ejecuta el script como proceso
// (busca `dist/` al lado de su carpeta `scripts/`) y borra lo temporal. Todo es inventado: no hay datos reales.
// Con `bytesDeJsInicial: 0` no arma `dist/index.html` (para probar el mensaje de «falta compilar»).
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function correrPesoConDist({ bytesDeJsInicial, bytesDePdf = 0, bytesDeTrabajadorQr = 0, bytesDeCss = 0, bytesDeFuentes = 0, enActions = false }) {
  const original = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "scripts", "peso.mjs");
  const raiz = mkdtempSync(join(tmpdir(), "peso-proceso-"));
  try {
    mkdirSync(join(raiz, "scripts"));
    mkdirSync(join(raiz, "dist", "assets"), { recursive: true });
    copyFileSync(original, join(raiz, "scripts", "peso.mjs"));
    if (bytesDeJsInicial > 0) {
      const hoja = bytesDeCss > 0 ? '<link rel="stylesheet" crossorigin href="/assets/index-PRUEBA.css">' : "";
      writeFileSync(join(raiz, "dist", "index.html"), `<!doctype html><script type="module" src="/assets/index-PRUEBA.js"></script>${hoja}`);
      writeFileSync(join(raiz, "dist", "assets", "index-PRUEBA.js"), randomBytes(bytesDeJsInicial));
    }
    if (bytesDePdf > 0) writeFileSync(join(raiz, "dist", "assets", "pdf-PRUEBA.js"), randomBytes(bytesDePdf));
    if (bytesDeTrabajadorQr > 0) writeFileSync(join(raiz, "dist", "assets", "qr-worker-PRUEBA.js"), randomBytes(bytesDeTrabajadorQr));
    if (bytesDeCss > 0) writeFileSync(join(raiz, "dist", "assets", "index-PRUEBA.css"), randomBytes(bytesDeCss));
    if (bytesDeFuentes > 0) writeFileSync(join(raiz, "dist", "assets", "fuente-PRUEBA.woff2"), randomBytes(bytesDeFuentes));
    const archivoDeResumen = join(raiz, "resumen.md");
    const env = { ...process.env, GITHUB_ACTIONS: enActions ? "true" : "", GITHUB_STEP_SUMMARY: enActions ? archivoDeResumen : "" };
    const r = spawnSync(process.execPath, [join(raiz, "scripts", "peso.mjs")], { encoding: "utf8", env });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, resumen: existsSync(archivoDeResumen) ? readFileSync(archivoDeResumen, "utf8") : "" };
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}
