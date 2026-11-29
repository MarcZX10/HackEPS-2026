import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { crearGrafo, type CalleEntrada } from "./red-calles";
import { CANTIDAD, MEZCLA_PERFILES, crearGente, desplazamientoAcera, pasoGente, posicionTranseunte } from "./transeuntes";

const calles = JSON.parse(readFileSync(fileURLToPath(new URL("../../docs/datos/mapa/calles.json", import.meta.url)), "utf-8")).calles as CalleEntrada[];
const g = crearGrafo(calles);

describe("transeúntes", () => {
  it("crea la cantidad de cada franja y es determinista con la semilla", () => {
    for (const f of ["manana", "tarde", "noche", "madrugada"] as const) expect(crearGente(g, f, 3).lista).toHaveLength(CANTIDAD[f]);
    const a = crearGente(g, "tarde", 7).lista.map((p) => [p.a, p.b, p.t]);
    const b = crearGente(g, "tarde", 7).lista.map((p) => [p.a, p.b, p.t]);
    expect(a).toEqual(b);
  });

  it("nunca va por autovías y siempre está en un tramo real", () => {
    let gente = crearGente(g, "tarde", 1);
    for (let i = 0; i < 300; i++) gente = pasoGente(g, gente, 1);
    for (const p of gente.lista) {
      expect(p.tipo).not.toBe("trunk");
      expect(g.nodos[p.a].vecinos.some((ar) => ar.a === p.b)).toBe(true);
      expect(p.t).toBeGreaterThanOrEqual(0);
      expect(p.t).toBeLessThanOrEqual(1);
    }
  });

  it("anda a paso de persona y por la acera, no por el centro", () => {
    let gente = crearGente(g, "manana", 2);
    const antes = gente.lista.map((p) => posicionTranseunte(g, p));
    gente = pasoGente(g, gente, 10);
    gente.lista.forEach((p, i) => {
      const d = Math.hypot(posicionTranseunte(g, p)[0] - antes[i][0], posicionTranseunte(g, p)[1] - antes[i][1]);
      expect(d).toBeLessThan(10 * 1.6 * 1.1 + 25); // como mucho su paso (y el salto de acera en una esquina)
      expect(Math.abs(desplazamientoAcera(p))).toBeGreaterThan(1);
    });
  });

  it("cada persona tiene un perfil de la mezcla de su franja (de madrugada no hay niños)", () => {
    for (const f of ["manana", "madrugada"] as const) {
      for (const p of crearGente(g, f, 4).lista) expect(MEZCLA_PERFILES[f][p.perfil]).toBeGreaterThan(0);
    }
    expect(crearGente(g, "madrugada", 4).lista.some((p) => p.perfil === "P10")).toBe(false);
  });

  it("se reparte por los barrios con más calle", () => {
    const porZona = new Map<string, number>();
    for (const p of crearGente(g, "tarde", 5).lista) {
      const z = g.nodos[p.a].zona ?? "-";
      porZona.set(z, (porZona.get(z) ?? 0) + 1);
    }
    expect(porZona.size).toBeGreaterThan(10);
  });
});
