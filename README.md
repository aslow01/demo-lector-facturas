# Lector y conciliador de facturas

[![CI](https://github.com/aslow01/demo-lector-facturas/actions/workflows/ci.yml/badge.svg)](https://github.com/aslow01/demo-lector-facturas/actions/workflows/ci.yml)

## In English

An invoice reader and reconciler: it reads Argentine electronic invoices (PDF or image with the ARCA QR code) and matches them against a CSV exported from a management system, showing which invoices still need to be entered, which were entered wrongly and which were entered twice. It runs entirely in the browser and all data is fictional.

A fifth module, **Payments**, closes the cycle: it matches a bank-style payments CSV against the invoices and shows which are paid, partly paid or unpaid, and which payments have no invoice, are duplicated or were authorized by the person who entered them.

Stack: TypeScript and Vite, with only `pdfjs-dist` and `jsqr` in production; the matching is a deterministic rule, with no AI in the browser. The interface uses the "Pie de rey" design system (a vernier-caliper look: sheets with a side menu of five modules), shared as verified copies with the sister demo `demo-control-flota`.

Live demo: <https://facturas.matiasormeno.com.ar>

Run it locally (Node 24, npm 11): `npm install`, `npm run dev`, `npm test`. Checks: `npm run build`, `npm run peso` (bundle budgets), `npm run contraste` (colour contrast) and `npm run e2e` (Playwright with axe).

Conceived, designed and directed by Matías Ariel Ormeño; built with AI.

The rest of this README and the code identifiers are in Spanish.

Lee facturas electrónicas argentinas (PDF o imagen con el QR de ARCA) y las cruza con un CSV exportado del sistema de gestión.
Responde en segundos qué facturas recibidas **falta cargar**, cuáles están **mal cargadas** y cuáles figuran **cargadas dos veces**.
Para administración y cuentas a pagar. Todo corre en el navegador y todos los datos son ficticios.

**Demo en vivo:** <https://facturas.matiasormeno.com.ar>

## Capturas

Todas con datos ficticios (botón "Ver un ejemplo completo"), con el diseño «Pie de rey». La demo en vivo muestra lo mismo.

![Cruce del lote en escritorio: la regla graduada con 11 de 21 facturas que cierran y, a continuación, los tramos de lo que no cierra (falta cargar, duplicadas, mal cargadas, para revisar y sin QR), con la leyenda, los talones numerados por comprobante y la llamada «Acción del día».](docs/capturas/resultado.png)

![Cruce del lote en el teléfono (360 píxeles de ancho): la misma regla, la leyenda, los talones en un riel que se desplaza y el botón de la acción del día encima de la barra de módulos.](docs/capturas/celular-360.png)

![Cruce del lote en modo oscuro, con los mismos tramos, tramas y textos.](docs/capturas/modo-oscuro.png)

![Planilla de 21 comprobantes con la regla en pequeño, los filtros, la búsqueda y, por fila, el estado de la conciliación y qué hacer: ya cargada, mal cargada, cargada dos veces en el sistema, falta cargar con sus días, duplicada.](docs/capturas/planilla.png)

![Pagos: «Falta pagar $ 215.935,65», la regla de saldo con lo pagado, lo impago, el pago parcial y lo de 30 días o más, y el extracto de ejemplo.](docs/capturas/pagos.png)

![La escena «Conciliado»: las facturas recibidas cierran todas, el sello lo dice y la llamada indica qué queda en el sistema: dos líneas sin factura recibida.](docs/capturas/conciliado.png)

## Qué hace

- **Lee** facturas (PDF, imagen o dirección de QR pegada) y arma una planilla. Marca como **Revisar** los datos dudosos (CUIT inválido, total en cero, fecha futura).
- **Concilia** la planilla con el registro del sistema, comprobante por comprobante: **Falta cargar**, **Ya cargada**, **Mal cargada** (otro importe u otro emisor) o **Cargada dos veces**. También lista las **Cargadas en el sistema y no recibidas**.
- **Indica la antigüedad** de lo que falta cargar y permite ordenar por los más antiguos.
- **Permite corregir** filas a mano y **exportar la planilla a CSV** para Excel.
- **Concilia los pagos** (módulo **Pagos**, uno de los cinco del menú lateral: Carga, Cruce, Planilla, Pagos y Cómo funciona): cruza un extracto de pagos con las facturas de la planilla y dice cuáles están **Pagadas**, con **Pago parcial** o **Impagas** (con los días desde la emisión), y qué pagos están **Sin factura**, **Duplicados** o **Para revisar**. Ver la sección siguiente.

La regla del negocio: en el sistema real no se carga dos veces el mismo comprobante. Si una factura quedó mal cargada, se da de baja y se vuelve a cargar; por eso la herramienta nunca sugiere cargar encima de lo que ya está. La decisión siempre es de la persona: la herramienta no carga nada en otro sistema.

El botón **Ver un ejemplo completo** carga facturas y un registro ficticios, con casos difíciles a propósito. Incluye una Factura B (punto de venta 2, N.º 31, $ 9.350,25) que el sistema tiene cargada dos veces con el mismo importe. Las filas 12 a 21 del ejemplo muestran el control del comprobante: total que no cierra por centavos, factura C con IVA, CAE vencido, CUIT del receptor inválido, un duplicado y cuatro filas en orden; su desglose viene en columnas extra del registro de ejemplo. El ejemplo no incluye notas de crédito.

Reglas de cruce completas, qué no hace y casos que no resuelve: [docs/reglas.md](docs/reglas.md).

## Pagos: qué facturas se pagaron

El módulo **Pagos** es la segunda mitad del ciclo (factura recibida, cargada, pagada). Usa las facturas de la planilla y un **extracto de pagos** en CSV (`Fecha` e `Importe`, más `CUIT` y/o `Referencia`; opcionales `Concepto`, `Cargó`, `Autorizó` y `Operación`). El botón **Ver un ejemplo de pagos** carga las facturas de ejemplo y un extracto ficticio de diez pagos, uno por cada resultado.

- **Resumen:** una cifra, «Falta pagar», con el saldo en pesos, y la lista de lo que requiere atención.
- **Facturas:** cada una con su estado (pagada, pago parcial con el saldo, impaga con los días) y qué líneas del extracto la pagaron.
- **Pagos:** cada pago con la factura a la que se aplicó y **por qué** (la regla que lo emparejó, escrita en una frase).
- **Excepciones:** pagos sin factura, para revisar (con las facturas que podrían ser), duplicados, con un número de operación repetido (otro CUIT u otro importe), cargados y autorizados por la misma persona, CUIT inválidos, líneas ilegibles y facturas que no entran al cruce.
- **Exportar:** dos CSV (facturas con su estado de pago, y pagos con su resultado), con las celdas de texto protegidas contra fórmulas.

El cruce es determinístico y sin IA: referencia de la factura, CUIT e importe, o suma de facturas; lo dudoso no se decide, queda para revisar. **No aplica reglas fiscales**: no calcula percepciones, retenciones ni alícuotas (un pago menor que la factura es un pago parcial) y perdona hasta 2 centavos de diferencia. Solo concilia facturas en pesos. Reglas completas en [docs/reglas.md](docs/reglas.md).

## Cómo se usa

1. **Cargue facturas** (módulo Carga): arrastre PDF o imágenes con el QR de ARCA (hasta 15 MB cada una) o pegue sus direcciones. Si no tiene una factura a mano, use una de las **facturas de ejemplo en PDF**: están en [`public/ejemplos/`](public/ejemplos/) y se descargan desde el enlace «Descargar una factura de ejemplo (PDF ficticio)» de la página. Son ficticias: empresa, CUIT, importes y CAE inventados, con la leyenda «EJEMPLO — COMPROBANTE FICTICIO, SIN VALIDEZ FISCAL». Su QR tiene el formato real de ARCA (una dirección con un JSON en base64), pero apunta a datos inventados, así que sirven para ver la lectura de un PDF de punta a punta sin usar ningún comprobante real.
2. **Sume lo ya cargado (opcional):** suba el CSV que exporta su sistema. Con las tres facturas de ejemplo y el botón «Probar solo con un registro de ejemplo», una figura como «Ya cargada» y las otras dos como «Falta cargar».
3. **Lea el resultado, revise y exporte** a CSV.

Las tres facturas de ejemplo las genera [`scripts/generar-pdfs.ts`](scripts/generar-pdfs.ts) sin ninguna biblioteca: el PDF y el código QR están escritos a mano en `scripts/pdf-ejemplo/` (el QR se comprueba en los tests contra jsQR). Para regenerarlas: `npm run ejemplos-pdf`. Un test comprueba que los archivos versionados coincidan con lo que produce el script.

## Cómo correrla

Requisitos: Node 24 y npm 11.

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # tests (vitest)
npm run build      # tipos y genera dist/
npm run peso       # topes de peso de dist/: JS inicial, CSS y fuentes (falla si se pasan)
npm run contraste  # contraste de cada par de colores, en claro y oscuro (falla si alguno no llega a su mínimo)
npm run e2e        # arma dist/ y corre las pruebas de punta a punta (Playwright y axe, WCAG 2.2 AA)
```

`npm run e2e` necesita los navegadores de Playwright (`npx playwright install chromium`). Con `E2E_ACABADO=1` corre también las pruebas que miden el acabado visual.

Prueba en el navegador de la lectura de un PDF real (no forma parte de `npm test`; necesita Python con Playwright y la demo corriendo): `python scripts/e2e-pdf-ejemplo.py`.

## Decisiones técnicas

- **Sin framework:** TypeScript y Vite; solo `pdfjs-dist` y `jsqr` en producción, con versión fija. Para las pruebas de punta a punta, `@playwright/test` y `@axe-core/playwright` como dependencias de desarrollo (no viajan al sitio).
- **Sistema de diseño «Pie de rey»:** la regla graduada de conciliación, las láminas con menú lateral y los colores salen de un sistema compartido con `demo-control-flota`. Sus archivos viven en `src/estilos/sistema/` y `src/sistema/` como **copias idénticas, con la huella de cada una** en `src/estilos/sistema/ORIGEN.json` (`npm run traer-sistema` las vuelve a traer; una prueba falla si alguien edita una copia). Sin paquete, submódulo ni enlace. Lo propio de esta demo va en `tokens-facturas.css`.
- **Peso controlado:** `npm run peso` mide `dist/` con gzip y falla si el JS inicial pasa los 60.000 B (hoy unos 55 kB), el CSS los 36.000 B o las fuentes los 205.000 B. pdf.js (~132 kB) y el lector del QR (~47 kB) se bajan solo al leer un archivo, y el conciliador de pagos solo al abrir Pagos.
- **Contraste y accesibilidad medidos:** `npm run contraste` mide 327 pares de colores en claro y oscuro; `npm run e2e` pasa axe (WCAG 2.2 AA) en las cinco láminas, en claro y oscuro, de 320 a 1440 px. **Límite honesto:** el contraste se mide sobre los tokens, no sobre el grano decorativo de algunas piezas, y no se probó con un lector de pantalla real.
- **Lectura del QR en un Web Worker con límite de tiempo:** una imagen pesada no congela la interfaz; si un archivo tarda más de 30 segundos, se corta y la fila queda "Sin QR" con el motivo.
- **`pdf.js` sin `eval`:** los PDF se tratan como entrada hostil (tamaño máximo, sin evaluación de código).
- **Política de contenido sin conexiones externas** (`public/_headers`): los archivos no salen del navegador. No hay servidor, base de datos ni analítica.
- **Detección de codificación del CSV:** UTF-8, UTF-16 con marca (el "Texto Unicode" de Excel) o Windows-1252; separador `;`, `,` o tabulador.
- **CSV exportado protegido contra fórmulas:** las celdas que empiezan con `=`, `+`, `-` o `@` se neutralizan.
- **Cruce determinístico, sin IA:** comparar cuatro campos y un importe al centavo no la necesita, y una regla fija da siempre el mismo resultado y se prueba con tests.
- **Control de coherencia, no reglas fiscales:** cada fila con QR se revisa contra sí misma (CUIT del emisor y del receptor, CAE, fecha de emisión, y que el total cierre cuando se conoce el desglose) y lo dudoso se marca como error o aviso. No calcula percepciones, retenciones ni alícuotas, ni consulta padrones. Dos observaciones son coherencia interna y no una regla de impuestos: «una factura C no discrimina IVA» y «una A se emite a un receptor con CUIT»; salen como aviso o error según lo que contradigan, y la decisión sigue siendo de la persona. «Hoy» es el día de Argentina, porque las fechas de los comprobantes lo son. **Límite honesto:** el QR de ARCA no trae el neto ni el IVA. Por eso el cuadre del total, la letra C con IVA y el vencimiento del CAE solo se controlan si ese desglose viene del registro (columnas opcionales Neto, IVA, Otros y Vencimiento CAE, que un CSV sin ellas simplemente no trae) o se escribe a mano en el detalle de la fila; y lo escrito manda sobre el registro. La demo no lo calcula: lo informa quien carga (ver [docs/reglas.md](docs/reglas.md)).
- **1.361 tests** (68 archivos, en verde con tres zonas horarias) y **124 pruebas de punta a punta** (14 archivos, Playwright con axe, a 360 y 1280 px, en claro y oscuro): QR, CUIT, duplicados, control de coherencia del comprobante, CSV, cada resultado de la conciliación, notas de crédito (cubiertas por tests, no por el ejemplo), el conciliador de pagos (cruce, textos, exportación y módulo), el enrutador por dirección, la regla de conciliación y la de saldo, el cajón de cada factura, importes y textos para lectores de pantalla. La integración continua (GitHub Actions) corre tipos, tests, build, peso, contraste, las pruebas de punta a punta (solo Chromium) y `npm audit`.
- **Límite de la verificación del QR:** la lectura del QR se probó con códigos generados para esta demo (los PDF de ejemplo y los de las pruebas). La prueba con comprobantes reales de ARCA todavía está pendiente.

## Cómo se hizo (uso de IA)

- **Herramienta:** Claude (Anthropic), usado como programador bajo dirección.
- **Para qué:** escribió el código y los tests a partir del diseño que Matías aprobó.
- **Qué decidió y verificó Matías:**
  - El alcance y que la persona decide: la página nunca carga nada en otro sistema.
  - Comparar el importe al centavo exacto, sin tolerancia, al conciliar contra el registro. En el módulo Pagos, en cambio, se perdonan hasta 2 centavos entre un pago y un saldo.
  - La regla del negocio de la conciliación: el sistema real no permite cargar dos veces el mismo comprobante, así que lo mal cargado se da de baja y se vuelve a cargar, y lo que figura dos veces es un error del sistema.
  - Que el cruce sea una regla determinística, sin IA en el navegador. Y que ante un "otro emisor" ambiguo no se acuse a una fila vecina sino que decida la persona.
  - Qué dejar fuera: lectura de texto de PDF sin QR, XLSX y consulta a ARCA.
  - Probó cada tanda y aprobó cada cambio de texto y de diseño.
- **Responsabilidad:** del autor. Matías concibió, diseñó, dirigió y verificó; el código se desarrolló con IA.

## Origen y licencia

Proyecto de Matías Ariel Ormeño, iniciado el 17/11/2026. Escrito desde cero, con datos 100 % ficticios (empresas, CUIT, importes y CAE inventados). El código de la aplicación es propio; las únicas bibliotecas de terceros que usa en producción son `pdfjs-dist` (lectura de PDF) y `jsqr` (lectura del QR). No usa datos ni documentos de terceros.

Licencia: MIT (ver LICENSE).
