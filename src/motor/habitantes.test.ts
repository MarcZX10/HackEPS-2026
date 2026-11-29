import { describe, expect, it } from "vitest";
import { DATOS, crearPartida, estadoHabitante, generarHabitante } from "./index";

describe("habitantes (gente anónima con ficha propia)", () => {
  const estado = crearPartida(DATOS, 2026);

  it("es determinista: la misma semilla da la misma persona", () => {
    expect(generarHabitante(DATOS, "H1", 42, "P1", "Z01")).toEqual(generarHabitante(DATOS, "H1", 42, "P1", "Z01"));
    expect(generarHabitante(DATOS, "H1", 42, "P1", "Z01").nombre).not.toBe(generarHabitante(DATOS, "H2", 43, "P1", "Z01").nombre);
  });

  it("tiene ficha completa: edad de su perfil, rasgos de todos, rutina de cuatro franjas y preocupación", () => {
    for (let i = 0; i < 50; i++) {
      const h = generarHabitante(DATOS, `H${i}`, i * 13 + 1, "P2", "Z06", ["Z05"]);
      expect(h.edad).toBeGreaterThanOrEqual(16);
      expect(h.edad).toBeLessThanOrEqual(25);
      expect(Object.keys(h.rasgos)).toHaveLength(DATOS.rasgos.length);
      for (const r of Object.values(h.rasgos)) { expect(r).toBeGreaterThanOrEqual(5); expect(r).toBeLessThanOrEqual(95); }
      expect(h.rutina.map((r) => r.franja)).toEqual(["manana", "tarde", "noche", "madrugada"]);
      expect(h.preocupacion.length).toBeGreaterThan(3);
      expect(h.historia).toContain(h.nombre.split(" ")[0]);
    }
  });

  it("sus estadísticas salen del motor y cambian si cambia su barrio", () => {
    const h = generarHabitante(DATOS, "H9", 99, "P1", "Z01");
    const antes = estadoHabitante(h, estado, DATOS);
    expect(antes.animo).toBeGreaterThanOrEqual(0);
    expect(antes.animo).toBeLessThanOrEqual(100);
    expect(Object.keys(antes.necesidades)).toHaveLength(DATOS.necesidades.length);
    const peor = structuredClone(estado);
    for (const k of Object.keys(peor.zonas.Z01)) peor.zonas.Z01[k] = k === "ruido" ? 95 : 5;
    expect(estadoHabitante(h, peor, DATOS).animo).toBeLessThan(antes.animo);
  });
});
