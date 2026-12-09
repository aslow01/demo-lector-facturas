// Mide los contrastes de la paleta leyendo los valores reales de los tokens, en claro y en oscuro. Fórmula de luminancia relativa de WCAG 2.x.
// Sale con código 1 si algún par falla o no se puede medir. Uso: npm run contraste. Un par "justo" (menos de 0,3 por encima del mínimo) se marca con "~".
// Adaptado de `scripts/contraste.mjs` de la flota (demo-control-flota, etapa «Pie de rey»): las funciones puras son las mismas; las tablas de pares y la lectura de archivos son de esta demo.
//
// Qué hoja lee:
//   - con el sistema compartido ya traído (`src/estilos/sistema/tokens.css`, lo escribe `scripts/traer-sistema.mjs`): esa hoja más `src/estilos/tokens-facturas.css`
//     (si existe, se lee después y pisa), con `PARES` (los del sistema más los propios de facturas);
//   - antes de eso: `src/estilos/tokens.css` (la hoja de hoy) con `PARES_ACTUALES`.
//
// Los tokens se pueden escribir de tres maneras y el script lee las tres:
//   1. `light-dark(claro, oscuro)` en cada token, dentro de `:root`;
//   2. dos bloques: `:root { … }` con los valores claros y los oscuros repetidos en
//      `@media (prefers-color-scheme: dark) { :root:not([data-modo="claro"]) { … } }` y en `:root[data-modo="oscuro"] { … }`;
//   3. el formato de hoy: `:root { … }` y `@media (prefers-color-scheme: dark) { :root { … } }`.
// Los demás bloques (`.objeto { … }`, componentes, otras media queries) se ignoran: lo que se mide es lo que vale en `:root`.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Un par es «justo» si queda a menos de esto por encima de su mínimo. */
export const MARGEN_JUSTO = 0.3;

// ---------- Lectura de tokens ----------

/** Parte `texto` por las comas que no están dentro de paréntesis. */
function partirComas(texto) {
  const partes = [];
  let profundidad = 0;
  let inicio = 0;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (c === "(") profundidad++;
    else if (c === ")") profundidad--;
    else if (c === "," && profundidad === 0) {
      partes.push(texto.slice(inicio, i).trim());
      inicio = i + 1;
    }
  }
  partes.push(texto.slice(inicio).trim());
  return partes;
}

/** Los bloques `prelude { cuerpo }` del nivel superior de `texto` (el cuerpo de un @media se vuelve a recorrer aparte). */
function bloques(texto) {
  const salida = [];
  let inicio = 0;
  let i = 0;
  while (i < texto.length) {
    const c = texto[i];
    if (c === ";") {
      inicio = i + 1;
    } else if (c === "{") {
      let profundidad = 1;
      let j = i + 1;
      while (j < texto.length && profundidad > 0) {
        if (texto[j] === "{") profundidad++;
        else if (texto[j] === "}") profundidad--;
        j++;
      }
      salida.push({ prelude: texto.slice(inicio, i).trim().replace(/\s+/g, " "), cuerpo: texto.slice(i + 1, j - 1) });
      inicio = j;
      i = j;
      continue;
    }
    i++;
  }
  return salida;
}

/** Declaraciones `--nombre: valor` de un cuerpo (el `;` dentro de paréntesis no corta). */
function declaraciones(cuerpo) {
  const salida = [];
  let profundidad = 0;
  let inicio = 0;
  const cortes = [];
  for (let i = 0; i <= cuerpo.length; i++) {
    const c = cuerpo[i];
    if (c === "(") profundidad++;
    else if (c === ")") profundidad--;
    else if ((c === ";" && profundidad === 0) || i === cuerpo.length) {
      cortes.push(cuerpo.slice(inicio, i));
      inicio = i + 1;
    }
  }
  for (const corte of cortes) {
    const m = /^\s*--([a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/.exec(corte);
    if (m !== null) salida.push([m[1], m[2]]);
  }
  return salida;
}

const SELECTOR_BASE = /^:root(?::not\(\[data-modo=["']?claro["']?\]\))?$/;
const SELECTOR_CLARO = /^:root\[data-modo=["']?claro["']?\]$/;
const SELECTOR_OSCURO = /^:root\[data-modo=["']?oscuro["']?\]$/;

/**
 * Lee los tokens (`--c-*`, `--obj-*`, …) de un CSS en los dos modos. Devuelve los valores crudos, con alias y `color-mix` sin resolver.
 * Lanza un error con mensaje claro si no hay ningún bloque `:root`.
 */
export function leerTokens(css) {
  const texto = css.replaceAll("\r\n", "\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const claro = {};
  const oscuroExplicito = {};
  let hayRaiz = false;

  const aplicar = (cuerpo, destino) => {
    for (const [nombre, valor] of declaraciones(cuerpo)) {
      const ld = /^light-dark\(([\s\S]*)\)$/.exec(valor);
      if (ld === null) {
        if (destino === "claro" || destino === "ambos") claro[nombre] = valor;
        if (destino === "oscuro" || destino === "ambos") oscuroExplicito[nombre] = valor;
        continue;
      }
      const dos = partirComas(ld[1]);
      if (dos.length !== 2 || dos[0] === "" || dos[1] === "") throw new Error(`light-dark() mal formado en --${nombre}: ${valor}`);
      if (destino !== "oscuro") claro[nombre] = dos[0];
      if (destino !== "claro") oscuroExplicito[nombre] = dos[1];
    }
  };

  const recorrer = (fuente, enMediaOscura) => {
    for (const { prelude, cuerpo } of bloques(fuente)) {
      if (prelude.startsWith("@media")) {
        if (/prefers-color-scheme:\s*dark/.test(prelude)) recorrer(cuerpo, true);
      } else if (prelude.startsWith("@")) {
        continue;
      } else if (SELECTOR_BASE.test(prelude)) {
        hayRaiz = true;
        aplicar(cuerpo, enMediaOscura ? "oscuro" : "ambos");
      } else if (SELECTOR_OSCURO.test(prelude)) {
        hayRaiz = true;
        aplicar(cuerpo, "oscuro");
      } else if (SELECTOR_CLARO.test(prelude) && !enMediaOscura) {
        hayRaiz = true;
        aplicar(cuerpo, "claro");
      }
    }
  };
  recorrer(texto, false);

  if (!hayRaiz) throw new Error("No se encontró ningún bloque `:root` en el CSS de tokens: ¿cambió la estructura del archivo?");
  return { claro, oscuro: { ...claro, ...oscuroExplicito } };
}

// ---------- Resolución de colores ----------

/** Sigue los alias `var(--otro)` hasta un valor que no lo es (puede seguir siendo un `color-mix` con `var()` adentro). */
export function resolverToken(tokens, nombre) {
  let actual = nombre;
  for (let pasos = 0; pasos <= 16; pasos++) {
    const valor = tokens[actual];
    if (valor === undefined) throw new Error(`Falta el token --${actual}`);
    const alias = /^var\(\s*--([a-z0-9-]+)\s*\)$/.exec(valor);
    if (alias === null) return valor;
    actual = alias[1];
  }
  throw new Error(`Alias circular en --${nombre}`);
}

function rgb(hex) {
  const corto = /^#([0-9a-f]{3})$/i.exec(hex);
  const largo = /^#([0-9a-f]{6})$/i.exec(hex);
  if (corto === null && largo === null) throw new Error(`Color no soportado: ${hex}`);
  const digitos = largo !== null ? largo[1] : [...corto[1]].map((d) => d + d).join("");
  const n = parseInt(digitos, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Hex de un color [r, g, b] (para mostrar). */
export function aHex([r, g, b]) {
  return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

function colorDeValor(tokens, valor, profundidad) {
  if (profundidad > 16) throw new Error(`Alias circular al resolver ${valor}`);
  const alias = /^var\(\s*--([a-z0-9-]+)\s*\)$/.exec(valor);
  if (alias !== null) return colorDeToken(tokens, alias[1], profundidad + 1);
  const mezcla = /^color-mix\(([\s\S]*)\)$/.exec(valor);
  if (mezcla === null) return rgb(valor);
  // color-mix(in srgb, A p%, B [q%]): solo el espacio sRGB, que es el que usa la hoja.
  const [espacio, a, b] = partirComas(mezcla[1]);
  if (espacio !== "in srgb" || a === undefined || b === undefined) throw new Error(`Color no soportado: ${valor}`);
  const partir = (texto) => {
    const m = /^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/.exec(texto);
    return { color: colorDeValor(tokens, m[1].trim(), profundidad + 1), pct: m[2] === undefined ? undefined : Number(m[2]) };
  };
  const pa = partir(a);
  const pb = partir(b);
  const pesoA = pa.pct ?? (pb.pct === undefined ? 50 : 100 - pb.pct);
  const pesoB = pb.pct ?? 100 - pesoA;
  const suma = pesoA + pesoB;
  return pa.color.map((c, i) => (c * pesoA + pb.color[i] * pesoB) / suma);
}

/** Color [r, g, b] de un token en un modo (`tokens` es `leerTokens(css).claro` o `.oscuro`). */
export function colorDeToken(tokens, nombre, profundidad = 0) {
  return colorDeValor(tokens, resolverToken(tokens, nombre), profundidad);
}

// ---------- Medición ----------

/** Luminancia relativa de WCAG 2.x. */
export function luminancia(color) {
  const [r, g, b] = color.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste entre dos colores (de 1 a 21; no depende del orden). */
export function razonDeContraste(a, b) {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (oscura + 0.05);
}

/** Mide un par en un modo. No lanza: un token faltante o un color no soportado vuelve como `estado: "error"`. */
export function medirPar(tokens, par) {
  try {
    // `par.derivados` (opcional): tokens que solo existen para medir (por ejemplo, una trama de líneas finas mezclada con su papel). Se resuelven con los tokens del modo.
    const t = par.derivados === undefined ? tokens : { ...tokens, ...par.derivados };
    const razon = razonDeContraste(colorDeToken(t, par.a), colorDeToken(t, par.b));
    const estado = razon < par.minimo ? "falla" : razon < par.minimo + MARGEN_JUSTO ? "justo" : "ok";
    return { razon, estado };
  } catch (e) {
    return { razon: null, estado: "error", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Lee `css` y mide todos los pares en claro y en oscuro. Los pares con `solo` se miden únicamente en ese modo. */
export function medirTodo(css, pares = PARES) {
  const { claro, oscuro } = leerTokens(css);
  const filas = pares.map((par) => ({
    par,
    claro: par.solo === "oscuro" ? null : medirPar(claro, par),
    oscuro: par.solo === "claro" ? null : medirPar(oscuro, par),
  }));
  const medidas = filas.flatMap((f) => [f.claro, f.oscuro]).filter((m) => m !== null);
  const cuenta = (estado) => medidas.filter((m) => m.estado === estado).length;
  return { filas, mediciones: medidas.length, fallos: cuenta("falla"), justos: cuenta("justo"), errores: cuenta("error") };
}


/** Los 124 pares del sistema compartido (la sección 15.3.3 de la especificación de la flota): nombres del sistema y objetos. */
function paresDelSistema() {
  const lista = [];
  const par = (grupo, a, b, minimo, solo) => lista.push(solo === undefined ? { grupo, a, b, minimo } : { grupo, a, b, minimo, solo });
  const planos = ["c-papel", "c-hoja", "c-papel-2"];
  const conSuave = [...planos, "c-pleno-suave"];

  for (const t of ["c-tinta", "c-tinta-2", "c-tinta-3"]) for (const f of planos) par("Texto", t, f, 4.5);
  for (const t of ["c-tinta", "c-tinta-2", "c-tinta-3"]) par("Texto en fila elegida", t, "c-pleno-suave", 4.5);
  for (const f of conSuave) par("Enlace", "c-pleno-texto", f, 4.5);
  for (const f of [...conSuave, "c-crit-fondo", "c-aten-fondo", "c-ok-fondo"]) par("Foco (3:1)", "c-pleno-texto", f, 3);
  par("Foco sobre lo oscuro (3:1)", "c-foco-oscuro", "c-lat", 3);
  par("Foco sobre lo oscuro (3:1)", "c-foco-oscuro", "c-crit-relleno", 3);
  par("Foco sobre el pleno (3:1)", "c-sobre-pleno", "c-pleno", 3);
  par("Canto (3:1)", "c-sobre-pleno", "c-crit-relleno", 3, "claro");
  par("Campos (3:1)", "c-pleno", "c-crit-relleno", 3, "oscuro");
  par("Tinta como acción", "c-sobre-tinta", "c-tinta", 4.5);
  par("Tinta como acción", "c-sobre-tinta", "c-tinta-hover", 4.5);
  for (const f of planos) par("Canto del primario (3:1)", "c-tinta-borde", f, 3);
  for (const f of conSuave) par("Tinta como marca (3:1)", "c-tinta", f, 3);
  for (const f of [...conSuave, "c-crit-fondo"]) par("Control (3:1)", "c-control", f, 3);
  par("Deshabilitado", "c-tinta-3", "c-papel-2", 4.5);
  par("Pleno", "c-sobre-pleno", "c-pleno", 4.5);
  par("Pleno", "c-sobre-pleno-2", "c-pleno", 4.5);
  par("Pleno", "c-sobre-pleno", "c-pleno-hover", 4.5);
  par("Pleno", "c-sobre-pleno-2", "c-pleno-hover", 4.5);
  for (const f of ["c-papel", "c-hoja"]) par("Pleno como campo (3:1)", "c-pleno", f, 3);
  for (const f of [...planos, "c-crit-fondo", "c-pleno-suave"]) par("Crítico (texto)", "c-crit", f, 4.5);
  par("Crítico (texto)", "c-tinta", "c-crit-fondo", 4.5);
  par("Crítico (texto)", "c-tinta-2", "c-crit-fondo", 4.5);
  par("Crítico (relleno)", "c-sobre-solido", "c-crit-relleno", 4.5);
  for (const f of [...planos, "c-crit-fondo"]) par("Crítico (marca, 3:1)", "c-crit-marca", f, 3);
  for (const f of ["c-hoja", "c-papel"]) par("Crítico (campo, 3:1)", "c-crit-relleno", f, 3);
  for (const f of [...planos, "c-aten-fondo", "c-pleno-suave"]) par("Atención (texto)", "c-aten", f, 4.5);
  par("Atención (texto)", "c-tinta", "c-aten-fondo", 4.5);
  par("Atención (texto)", "c-tinta-2", "c-aten-fondo", 4.5);
  for (const f of [...planos, "c-aten-fondo"]) par("Atención (marca, 3:1)", "c-aten-relleno", f, 3);
  for (const f of [...planos, "c-ok-fondo", "c-pleno-suave"]) par("En orden (texto)", "c-ok", f, 4.5);
  par("En orden (texto)", "c-tinta", "c-ok-fondo", 4.5);
  par("En orden (texto)", "c-tinta-2", "c-ok-fondo", 4.5);
  for (const f of ["c-hoja", "c-papel-2", "c-pleno-suave"]) par("Mes y neutro (marca, 3:1)", "c-tinta-3", f, 3);
  par("Lateral", "c-lat-tx", "c-lat", 4.5);
  par("Lateral", "c-lat-tx-2", "c-lat", 4.5);

  // Objetos: lo que se toca y representa una cosa física (chapa, llave, rótulo de cota). De noche siguen siendo papel claro.
  par("Objeto", "obj-tinta", "obj-hoja", 4.5);
  par("Objeto", "obj-tinta", "obj-papel", 4.5);
  par("Objeto", "obj-tinta", "obj-papel-2", 4.5);
  par("Objeto", "obj-tinta-2", "obj-hoja", 4.5);
  par("Objeto", "obj-tinta-2", "obj-papel-2", 4.5);
  par("Objeto", "obj-tinta-3", "obj-hoja", 4.5);
  par("Objeto", "obj-tinta-3", "obj-papel", 4.5);
  par("Objeto", "obj-tinta", "obj-pleno-suave", 4.5);
  par("Objeto", "obj-tinta-2", "obj-pleno-suave", 4.5);
  par("Objeto", "obj-sobre-franja", "obj-franja", 4.5);
  par("Objeto", "obj-crit", "obj-crit-fondo", 4.5);
  par("Objeto", "obj-ok", "obj-ok-fondo", 4.5);
  par("Objeto", "obj-enlace", "obj-hoja", 4.5);
  par("Objeto", "obj-crit", "obj-hoja", 4.5);
  par("Objeto", "obj-aten", "obj-hoja", 4.5);
  par("Objeto", "obj-aten", "obj-aten-fondo", 4.5);
  par("Objeto", "obj-ok", "obj-hoja", 4.5);
  par("Objeto", "c-sobre-solido", "obj-crit-relleno", 4.5);
  par("Objeto (marca, 3:1)", "obj-franja", "obj-hoja", 3);
  par("Objeto (marca, 3:1)", "obj-control", "obj-hoja", 3);
  par("Objeto (marca, 3:1)", "obj-crit-relleno", "obj-hoja", 3);
  par("Objeto (marca, 3:1)", "obj-aten-relleno", "obj-hoja", 3);
  par("Objeto (marca, 3:1)", "obj-tinta-3", "obj-papel-2", 3);
  par("Objeto (marca, 3:1)", "obj-contorno", "obj-crit-relleno", 3, "oscuro");
  par("Objeto (marca, 3:1)", "obj-contorno", "obj-franja", 3, "oscuro");
  // El objeto contra el plano: de día se recorta por su contorno o su cuerpo, de noche por su papel claro.
  par("Objeto contra el plano (3:1)", "obj-tinta", "c-papel", 3, "claro");
  par("Objeto contra el plano (3:1)", "obj-tinta", "c-hoja", 3, "claro");
  for (const f of ["c-papel", "c-hoja", "c-papel-2", "c-pleno-suave"]) par("Objeto contra el plano (3:1)", "obj-hoja", f, 3, "oscuro");
  for (const f of planos) par("Objeto contra el plano (3:1)", "obj-crit-relleno", f, 3, "claro");
  par("Objeto contra el plano (3:1)", "obj-franja", "c-papel", 3, "claro");
  for (const f of planos) par("Objeto contra el plano (3:1)", "obj-contorno", f, 3, "oscuro");
  return lista;
}


// ---------- Tabla de pares ----------
// Formato de un par: { grupo, a, b, minimo, solo? }. `a` es el texto o la marca y `b` el fondo, con el nombre del token sin los dos guiones.
// `minimo` es 4,5 (texto) o 3 (marcas, bordes de controles, objetos: 1.4.11). `solo: "claro" | "oscuro"`: el par no se usa en el otro modo.

/** Pares de la hoja de hoy (`--c-fondo`, `--c-texto`, …). Se usan hasta que llega el sistema compartido; después, los nombres viejos son alias y no se miden. */
function paresActuales() {
  const lista = [];
  const par = (grupo, a, b, minimo) => lista.push({ grupo, a: `c-${a}`, b: `c-${b}`, minimo });
  const tonos = ["ok", "pendiente", "revisar", "diferencia", "neutro"];
  for (const t of ["texto", "texto-2", "texto-3"]) for (const f of ["fondo", "superficie", "superficie-2", "escritorio", "ventana-barra"]) par("Texto", t, f, 4.5);
  par("Texto sobre la fila elegida", "texto", "acento-suave", 4.5);
  for (const f of ["fondo", "superficie", "ventana-barra"]) par("Acento (enlace, texto)", "acento", f, 4.5);
  par("Botón primario", "acento-texto", "acento", 4.5);
  par("Botón primario (cursor encima)", "acento-texto", "acento-hover", 4.5);
  for (const t of tonos) par("Etiqueta (texto / fondo)", `${t}-t`, `${t}-f`, 4.5);
  for (const t of tonos) par("Tono / superficie (mensajes)", `${t}-t`, "superficie", 4.5);
  par("Borde de controles (1.4.11)", "borde-fuerte", "superficie", 3);
  par("Foco (3:1)", "foco", "superficie", 3);
  return lista;
}

/**
 * Los pares propios de facturas: los 56 de la sección 14.3.3 de la especificación de la interfaz, con el número de la tabla en el grupo. Los que repiten a otro de la misma tabla o a uno del sistema se
 * miden una sola vez: 17 es el 11, 24 es el 8, 25 es el 13, 26 es el 14, 27 es «Objeto contra el plano» del sistema, 42 es el 35 y 56 es el 1.
 * Las tramas son rayas finas sobre el papel: lo que se mide es la raya mezclada con su papel (`derivados`), con el mismo porcentaje de la trama.
 */
function paresDeFacturas() {
  const lista = [];
  const par = (n, a, b, minimo, extra = {}) => lista.push({ grupo: `Facturas, par ${n}`, a, b, minimo, ...extra });
  const hiloDe = (nombre, color, porcentaje, papel) => ({ [nombre]: `color-mix(in srgb, var(--${color}) ${porcentaje}%, var(--${papel}))` });
  const hilo = hiloDe("fa-hilo-falta", "c-tinta", 58, "c-hoja");
  const hiloObj = hiloDe("fa-hilo-falta-obj", "obj-tinta", 58, "obj-hoja");

  par(1, "fa-hilo-falta", "c-hoja", 3, { derivados: hilo });
  par(2, "c-aten-relleno", "c-hoja", 3);
  par(3, "c-crit-marca", "c-hoja", 3);
  par(4, "c-crit-relleno", "c-hoja", 3);
  par(5, "c-tinta", "c-crit-relleno", 3);
  par(6, "c-tinta", "c-hoja", 4.5);
  par(7, "c-tinta-2", "c-hoja", 4.5);
  par(8, "c-sobre-solido", "c-crit-relleno", 4.5);
  par(9, "c-aten", "c-aten-fondo", 4.5);
  par(10, "c-tinta-3", "c-papel", 4.5);
  par(11, "c-sobre-pleno", "c-pleno", 4.5);
  par(12, "c-sobre-pleno-2", "c-pleno", 4.5);
  par(13, "c-sobre-pleno", "c-crit-relleno", 3, { solo: "claro" });
  par(14, "c-pleno", "c-crit-relleno", 3, { solo: "oscuro" });
  par(15, "c-lat-tx", "c-lat", 4.5);
  par(16, "c-lat-tx-2", "c-lat", 3);
  par(18, "c-crit", "c-crit-fondo", 4.5);
  par(19, "c-aten", "c-aten-fondo", 4.5);
  par(20, "c-aten", "c-papel-2", 4.5);
  par(21, "c-crit", "c-hoja", 4.5);
  par(22, "c-tinta-2", "c-papel-2", 4.5);
  par(23, "c-sobre-tinta", "c-tinta", 4.5);
  par(28, "obj-tinta", "obj-hoja", 4.5);
  par(29, "obj-tinta-2", "obj-hoja", 4.5);
  par(30, "obj-aten", "obj-aten-fondo", 4.5);
  par(31, "c-sobre-solido", "obj-crit-relleno", 4.5);
  par(32, "obj-enlace", "obj-pleno-suave", 4.5);
  par(33, "obj-franja", "obj-hoja", 3);
  par(34, "obj-tinta-3", "obj-hoja", 4.5);
  par(35, "obj-sobre-franja", "obj-franja", 4.5);
  par(36, "obj-sobre-franja-2", "obj-franja", 4.5);
  par(37, "obj-crit", "obj-hoja", 4.5);
  par(38, "obj-aten", "obj-hoja", 4.5);
  par(39, "obj-ok", "obj-hoja", 4.5);
  par(40, "obj-tinta", "c-banda", 4.5);
  par(41, "obj-tinta-2", "c-banda", 4.5);
  par(43, "obj-enlace", "obj-hoja", 3);
  par(44, "c-pleno-texto", "c-hoja", 3);
  par(45, "c-crit-relleno", "c-hoja", 3);
  par(46, "c-tinta", "c-hoja", 4.5);
  par(47, "c-tinta-2", "c-hoja", 4.5);
  par(48, "c-lat-tx-2", "c-lat", 4.5);
  par(49, "c-control", "c-hoja", 3);
  par(50, "c-pleno-texto", "c-pleno-suave", 3);
  par(51, "c-tinta", "c-pleno-suave", 4.5);
  par(52, "c-control", "c-papel", 3);
  par(53, "fa-hilo-falta-obj", "obj-hoja", 3, { derivados: hiloObj });
  par(54, "obj-aten-relleno", "obj-hoja", 3);
  par(55, "obj-crit-relleno", "obj-hoja", 3);
  return lista;
}

/** Pares propios de facturas (tokens de `tokens-facturas.css`: tramas, canto, banda…), de la sección 14.3.3. */
export const PARES_FACTURAS = paresDeFacturas();
/** Pares de la hoja de hoy. */
export const PARES_ACTUALES = paresActuales();
/** Los 124 pares del sistema compartido (nombres `c-*` y `obj-*` de la flota), medidos acá con los tokens de esta demo. */
export const PARES_SISTEMA = paresDelSistema();
/** Lo que se mide con el sistema compartido: los pares del sistema más los propios de facturas. */
export const PARES = [...PARES_SISTEMA, ...PARES_FACTURAS];

// ---------- Programa principal ----------

/** Las hojas que se leen y la tabla que se mide, según lo que haya en `src/estilos/`. Lanza un error claro si no hay ninguna. */
function fuentes(raiz) {
  const estilos = join(raiz, "src", "estilos");
  const sistema = join(estilos, "sistema", "tokens.css");
  if (existsSync(sistema)) {
    const propios = join(estilos, "tokens-facturas.css");
    return { archivos: existsSync(propios) ? [sistema, propios] : [sistema], pares: PARES };
  }
  const hoy = join(estilos, "tokens.css");
  if (existsSync(hoy)) return { archivos: [hoy], pares: PARES_ACTUALES };
  throw new Error("No se encontró ninguna hoja de tokens (src/estilos/sistema/tokens.css ni src/estilos/tokens.css).");
}

function main() {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
  const { archivos, pares } = fuentes(raiz);
  const css = archivos.map((a) => readFileSync(a, "utf8")).join("\n");
  const { filas, mediciones, fallos, justos, errores } = medirTodo(css, pares);
  const fmt = (n) => n.toFixed(2).replace(".", ",");
  const celda = (m) => {
    if (m === null) return "     —";
    if (m.estado === "error") return "   ERR";
    const marca = m.estado === "falla" ? "x" : m.estado === "justo" ? "~" : " ";
    return `${marca}${fmt(m.razon).padStart(5)}`;
  };
  console.log(`Hojas leídas: ${archivos.map((a) => a.slice(raiz.length + 1).replaceAll("\\", "/")).join(", ")}`);
  console.log("Contraste de la paleta (claro | oscuro). Marca: x falla, ~ justo (< 0,3 sobre el mínimo), ERR no se pudo medir, — no se usa en ese modo.\n");
  let grupoActual = "";
  for (const { par, claro, oscuro } of filas) {
    if (par.grupo !== grupoActual) {
      grupoActual = par.grupo;
      console.log(`\n${grupoActual}`);
    }
    const nombre = `${par.a} / ${par.b}`;
    console.log(`  ${nombre.padEnd(44)} ${celda(claro)}  |  ${celda(oscuro)}   (mínimo ${par.minimo})`);
  }
  const mensajes = new Set(filas.flatMap((f) => [f.claro, f.oscuro]).flatMap((m) => (m?.estado === "error" ? [m.error] : [])));
  if (mensajes.size > 0) {
    console.log(`\nNo se pudieron medir (${mensajes.size} causas distintas):`);
    for (const m of mensajes) console.log(`  - ${m}`);
  }
  console.log(`\n${mediciones} mediciones: ${fallos} fallan, ${justos} justas, ${errores} con error.`);
  process.exitCode = fallos > 0 || errores > 0 ? 1 : 0;
}

// `pathToFileURL` arma la misma URL que `import.meta.url` en Windows y en Linux (CI); así los tests importan el módulo sin que corra `main`.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(`FALLA: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 2;
  }
}
