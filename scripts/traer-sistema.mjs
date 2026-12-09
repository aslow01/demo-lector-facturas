// Trae a esta demo el sistema de diseño «Pie de rey» de la flota (demo-control-flota) sin paquete, submódulo ni enlace: copia los archivos tal cual, con su huella.
// Uso:
//   npm run traer-sistema -- <ruta de la carpeta de la flota> [--commit-publico <hash>] [--destino <carpeta>]
//   npm run traer-sistema -- --verificar [--destino <carpeta>]      (recalcula las huellas de lo ya copiado; sale con 1 si alguien editó una copia)
//
// Qué copia (la flota → esta demo; las rutas relativas dentro de `sistema/` se conservan, así `fuentes.css` encuentra sus woff2):
//   src/estilos/{tokens,base,fuentes}.css  → src/estilos/sistema/            src/estilos/fuentes/*.{woff2,txt}  → src/estilos/sistema/fuentes/
//   src/estilos/texturas/*.svg             → src/estilos/sistema/texturas/   src/componentes/teclado-llaves.ts  → src/sistema/teclado.ts
// Y escribe `src/estilos/sistema/ORIGEN.json` con el SHA-256 de cada archivo copiado. Esas copias NO se editan: lo propio de facturas va en `tokens-facturas.css`.
//
// `ORIGEN.json` viaja a la copia pública, así que lleva solo: el nombre del repositorio público de la flota, su commit público y las huellas. Nunca rutas locales
// ni commits de ramas sin subir. Si la flota todavía no es pública, `--commit-publico` se omite y el archivo lo dice («origen pendiente de publicar»); el commit local
// de la flota se imprime acá para anotarlo en el registro privado, y no se escribe en ningún archivo.
// Si algo falla (un archivo que falta, un commit mal escrito, una ruta local), no se escribe nada.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** El repositorio público de la flota (nombre solo, sin dueño ni dirección). */
export const REPOSITORIO_DE_ORIGEN = "demo-control-flota";
export const NOTA_ORIGEN_PENDIENTE = "origen pendiente de publicar";
const MANIFIESTO = "src/estilos/sistema/ORIGEN.json";
const CARPETA_SISTEMA = "src/estilos/sistema";
const RAIZ_POR_DEFECTO = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Archivos sueltos: de la flota a esta demo. */
const FIJOS = [
  ["src/estilos/tokens.css", `${CARPETA_SISTEMA}/tokens.css`],
  ["src/estilos/base.css", `${CARPETA_SISTEMA}/base.css`],
  ["src/estilos/fuentes.css", `${CARPETA_SISTEMA}/fuentes.css`],
  ["src/componentes/teclado-llaves.ts", "src/sistema/teclado.ts"],
];
/** Carpetas: se copia lo que cumple el patrón, conservando el resto de la ruta. */
const CARPETAS = [
  { origen: "src/estilos/fuentes/", destino: `${CARPETA_SISTEMA}/fuentes/`, patron: /\.(?:woff2|txt)$/i },
  { origen: "src/estilos/texturas/", destino: `${CARPETA_SISTEMA}/texturas/`, patron: /\.svg$/i },
];

/** Los archivos binarios se hashean byte a byte; el resto, sin la diferencia entre CRLF y LF (Git la cambia al bajar el repositorio en Windows). */
const BINARIOS = /\.(?:woff2?|ttf|otf|png|jpe?g|gif|ico|pdf)$/i;

/** SHA-256 hexadecimal de un archivo (`ruta` solo decide si es binario). */
export function huella(ruta, contenido) {
  let bytes = contenido;
  if (!BINARIOS.test(ruta)) {
    const sin = [];
    for (let i = 0; i < contenido.length; i++) if (!(contenido[i] === 13 && contenido[i + 1] === 10)) sin.push(contenido[i]);
    bytes = Uint8Array.from(sin);
  }
  return createHash("sha256").update(bytes).digest("hex");
}

/** `origenes`: las rutas de la flota (relativas a su raíz, con `/`). Devuelve qué se copia y adónde, ordenado por destino. Lanza un error si falta algo. */
export function planDeCopia(origenes) {
  const plan = [];
  for (const [origen, destino] of FIJOS) {
    if (!origenes.includes(origen)) throw new Error(`La flota no tiene ${origen}.`);
    plan.push({ origen, destino });
  }
  for (const c of CARPETAS) {
    const dentro = origenes.filter((o) => o.startsWith(c.origen) && c.patron.test(o));
    if (dentro.length === 0) throw new Error(`La flota no tiene archivos en ${c.origen} (¿es la carpeta correcta?).`);
    for (const origen of dentro) plan.push({ origen, destino: `${c.destino}${origen.slice(c.origen.length)}` });
  }
  return plan.sort((a, b) => (a.destino < b.destino ? -1 : a.destino > b.destino ? 1 : 0));
}

/** `true` si el texto trae algo que parezca una ruta de esta máquina: `D:\…`, `D:/…`, `\\servidor`, `/home/…`, `/Users/…`, o empieza con `/`. */
export function contieneRutaLocal(texto) {
  return /(?<![A-Za-z])[A-Za-z]:[\\/]/.test(texto) || /\\\\[^\\]/.test(texto) || /(?:^|[\s"'(=])\/(?:home|Users|mnt|tmp|var|etc|root)\//.test(texto) || /^\//.test(texto);
}

/** Un commit público: hexadecimal de 7 a 40 caracteres. Cualquier otra cosa (una ruta, texto suelto) se rechaza. */
export function validarCommitPublico(texto) {
  if (!/^[0-9a-f]{7,40}$/i.test(texto)) throw new Error(`El commit público tiene que ser un hash hexadecimal de 7 a 40 caracteres (llegó «${texto}»).`);
  return texto;
}

/** El contenido de `ORIGEN.json`. `archivos`: `[{ ruta, huella }]` con rutas relativas a la raíz de esta demo. Rechaza rutas locales en cualquier campo. */
export function armarManifiesto({ commitPublico, archivos }) {
  const huellas = {};
  for (const a of [...archivos].sort((x, y) => (x.ruta < y.ruta ? -1 : x.ruta > y.ruta ? 1 : 0))) huellas[a.ruta] = a.huella;
  const manifiesto = {
    repositorio: REPOSITORIO_DE_ORIGEN,
    commitPublico,
    ...(commitPublico === null ? { nota: NOTA_ORIGEN_PENDIENTE } : {}),
    archivos: huellas,
  };
  const local = Object.entries({ commitPublico: commitPublico ?? "", ...Object.fromEntries(Object.keys(huellas).map((r) => [r, r])) }).find(([, v]) => contieneRutaLocal(String(v)));
  if (local !== undefined) throw new Error(`El manifiesto tiene una ruta local (${local[0]}): ORIGEN.json viaja a la copia pública y no puede llevarla.`);
  return manifiesto;
}

/** Compara el manifiesto con lo que hay: `leer(ruta)` devuelve los bytes del archivo o `null` si no existe. Devuelve la lista de problemas (vacía si todo coincide). */
export function compararHuellas(manifiesto, leer) {
  const problemas = [];
  for (const [ruta, esperada] of Object.entries(manifiesto.archivos)) {
    const bytes = leer(ruta);
    if (bytes === null) problemas.push({ ruta, problema: "falta" });
    else if (huella(ruta, bytes) !== esperada) problemas.push({ ruta, problema: "editado" });
  }
  return problemas;
}

/** Recalcula las huellas del sistema que hay en `raiz`. `hay` es falso si todavía no se trajo (no hay `ORIGEN.json`). `problemas`: textos listos para mostrar. */
export function verificarSistema(raiz = RAIZ_POR_DEFECTO) {
  const ruta = join(raiz, MANIFIESTO);
  if (!existsSync(ruta)) return { hay: false, problemas: [] };
  const texto = readFileSync(ruta, "utf8");
  let manifiesto;
  try {
    manifiesto = JSON.parse(texto);
  } catch {
    return { hay: true, problemas: [`${MANIFIESTO}: no es un JSON válido`] };
  }
  const problemas = [];
  if (contieneRutaLocal(texto)) problemas.push(`${MANIFIESTO}: lleva una ruta local y viaja a la copia pública`);
  if (typeof manifiesto?.archivos !== "object" || manifiesto.archivos === null) return { hay: true, problemas: [...problemas, `${MANIFIESTO}: no tiene la lista de archivos`] };
  const leer = (r) => (existsSync(join(raiz, r)) ? readFileSync(join(raiz, r)) : null);
  for (const p of compararHuellas(manifiesto, leer)) problemas.push(`${p.ruta}: ${p.problema === "falta" ? "falta" : "editado (no coincide con su huella)"}`);
  return { hay: true, problemas };
}

/** Todos los archivos de `carpeta` (con subcarpetas), con la ruta relativa a `base` y `/` como separador. Una carpeta que no existe no tiene archivos. */
function archivosDe(base, carpeta = "") {
  const aqui = join(base, carpeta);
  if (!existsSync(aqui)) return [];
  return readdirSync(aqui, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? archivosDe(base, `${carpeta}${e.name}/`) : [`${carpeta}${e.name}`]));
}

function leerArgumentos(argv) {
  const r = { flota: null, destino: RAIZ_POR_DEFECTO, commitPublico: null, verificar: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--verificar") r.verificar = true;
    else if (a === "--destino" || a === "--commit-publico") {
      const valor = argv[++i];
      if (valor === undefined) throw new Error(`Falta el valor de ${a}.`);
      if (a === "--destino") r.destino = resolve(valor);
      else r.commitPublico = validarCommitPublico(valor);
    } else if (a.startsWith("--")) throw new Error(`Opción desconocida: ${a}`);
    else if (r.flota === null) r.flota = resolve(a);
    else throw new Error(`Sobra el argumento «${a}».`);
  }
  return r;
}

function traer({ flota, destino, commitPublico }) {
  const origenes = [...archivosDe(join(flota, "src", "estilos"), "").map((r) => `src/estilos/${r}`), ...archivosDe(join(flota, "src", "componentes"), "").map((r) => `src/componentes/${r}`)];
  const plan = planDeCopia(origenes);
  const contenidos = plan.map((p) => ({ ...p, bytes: readFileSync(join(flota, p.origen)) }));
  // Primero se arma todo y se valida; solo después se escribe, así un error no deja la demo a medias.
  const manifiesto = armarManifiesto({ commitPublico, archivos: contenidos.map((c) => ({ ruta: c.destino, huella: huella(c.destino, c.bytes) })) });
  const nuevos = new Set([...contenidos.map((c) => c.destino), MANIFIESTO]);
  const sobrantes = archivosDe(join(destino, CARPETA_SISTEMA)).map((r) => `${CARPETA_SISTEMA}/${r}`).filter((r) => !nuevos.has(r));
  for (const r of sobrantes) rmSync(join(destino, r));
  for (const c of contenidos) {
    mkdirSync(dirname(join(destino, c.destino)), { recursive: true });
    writeFileSync(join(destino, c.destino), c.bytes);
  }
  writeFileSync(join(destino, MANIFIESTO), `${JSON.stringify(manifiesto, null, 2)}\n`);
  console.log(`Copiados ${contenidos.length} archivos del sistema y escrito ${MANIFIESTO}.`);
  if (sobrantes.length > 0) console.log(`Borrados por ya no estar en la flota: ${sobrantes.join(", ")}.`);
  // Para el registro privado (no se escribe en ningún archivo): el commit local de la flota y si tenía cambios sin guardar.
  const commit = spawnSync("git", ["-C", flota, "rev-parse", "HEAD"], { encoding: "utf8" });
  const sucio = spawnSync("git", ["-C", flota, "status", "--porcelain", "--", "src/estilos", "src/componentes/teclado-llaves.ts"], { encoding: "utf8" });
  console.log(`Commit local de la flota (anotar en el registro privado, no va a ningún archivo): ${commit.status === 0 ? commit.stdout.trim() : "no se pudo leer (¿no es un repositorio?)"}.`);
  if (sucio.status === 0 && sucio.stdout.trim() !== "") console.warn("AVISO: la flota tiene cambios sin guardar en lo que se copió; la huella no corresponde a un commit.");
  if (commitPublico === null) console.log(`ORIGEN.json dice «${NOTA_ORIGEN_PENDIENTE}»: cuando la flota se publique, volver a correr con --commit-publico <hash>.`);
}

function main() {
  const args = leerArgumentos(process.argv.slice(2));
  if (args.verificar) {
    const { hay, problemas } = verificarSistema(args.destino);
    if (!hay) throw new Error(`No hay ${MANIFIESTO}: todavía no se trajo el sistema.`);
    for (const p of problemas) console.error(p);
    if (problemas.length > 0) {
      process.exitCode = 1;
      return;
    }
    console.log("Las copias del sistema coinciden con sus huellas.");
    return;
  }
  if (args.flota === null) throw new Error("Uso: npm run traer-sistema -- <ruta de la carpeta de la flota> [--commit-publico <hash>] [--destino <carpeta>]  |  traer-sistema --verificar");
  if (!existsSync(args.flota)) throw new Error(`No existe la carpeta de la flota: ${args.flota}`);
  traer(args);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(`FALLA: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = process.exitCode ?? 1;
  }
}
