import { describe, expect, it } from "vitest";
import type { Franja } from "@/motor/tipos";
import { avanzar, crearCaminantes, crearRed, longitud, posicion, type Calle, type Caminante, type VecinoCaminable } from "./caminantes";

// Datos sintéticos: tres zonas con calles en cuadrícula cerca de Lleida (lon 0.62, lat 41.61).
// Cada zona tiene 0.003º de lado (~250 m) y las zonas están separadas ~830 m.
const PASO = 0.001;
const ORIGEN: Record<string, [number, number]> = { Z01: [0.62, 41.61], Z02: [0.63, 41.61], Z03: [0.64, 41.61] };
const LADO = 3;

function cuadricula(z: string): Calle[] {
  const [lon0, lat0] = ORIGEN[z];
  const calles: Calle[] = [];
  for (let i = 0; i <= LADO; i++) {
    const lat = lat0 + i * PASO;
    const lon = lon0 + i * PASO;
    calles.push({ t: i === 0 ? "primary" : "residential", n: `${z} H${i}`, z, c: [[lon0, lat], [lon0 + LADO * PASO, lat]] });
    calles.push({ t: i === 0 ? "primary" : "living_street", n: `${z} V${i}`, z, c: [[lon, lat0], [lon, lat0 + LADO * PASO]] });
  }
  return calles;
}

const RED = crearRed([...cuadricula("Z01"), ...cuadricula("Z02"), ...cuadricula("Z03")]);

function vecino(id: string, zona: string, franja: Franja = "manana", perfil = "familia"): VecinoCaminable {
  return { id, perfil, zona_casa: zona, rutina: [{ franja, zona, lugar: "calle", actividad: "pasear" }] };
}

/** Caja [minLon, minLat, maxLon, maxLat] de una zona de la cuadrícula. */
function caja(z: string): [number, number, number, number] {
  const [lon0, lat0] = ORIGEN[z];
  return [lon0, lat0, lon0 + LADO * PASO, lat0 + LADO * PASO];
}

function dentro(p: [number, number], b: [number, number, number, number], eps = 1e-9): boolean {
  return p[0] >= b[0] - eps && p[0] <= b[2] + eps && p[1] >= b[1] - eps && p[1] <= b[3] + eps;
}

describe("crearRed", () => {
  it("agrupa por zona y descarta calles sin zona", () => {
    const red = crearRed([...cuadricula("Z01"), { t: "residential", z: null, c: [[0.62, 41.61], [0.621, 41.61]] }]);
    expect([...red.porZona.keys()]).toEqual(["Z01"]);
    expect(red.porZona.get("Z01")?.length).toBe(8);
    // todas incluye también la calle sin zona.
    expect(red.todas.length).toBe(9);
  });
});

describe("crearCaminantes", () => {
  const vecinos = [vecino("v1", "Z01"), vecino("v2", "Z02"), vecino("v3", "Z03")];
  const animos = { v1: 30, v2: 60, v3: 90 };

  it("es determinista con la misma semilla", () => {
    const a = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 7 });
    const b = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 7 });
    expect(b).toEqual(a);
    const otra = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 8 });
    expect(otra).not.toEqual(a);
  });

  it("un caminante por vecino con rutina en zona con calles", () => {
    const conSinCalles = [...vecinos, vecino("v4", "Z09"), vecino("v5", "Z01", "tarde")];
    const cs = crearCaminantes({ vecinos: conSinCalles, animos, franja: "manana", red: RED, semilla: 1 });
    expect(cs.map((c) => c.id)).toEqual(["v1", "v2", "v3"]);
    for (const c of cs) {
      expect(c.ruta.length).toBeGreaterThanOrEqual(2);
      expect(longitud(c.ruta)).toBeGreaterThan(0);
      expect(c.zona).toBe(`Z0${c.id.slice(1)}`);
    }
  });

  it("filtra por zona", () => {
    const solo = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 1, zona: "Z02" });
    expect(solo.map((c) => c.id)).toEqual(["v2"]);
    const todos = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 1, zona: null });
    expect(todos.length).toBe(3);
  });

  it("las rutas se quedan en las calles de su zona", () => {
    const cs = crearCaminantes({ vecinos, animos, franja: "manana", red: RED, semilla: 3 });
    for (const c of cs) for (const p of c.ruta) expect(dentro(p, caja(c.zona))).toBe(true);
  });

  it("en madrugada camina como mucho 1 de cada 4", () => {
    const muchos = Array.from({ length: 40 }, (_, i) => vecino(`m${i}`, `Z0${1 + (i % 3)}`, "madrugada"));
    const cs = crearCaminantes({ vecinos: muchos, animos: {}, franja: "madrugada", red: RED, semilla: 5 });
    expect(cs.length).toBeGreaterThan(0);
    expect(cs.length).toBeLessThanOrEqual(muchos.length * 0.25);
  });

  it("la velocidad sube con el ánimo", () => {
    const par = [vecino("bajo", "Z01", "manana", "p"), vecino("alto", "Z01", "manana", "p")];
    const cs = crearCaminantes({ vecinos: par, animos: { bajo: 5, alto: 95 }, franja: "manana", red: RED, semilla: 2 });
    const bajo = cs.find((c) => c.id === "bajo");
    const alto = cs.find((c) => c.id === "alto");
    expect(bajo && alto).toBeTruthy();
    expect(bajo!.velocidad).toBeGreaterThan(0);
    expect(bajo!.velocidad).toBeLessThan(alto!.velocidad);
  });
});

describe("posicion", () => {
  it("cae dentro de la caja de la ruta en todo el recorrido", () => {
    const cs = crearCaminantes({ vecinos: [vecino("v1", "Z01"), vecino("v2", "Z03")], animos: {}, franja: "manana", red: RED, semilla: 9 });
    for (const c of cs) {
      const L = longitud(c.ruta);
      const lons = c.ruta.map((p) => p[0]);
      const lats = c.ruta.map((p) => p[1]);
      const b: [number, number, number, number] = [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        expect(dentro(posicion({ ...c, avance: f * L }), b)).toBe(true);
      }
    }
  });

  it("en el inicio y el final coincide con los extremos de la ruta", () => {
    const base: Caminante = { id: "x", perfil: "p", animo: 50, zona: "Z01", ruta: [[0.62, 41.61], [0.62, 41.611]], avance: 0, velocidad: 1, sentido: 1 };
    expect(posicion(base)).toEqual([0.62, 41.61]);
    const L = longitud(base.ruta);
    const fin = posicion({ ...base, avance: L });
    expect(fin[1]).toBeCloseTo(41.611, 9);
  });
});

describe("avanzar", () => {
  const ruta: [number, number][] = [[0.62, 41.61], [0.62, 41.611]];
  const L = longitud(ruta);

  it("suma velocidad*dt sin mutar el original", () => {
    const c: Caminante = { id: "x", perfil: "p", animo: 50, zona: "Z01", ruta, avance: 10, velocidad: 4, sentido: 1 };
    const n = avanzar(c, 2);
    expect(n.avance).toBeCloseTo(18, 6);
    expect(c.avance).toBe(10);
    expect(n).not.toBe(c);
  });

  it("al llegar al final rebota: invierte el sentido y guarda el sobrante", () => {
    const c: Caminante = { id: "x", perfil: "p", animo: 50, zona: "Z01", ruta, avance: L - 5, velocidad: 10, sentido: 1 };
    const n = avanzar(c, 1);
    expect(n.sentido).toBe(-1);
    expect(n.avance).toBeCloseTo(5, 6);
    // Va de vuelta: a 5 m del final, a L-5 desde el inicio.
    expect(posicion(n)[1]).toBeCloseTo(41.61 + ((L - 5) / L) * 0.001, 7);
  });

  it("nunca sale de la ruta y rebota a lo largo del tiempo", () => {
    const cs = crearCaminantes({ vecinos: [vecino("v1", "Z02")], animos: { v1: 80 }, franja: "manana", red: RED, semilla: 11 });
    let c = cs[0];
    const Lr = longitud(c.ruta);
    const b = caja("Z02");
    let fuera = false;
    let cambios = 0;
    for (let i = 0; i < 3000; i++) {
      const previo = c.sentido;
      c = avanzar(c, 0.7 + (i % 5));
      if (c.sentido !== previo) cambios++;
      if (c.avance < 0 || c.avance > Lr || !dentro(posicion(c), b)) fuera = true;
    }
    expect(fuera).toBe(false);
    expect(cambios).toBeGreaterThan(0);
  });
});

describe("longitud", () => {
  it("mide en metros: 0,001º de latitud son unos 111 m", () => {
    expect(longitud([[0.62, 41.61], [0.62, 41.611]])).toBeCloseTo(111.2, 0);
  });
});
