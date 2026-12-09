// Búsqueda de términos prohibidos (nombres de terceros que el repositorio público no puede nombrar).
// Módulo puro (sin lectura de archivos ni consola): lo usa `exportar-publico.mjs` y lo prueba `tests/prohibidos.test.ts`.
//
// Los términos NO están en el repositorio: viven en un archivo local no versionado (`scripts/prohibidos.local.json`,
// ignorado por git). Un hash sin sal de una palabra corta se recupera probando un diccionario, así que tampoco se guarda
// su huella.
//
// Formato del archivo local: `{ "palabras": ["término", "dos o tres palabras", "30-12345678-9", ...] }`.
//
// Cómo busca:
//  1. Normaliza el texto: pasa a su forma compatible (anchos completos, ligaduras), saca las marcas de acento y los
//     caracteres invisibles (espacio de ancho cero, guion blando), pasa a minúsculas y lleva a su letra ASCII las que no se
//     descomponen («ß», «ø», «ł», «æ») y las griegas y cirílicas que se parecen a una latina.
//  2. Lo parte en palabras (todo lo que no es letra ASCII o número separa).
//  3. Un término de UNA palabra se busca como trozo de cada palabra: encuentra «NombreAjenoCentral» o «nombre_ajeno_id».
//     Una frase de varias palabras (o un CUIT con guiones) se busca como esas palabras consecutivas y exactas.
//  4. Además, en forma «aplastada»: el texto sin ningún separador contra el término sin separadores, para encontrar
//     «N o m b r e», «nom_bre» o «nom - bre». Solo para términos de MINIMO_APLASTADO letras o números o más: con menos, la
//     búsqueda cruzaría palabras y daría hallazgos falsos todo el tiempo.
//
// Lo que no cubre: UTF-16 sin marca de orden, texto dentro de imágenes y letras de otros alfabetos sin parecido latino.

/** Ruta, desde la raíz del repositorio, del archivo local con los términos. Está en `.gitignore`. */
export const ARCHIVO_LOCAL = "scripts/prohibidos.local.json";

/** Mínimo de letras y números (sin separadores) para buscar un término en forma aplastada. */
export const MINIMO_APLASTADO = 8;

// Letras que NFKD no descompone en letra y marca, y letras de otros alfabetos que se confunden con una latina.
// Se arma con puntos de código para que este archivo siga siendo ASCII puro.
const EQUIVALENCIAS = new Map([
  [0xdf, "ss"], [0xe6, "ae"], [0x153, "oe"], [0xf8, "o"], [0xf0, "d"], [0xfe, "th"], [0x131, "i"], [0x127, "h"],
  [0x142, "l"], [0x111, "d"], [0x167, "t"], [0x14b, "n"], [0x138, "k"], [0x192, "f"],
  // cirílicas: а е о р с х у і ј ѕ к ԁ ԛ ԝ
  [0x430, "a"], [0x435, "e"], [0x43e, "o"], [0x440, "p"], [0x441, "c"], [0x445, "x"], [0x443, "y"], [0x456, "i"],
  [0x458, "j"], [0x455, "s"], [0x43a, "k"], [0x501, "d"], [0x51b, "q"], [0x51d, "w"],
  // griegas: α ε ζ ι κ ν ο ρ τ υ χ
  [0x3b1, "a"], [0x3b5, "e"], [0x3b6, "z"], [0x3b9, "i"], [0x3ba, "k"], [0x3bd, "v"], [0x3bf, "o"], [0x3c1, "p"],
  [0x3c4, "t"], [0x3c5, "u"], [0x3c7, "x"],
].map(([codigo, letra]) => [String.fromCodePoint(codigo), letra]));
const PATRON_EQUIVALENCIAS = new RegExp(`[${[...EQUIVALENCIAS.keys()].join("")}]`, "g");

/** Minúsculas, sin acentos ni caracteres invisibles y con las letras no ASCII llevadas a su equivalente («ñ» queda como «n»). */
export function normalizar(texto) {
  return texto
    .normalize("NFKD")
    .replace(/[\p{M}\p{Cf}]+/gu, "")
    .toLowerCase()
    .replace(PATRON_EQUIVALENCIAS, (letra) => EQUIVALENCIAS.get(letra) ?? letra);
}

/** Solo letras ASCII y números del texto normalizado, sin ningún separador. */
export function aplastar(texto) {
  return normalizar(texto).replace(/[^a-z0-9]+/g, "");
}

/** Palabras del texto ya normalizadas: lo que no es letra ASCII ni número separa. */
export function tokenizar(texto) {
  return normalizar(texto).split(/[^a-z0-9]+/).filter((t) => t !== "");
}

/**
 * Términos a partir del contenido del archivo local (`{ "palabras": [...] }`), cada uno como lista de palabras normalizadas.
 * Lo que no es texto o no tiene letras ni números se ignora. Un JSON roto o de otra forma lanza un error: un archivo mal
 * escrito no puede apagar la regla en silencio.
 */
export function terminosDeJson(contenido) {
  let datos;
  try {
    datos = JSON.parse(contenido);
  } catch {
    throw new Error(`${ARCHIVO_LOCAL} no es un JSON válido (se espera { "palabras": [...] }).`);
  }
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) {
    throw new Error(`${ARCHIVO_LOCAL} debe ser un objeto con la forma { "palabras": [...] }.`);
  }
  if (datos.palabras === undefined) return [];
  if (!Array.isArray(datos.palabras)) {
    throw new Error(`El campo "palabras" de ${ARCHIVO_LOCAL} debe ser una lista de textos.`);
  }
  return datos.palabras.filter((p) => typeof p === "string").map(tokenizar).filter((t) => t.length > 0);
}

/** ¿El texto contiene algún término de la lista (`string[][]`, de `terminosDeJson`)? */
export function contieneProhibido(texto, terminos) {
  if (terminos.length === 0) return false;
  const palabras = tokenizar(texto);
  const porPalabras = terminos.some((termino) => {
    if (termino.length === 1) {
      const unica = termino[0];
      return palabras.some((palabra) => palabra.includes(unica));
    }
    for (let i = 0; i + termino.length <= palabras.length; i++) {
      if (termino.every((parte, k) => palabras[i + k] === parte)) return true;
    }
    return false;
  });
  if (porPalabras) return true;
  const aplastado = aplastar(texto);
  return terminos.some((termino) => {
    const junto = termino.join("");
    return junto.length >= MINIMO_APLASTADO && aplastado.includes(junto);
  });
}

/** Números de línea (desde 1) del texto que contienen algún término. No devuelve el término: así un informe no lo escribe. */
export function lineasConProhibido(texto, terminos) {
  const salida = [];
  texto.split(/\r?\n/).forEach((linea, i) => {
    if (contieneProhibido(linea, terminos)) salida.push(i + 1);
  });
  return salida;
}

const EXTENSIONES_BINARIAS = new Set([
  ".png", ".gif", ".jpg", ".jpeg", ".webp", ".avif", ".ico", ".woff", ".woff2", ".ttf", ".otf", ".zip", ".gz", ".mp3", ".mp4", ".webm",
]);

function extensionDe(ruta) {
  const nombre = ruta.slice(Math.max(ruta.lastIndexOf("/"), ruta.lastIndexOf("\\")) + 1);
  const punto = nombre.lastIndexOf(".");
  return punto > 0 ? nombre.slice(punto).toLowerCase() : "";
}

/**
 * El texto de un archivo para buscar términos, o `null` si es binario (no hay nada que leer). Se revisa TODO lo que no es
 * binario, sea cual sea su extensión o aunque no tenga (`LICENSE`, `.nvmrc`). Es binario lo que tiene una extensión de
 * imagen, fuente o archivo comprimido, o bytes nulos al comienzo. Dos excepciones: el UTF-16 con marca de orden se lee
 * como texto (tiene bytes nulos), y el PDF se lee como texto plano (título y autor van sin comprimir).
 * @param {string} ruta
 * @param {Uint8Array} datos
 * @returns {string | null}
 */
export function textoParaRevisar(ruta, datos) {
  if (datos.length >= 2 && datos[0] === 0xff && datos[1] === 0xfe) return new TextDecoder("utf-16le").decode(datos);
  if (datos.length >= 2 && datos[0] === 0xfe && datos[1] === 0xff) return new TextDecoder("utf-16be").decode(datos);
  const extension = extensionDe(ruta);
  if (extension === ".pdf") return new TextDecoder("latin1").decode(datos);
  if (EXTENSIONES_BINARIAS.has(extension)) return null;
  if (datos.subarray(0, 8000).includes(0)) return null;
  return new TextDecoder("utf-8").decode(datos);
}

/**
 * Términos para una exportación, a partir del contenido del archivo local (`null`: no existe). Falla cerrado: sin el archivo,
 * o con un archivo sin términos, lanza un error, salvo que se haya pedido seguir sin lista (`--sin-lista-local`); en ese caso
 * devuelve `null` (no se aplica la búsqueda). Un archivo roto siempre lanza: una bandera no lo disimula.
 * @param {string | null} contenido
 * @param {boolean} permitirSinLista
 */
export function terminosParaExportar(contenido, permitirSinLista) {
  const ayuda = `Créalo con { "palabras": [...] }, o usa --sin-lista-local para exportar sin esa búsqueda (solo para pruebas: esa copia no se publica).`;
  if (contenido === null) {
    if (permitirSinLista) return null;
    throw new Error(`Falta ${ARCHIVO_LOCAL}: sin la lista de nombres de terceros la exportación no sigue. ${ayuda}`);
  }
  const terminos = terminosDeJson(contenido);
  if (terminos.length === 0) {
    if (permitirSinLista) return null;
    throw new Error(`${ARCHIVO_LOCAL} no tiene ningún término: la búsqueda no encontraría nada. ${ayuda}`);
  }
  return terminos;
}
