import { describe, expect, it } from "vitest";
import { AJUSTES_INICIALES, SCRIPT_AJUSTES, efectivos, normalizar } from "./ajustes";

describe("ajustes", () => {
  it("normaliza lo guardado y descarta valores desconocidos", () => {
    expect(normalizar(null)).toEqual(AJUSTES_INICIALES);
    expect(normalizar("basura")).toEqual(AJUSTES_INICIALES);
    expect(normalizar({ idioma: "en", tema: "oscuro", movimiento: "reducido", texto: "grande" })).toEqual({ idioma: "en", tema: "oscuro", movimiento: "reducido", texto: "grande" });
    expect(normalizar({ tema: "oscuro" }).idioma).toBe("ca"); // por defecto, catalán
    expect(normalizar({ idioma: "fr", tema: "azul", movimiento: 3, texto: "enorme" })).toEqual(AJUSTES_INICIALES);
  });

  it("«sistema» sigue al dispositivo; claro, oscuro, reducido y completo mandan sobre él", () => {
    const sis = AJUSTES_INICIALES;
    expect(efectivos(sis, true, true)).toEqual({ oscuro: true, reducido: true });
    expect(efectivos(sis, false, false)).toEqual({ oscuro: false, reducido: false });
    expect(efectivos({ ...sis, tema: "claro" }, true, false).oscuro).toBe(false);
    expect(efectivos({ ...sis, tema: "oscuro" }, false, false).oscuro).toBe(true);
    expect(efectivos({ ...sis, movimiento: "completo" }, false, true).reducido).toBe(false);
    expect(efectivos({ ...sis, movimiento: "reducido" }, false, false).reducido).toBe(true);
  });

  it("el script del <head> es JavaScript válido y usa la misma clave", () => {
    expect(() => new Function(SCRIPT_AJUSTES)).not.toThrow();
    expect(SCRIPT_AJUSTES).toContain("lleida-viva-ajustes");
  });
});
