// Ayuda de las pruebas de scripts como proceso: usa módulos de Node, que el proyecto no tipa (no hay @types/node).
// Arma una carpeta temporal con `scripts/<script>` (copia del de verdad) y los `archivos` que se pidan (texto o `Uint8Array`, con ruta relativa a esa carpeta),
// corre el script con `args` (cada «{RAIZ}» se cambia por la carpeta temporal), devuelve lo que salió y lee de vuelta los archivos de `leer`. Después borra todo.
// Los scripts buscan sus carpetas (`src/`, `dist/`) al lado de su propia carpeta `scripts/`, así que corren contra lo temporal y nunca contra el repositorio.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function correrScript(script, { archivos = {}, args = [], leer = [], env = {} } = {}) {
  const original = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "scripts", script);
  const raiz = mkdtempSync(join(tmpdir(), "prueba-script-"));
  try {
    mkdirSync(join(raiz, "scripts"));
    copyFileSync(original, join(raiz, "scripts", script));
    for (const [ruta, contenido] of Object.entries(archivos)) {
      const destino = join(raiz, ruta);
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, contenido);
    }
    const argumentos = args.map((a) => a.replaceAll("{RAIZ}", raiz));
    const r = spawnSync(process.execPath, [join(raiz, "scripts", script), ...argumentos], { encoding: "utf8", env: { ...process.env, ...env } });
    const leidos = {};
    for (const ruta of leer) leidos[ruta] = existsSync(join(raiz, ruta)) ? readFileSync(join(raiz, ruta), "utf8") : null;
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, leidos };
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}
