// Movimiento entre láminas (movimiento.ts, 14.11.1): solo lo que se puede probar sin navegador: que «menos movimiento» incluya «Sin animaciones» (`data-movimiento="quieto"` en <html>),
// que con un diálogo abierto o sin movimiento el cambio sea inmediato, que se pueda esperar a que termine la transición y qué navegadores no usan `startViewTransition`.
// Lo visual se mira en el navegador.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cambiarDeLamina, esWebKitSinChromium, esperarTransicion, quiereMenosMovimiento } from "../src/movimiento.ts";

afterEach(() => vi.unstubAllGlobals());

describe("quiereMenosMovimiento", () => {
  /** El sistema pide menos movimiento (o no) y <html> trae (o no) `data-movimiento`. */
  function preferencias(sistema: boolean, movimiento?: string) {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: sistema }) });
    vi.stubGlobal("document", { documentElement: { dataset: movimiento === undefined ? {} : { movimiento } } });
  }

  it("sin ninguna de las dos preferencias, el movimiento está permitido", () => {
    preferencias(false);
    expect(quiereMenosMovimiento()).toBe(false);
  });

  it("el sistema pide menos movimiento: sí", () => {
    preferencias(true);
    expect(quiereMenosMovimiento()).toBe(true);
  });

  it("«Sin animaciones» (`data-movimiento=\"quieto\"`): sí, aunque el sistema permita el movimiento", () => {
    preferencias(false, "quieto");
    expect(quiereMenosMovimiento()).toBe(true);
  });

  it("cualquier otro valor de `data-movimiento` no cuenta", () => {
    preferencias(false, "andando");
    expect(quiereMenosMovimiento()).toBe(false);
    preferencias(false, "");
    expect(quiereMenosMovimiento()).toBe(false);
  });

  it("las dos a la vez: sí", () => {
    preferencias(true, "quieto");
    expect(quiereMenosMovimiento()).toBe(true);
  });
});

// Los agentes de usuario son los que mandan hoy los navegadores (versiones de ejemplo).
const UA = {
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Edg/151.0.0.0",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  safariIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  chromeIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/151.0.0.0 Mobile/15E148 Safari/604.1",
  firefoxIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/146.0 Mobile/15E148 Safari/605.1.15",
  webkitPlaywright: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Safari/605.1.15",
};

describe("esWebKitSinChromium", () => {
  it("Safari y todo navegador de iPhone (que usan WebKit) cuentan; Chrome, Edge y Firefox no", () => {
    for (const ua of [UA.safariMac, UA.safariIphone, UA.chromeIphone, UA.firefoxIphone, UA.webkitPlaywright]) expect(esWebKitSinChromium({ userAgent: ua }), ua).toBe(true);
    for (const ua of [UA.chrome, UA.edge, UA.chromeAndroid, UA.firefox]) expect(esWebKitSinChromium({ userAgent: ua }), ua).toBe(false);
  });

  it("si el agente de usuario no dice nada, el fabricante «Apple» lo delata; un agente raro o vacío no cuenta", () => {
    expect(esWebKitSinChromium({ userAgent: "", vendor: "Apple Computer, Inc." })).toBe(true);
    expect(esWebKitSinChromium({ userAgent: UA.chrome, vendor: "Google Inc." })).toBe(false);
    expect(esWebKitSinChromium({ userAgent: "", vendor: "" })).toBe(false);
    expect(esWebKitSinChromium({ userAgent: "" })).toBe(false);
  });
});


describe("cambiarDeLamina", () => {
  /** Un documento mínimo: con `startViewTransition` espiado, el diálogo abierto que se diga, y el navegador que se diga. */
  function navegador(userAgent: string, opciones: { dialogoAbierto?: boolean; menosMovimiento?: boolean } = {}) {
    const iniciadas: unknown[] = [];
    const clases: string[] = [];
    vi.stubGlobal("window", { matchMedia: () => ({ matches: opciones.menosMovimiento === true }), innerHeight: 800 });
    vi.stubGlobal("navigator", { userAgent, vendor: "" });
    vi.stubGlobal("document", {
      querySelector: (selector: string) => (selector === "dialog[open]" && opciones.dialogoAbierto === true ? {} : null),
      documentElement: { classList: { add: (c: string) => clases.push(`+${c}`), remove: (c: string) => clases.push(`-${c}`) }, dataset: {} },
      startViewTransition: (actualizar: () => unknown) => {
        iniciadas.push(actualizar);
        const hecho = Promise.resolve(actualizar());
        return { ready: hecho, updateCallbackDone: hecho, finished: hecho };
      },
    });
    return { iniciadas, clases };
  }
  const dejarCorrer = () => new Promise((listo) => setTimeout(listo, 20));

  it("en Chromium la transición se inicia y el cambio corre dentro de ella", async () => {
    const { iniciadas, clases } = navegador(UA.chrome);
    let aplicado = 0;
    cambiarDeLamina(() => aplicado++);
    await dejarCorrer();
    expect(iniciadas).toHaveLength(1);
    expect(aplicado).toBe(1);
    expect(clases).toEqual(["+con-transicion", "-con-transicion"]);
  });

  it("en WebKit que no es Chromium no se usa startViewTransition: el cambio corre igual y entra la animación CSS", async () => {
    const { iniciadas } = navegador(UA.webkitPlaywright);
    let aplicado = 0;
    cambiarDeLamina(() => aplicado++);
    await dejarCorrer();
    expect(iniciadas).toHaveLength(0);
    expect(aplicado).toBe(1);
  });

  it("con menos movimiento, el cambio es inmediato y sin transición", () => {
    const { iniciadas } = navegador(UA.chrome, { menosMovimiento: true });
    let aplicado = 0;
    cambiarDeLamina(() => aplicado++);
    expect(aplicado).toBe(1); // sincrónico
    expect(iniciadas).toHaveLength(0);
  });

  it("con un diálogo abierto no hay transición encima", () => {
    const { iniciadas } = navegador(UA.chrome, { dialogoAbierto: true });
    let aplicado = 0;
    cambiarDeLamina(() => aplicado++);
    expect(aplicado).toBe(1);
    expect(iniciadas).toHaveLength(0);
  });

  it("un error al cambiar el estado dentro de la transición se informa, no se traga", async () => {
    navegador(UA.chrome);
    const fallo = new Error("falló aplicar");
    const documento = (globalThis as unknown as { document: { startViewTransition: unknown } }).document;
    documento.startViewTransition = () => ({ ready: Promise.resolve(), updateCallbackDone: Promise.reject(fallo), finished: Promise.reject(fallo) });
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    cambiarDeLamina(() => {});
    await dejarCorrer();
    expect(consola).toHaveBeenCalledWith(fallo);
    consola.mockRestore();
  });

  /** Una transición que termina cuando la prueba lo dice (`terminar`). */
  function transicionQueTermina() {
    let terminar!: () => void;
    const finished = new Promise<void>((listo) => (terminar = listo));
    const documento = (globalThis as unknown as { document: { startViewTransition: unknown } }).document;
    documento.startViewTransition = (actualizar: () => unknown) => ({ ready: Promise.resolve(), updateCallbackDone: Promise.resolve(actualizar()), finished });
    return terminar;
  }

  it("esperarTransicion: sin ninguna transición en curso se cumple enseguida", async () => {
    navegador(UA.chrome);
    let cumplida = false;
    void esperarTransicion().then(() => (cumplida = true));
    await dejarCorrer();
    expect(cumplida).toBe(true);
  });

  it("esperarTransicion: con una transición en curso espera a que termine, y después vuelve a cumplirse enseguida", async () => {
    navegador(UA.chrome);
    const terminar = transicionQueTermina();
    cambiarDeLamina(() => {});
    let cumplida = false;
    void esperarTransicion().then(() => (cumplida = true));
    await dejarCorrer();
    expect(cumplida).toBe(false);
    terminar();
    await dejarCorrer();
    expect(cumplida).toBe(true);
    let otra = false;
    void esperarTransicion().then(() => (otra = true));
    await dejarCorrer();
    expect(otra).toBe(true);
  });

  it("esperarTransicion: sin View Transitions (WebKit) espera a que termine la animación CSS de entrada, no antes", async () => {
    navegador(UA.webkitPlaywright);
    // El `<main>` de la página: guarda el oyente de «animationend» para poder dispararlo.
    const captura: { alTerminar: ((e: unknown) => void) | null } = { alTerminar: null };
    const principal = {
      addEventListener: (_nombre: string, oyente: (e: unknown) => void) => (captura.alTerminar = oyente),
      classList: { add: () => {}, remove: () => {} },
      offsetWidth: 0,
    };
    (globalThis as unknown as { document: { querySelector: (s: string) => unknown } }).document.querySelector = (selector: string) => (selector === "main" ? principal : null);
    vi.stubGlobal("HTMLElement", class {});
    cambiarDeLamina(() => {});
    await dejarCorrer();
    let cumplida = false;
    void esperarTransicion().then(() => (cumplida = true));
    await dejarCorrer();
    expect(cumplida).toBe(false);
    const elemento = Object.assign(new (globalThis as unknown as { HTMLElement: new () => object }).HTMLElement(), principal);
    captura.alTerminar?.({ target: elemento, currentTarget: elemento });
    await dejarCorrer();
    expect(cumplida).toBe(true);
  });

  it("esperarTransicion: sin `<main>` donde correr la animación CSS, no deja esperando", async () => {
    navegador(UA.webkitPlaywright);
    cambiarDeLamina(() => {});
    let cumplida = false;
    void esperarTransicion().then(() => (cumplida = true));
    await dejarCorrer();
    expect(cumplida).toBe(true);
  });

  it("esperarTransicion: una transición saltada o rota (`finished` rechazada) tampoco deja esperando", async () => {
    navegador(UA.chrome);
    const documento = (globalThis as unknown as { document: { startViewTransition: unknown } }).document;
    documento.startViewTransition = () => ({ ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished: Promise.reject(new Error("saltada")) });
    cambiarDeLamina(() => {});
    let cumplida = false;
    void esperarTransicion().then(() => (cumplida = true));
    await dejarCorrer();
    expect(cumplida).toBe(true);
  });
});
