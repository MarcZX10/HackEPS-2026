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

describe("aversión a la pérdida", () => {
  it("un efecto negativo sobre un perfil pesa el doble que uno positivo", async () => {
    const { aplicarEfectos, AVERSION_PERDIDA } = await import("./simulacion");
    const { factorMemoriaNegativa, factorMemoriaPositiva } = await import("./vecinos");
    const v = DATOS.vecinos.find((x) => x.perfil === "P5")!;
    const sube = crearPartida(DATOS, 1), baja = crearPartida(DATOS, 1);
    aplicarEfectos(sube, DATOS, { P5: 1 }, v.zona_casa);
    aplicarEfectos(baja, DATOS, { P5: -1 }, v.zona_casa);
    expect(AVERSION_PERDIDA).toBe(2);
    // Fórmula exacta: +1 de perfil = +5 puntos × confianza institucional; −1 = −5 × 2 (aversión) × paciencia.
    expect(sube.vecinos[v.id].memoria).toBeCloseTo(5 * factorMemoriaPositiva(v.rasgos));
    expect(-baja.vecinos[v.id].memoria).toBeCloseTo(10 * factorMemoriaNegativa(v.rasgos));
  });

  it("las personas del mapa heredan la memoria de su perfil", () => {
    const s = crearPartida(DATOS, 1);
    const h = generarHabitante(DATOS, "H1", 5, "P5", "Z01");
    const antes = estadoHabitante(h, s, DATOS).animo;
    for (const v of DATOS.vecinos.filter((x) => x.perfil === "P5")) s.vecinos[v.id].memoria = -20;
    expect(estadoHabitante(h, s, DATOS).animo).toBeLessThanOrEqual(antes - 15);
  });
});

describe("población residente", () => {
  it("tiene 1.200 residentes con id único, siempre los mismos, repartidos por los consells", async () => {
    const { poblacion, RESIDENTES, MEZCLA_RESIDENTES } = await import("./poblacion");
    const a = poblacion(DATOS);
    expect(a).toHaveLength(RESIDENTES);
    expect(new Set(a.map((v) => v.id)).size).toBe(RESIDENTES);
    expect(poblacion(DATOS)).toBe(a); // se genera una sola vez
    const zonas = new Set(a.map((v) => v.zona_casa));
    expect(zonas.size).toBeGreaterThanOrEqual(12);
    // L'Horta (Z13) no tiene calles en los datos: su peso (4 %) es una estimación de diseño.
    const horta = a.filter((v) => v.zona_casa === "Z13").length / RESIDENTES;
    expect(horta).toBeGreaterThanOrEqual(0.02);
    expect(horta).toBeLessThanOrEqual(0.06);
    for (const v of a) expect(MEZCLA_RESIDENTES[v.perfil]).toBeGreaterThan(0);
    const porZona = (z: string) => a.filter((v) => v.zona_casa === z).length;
    expect(porZona("Z06")).toBeGreaterThan(porZona("Z14")); // más calle de vivienda, más gente
  });
});

describe("fin de partida", () => {
  it("tras la última semana no se abre otra situación", async () => {
    const { avanzarTurno, decidir, buscarSituacion, opcionesDisponibles, elegirSituacion, TURNOS_POR_PARTIDA } = await import("./simulacion");
    let s = elegirSituacion(crearPartida(DATOS, 3), DATOS);
    for (let t = 0; t < TURNOS_POR_PARTIDA; t++) {
      if (s.situacion) s = decidir(s, DATOS, opcionesDisponibles(s, buscarSituacion(DATOS, s.situacion.id)!)[0].id);
      s = avanzarTurno(s, DATOS);
    }
    expect(s.turno).toBe(TURNOS_POR_PARTIDA);
    expect(s.situacion).toBeFalsy();
  });
});
