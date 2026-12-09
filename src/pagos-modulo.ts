// Lo que solo hace falta al entrar en «Pagos»: el conciliador de pagos (extracto, cruce con las facturas, excepciones) y la regla de saldo.
// `main.ts` lo pide con `import()`, así que se baja aparte la primera vez que se abre esa lámina (o se carga el ejemplo de pagos) y no pesa en la carga inicial (`npm run peso`).
export { iniciarPagos, type ControlPagos } from "./pagos-pantalla.ts";
export { crearVistaDeSaldo, type VistaDeSaldo } from "./vista-saldo.ts";
