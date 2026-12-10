// `public/_headers` (QA B4): Chrome avisa en consola de «interest-cohort» (la API FLoC ya no existe). No tiene que volver a estar.
import { describe, expect, it } from "vitest";
import cabeceras from "../public/_headers?raw";

describe("public/_headers", () => {
  it("la Permissions-Policy no nombra funciones que el navegador ya no conoce", () => {
    expect(cabeceras).not.toContain("interest-cohort");
  });
  it("conserva el resto de la política de permisos", () => {
    const linea = cabeceras.split("\n").find((l) => l.trim().startsWith("Permissions-Policy:")) ?? "";
    for (const p of ["camera=()", "microphone=()", "geolocation=()", "payment=()", "usb=()"]) expect(linea).toContain(p);
  });
});
