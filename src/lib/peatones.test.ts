import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { aLonLat, aMetros, crearGrafo, type CalleEntrada, type Grafo, type XY } from "./red-calles";
import { crearMundo, pasoMundo, posicionAgente, type Franja, type Mundo, type VecinoMin } from "./peatones";

// Grafo sintético cerca de Lleida. Todo se escribe en metros y se convierte a [lon, lat].
const ORIGEN: [number, number] = [0.62, 41.61];
const en = (x: number, y: number): [number, number] => aLonLat(ORIGEN, [x, y]);
const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];

/**
 * Cuadrícula de 9 × 9 líneas separadas 150 m (1200 m de lado). Las horizontales son "primary" y las
 * verticales alternan "secondary" y "residential". Z01 a la izquierda (x ≤ 600 m) y Z02 a la derecha.
 */
function redSintetica(): CalleEntrada[] {
  const S = 150;
  const N = 9;
  const calles: CalleEntrada[] = [];
  for (let j = 0; j < N; j++) {
    const y = j * S;
    const izq: [number, number][] = [];
    const der: [number, number][] = [];
    for (let k = 0; k < N; k++) {
      if (k <= 4) izq.push(en(k * S, y));
      if (k >= 4) der.push(en(k * S, y));
    }
    calles.push({ t: "primary", z: "Z01", c: izq });
    calles.push({ t: "primary", z: "Z02", c: der });
  }
  for (let i = 0; i < N; i++) {
    const x = i * S;
    const c: [number, number][] = [];
    for (let k = 0; k < N; k++) c.push(en(x, k * S));
    calles.push({ t: i % 4 === 0 ? "secondary" : "residential", z: x <= 600 ? "Z01" : "Z02", c });
  }
  return calles;
}

const GRAFO: Grafo = crearGrafo(redSintetica());
const PLAZAS = [
  { n: "Plaça Vella", c: en(300, 300) }, // Z01
  { n: "Plaça Nova", c: en(1050, 450) }, // Z02
];
const PARQUES = [{ n: "Jardí", c: [en(850, 850), en(950, 850), en(950, 950), en(850, 950)] }]; // Z02

function vecino(id: string, edad: number, perfil: string, zona: string, relaciones: VecinoMin["relaciones"] = []): VecinoMin {
  return {
    id,
    edad,
    perfil,
    zona_casa: zona,
    relaciones,
    rutina: FRANJAS.map((franja) => ({ franja, zona, lugar: "calle", actividad: "pasea" })),
  };
}

const VECINOS: VecinoMin[] = [
  vecino("A1", 80, "P5", "Z01"),
  vecino("J1", 20, "P1", "Z01", [{ con: "J2", tipo: "amistad", intensidad: 3 }]),
  vecino("J2", 22, "P1", "Z01", [{ con: "J1", tipo: "amistad", intensidad: 3 }]),
  vecino("B1", 35, "P7", "Z02"),
  vecino("K1", 8, "P10", "Z02"),
  vecino("R1", 30, "P12", "Z02"),
  vecino("M1", 50, "P3", "Z01"),
  vecino("M2", 45, "P4", "Z02"),
];

function mundoSintetico(opciones: { semilla?: number; franja?: Franja; coches?: number; vecinos?: VecinoMin[] } = {}): Mundo {
  return crearMundo({
    grafo: GRAFO,
    vecinos: opciones.vecinos ?? VECINOS,
    animos: {},
    franja: opciones.franja ?? "tarde",
    semilla: opciones.semilla ?? 7,
    plazas: PLAZAS,
    parques: PARQUES,
    coches: opciones.coches ?? 4,
  });
}

/** Avanza `segundos` de 1 s y llama a `observa` tras cada paso. */
function correr(m: Mundo, segundos: number, observa?: (m: Mundo) => void): Mundo {
  for (let t = 0; t < segundos; t++) {
    pasoMundo(m, GRAFO, 1);
    observa?.(m);
  }
  return m;
}

const personas = (m: Mundo) => m.agentes.filter((a) => a.tipo === "persona");
const coches = (m: Mundo) => m.agentes.filter((a) => a.tipo === "coche");

describe("peatones y coches", () => {
  it("es determinista con la misma semilla y cambia con otra", () => {
    const a = correr(mundoSintetico({ semilla: 11 }), 200);
    const b = correr(mundoSintetico({ semilla: 11 }), 200);
    const c = correr(mundoSintetico({ semilla: 12 }), 200);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(c)).not.toBe(JSON.stringify(a));
  });

  it("saca a la gente según la franja: todos de día, como mucho 1 de cada 5 de madrugada y 2 de cada 3 de noche", () => {
    expect(personas(mundoSintetico({ franja: "tarde" }))).toHaveLength(VECINOS.length);
    expect(personas(mundoSintetico({ franja: "manana" }))).toHaveLength(VECINOS.length);

    const noche = personas(mundoSintetico({ franja: "noche" })).length;
    expect(noche).toBe(Math.floor((VECINOS.length * 2) / 3));

    const madrugada = personas(mundoSintetico({ franja: "madrugada" })).length;
    expect(madrugada).toBeLessThanOrEqual(VECINOS.length * 0.2);
  });

  it("reparte los coches según la franja: la mitad de noche y un cuarto de madrugada", () => {
    expect(coches(mundoSintetico({ franja: "tarde", coches: 4 }))).toHaveLength(4);
    expect(coches(mundoSintetico({ franja: "noche", coches: 4 }))).toHaveLength(2);
    expect(coches(mundoSintetico({ franja: "madrugada", coches: 4 }))).toHaveLength(1);
  });

  it("limita la velocidad de las personas a 2.3 m/s salvo P7, y la de los coches a 8-14 m/s", () => {
    const m = mundoSintetico({ coches: 6 });
    let maxPersona = 0;
    let maxBici = 0;
    let maxCoche = 0;
    let sumaCoche = 0;
    let muestrasCoche = 0;
    correr(m, 600, (mundo) => {
      for (const a of mundo.agentes) {
        if (a.tipo === "coche") {
          maxCoche = Math.max(maxCoche, a.velocidad);
          sumaCoche += a.velocidad;
          muestrasCoche++;
        } else if (a.perfil === "P7") {
          maxBici = Math.max(maxBici, a.velocidad);
        } else {
          maxPersona = Math.max(maxPersona, a.velocidad);
        }
      }
    });
    expect(maxPersona).toBeLessThanOrEqual(2.3 + 1e-9);
    expect(maxBici).toBeGreaterThan(2.3); // la excepción existe: la bici va más rápido
    expect(maxCoche).toBeLessThanOrEqual(14 + 1e-9);
    for (const c of coches(m)) {
      expect(c.velocidadBase).toBeGreaterThanOrEqual(8);
      expect(c.velocidadBase).toBeLessThanOrEqual(14);
    }
    // Los coches frenan en los giros, así que la velocidad instantánea puede bajar de 8 m/s: la media no.
    expect(sumaCoche / muestrasCoche).toBeGreaterThan(8);
  });

  it("una persona mayor de 80 años tiene velocidadBase menor que un joven", () => {
    const m = crearMundo({
      grafo: GRAFO,
      vecinos: [vecino("OLD", 80, "P1", "Z01"), vecino("YOUNG", 20, "P1", "Z01")],
      animos: { OLD: 50, YOUNG: 50 },
      franja: "tarde",
      semilla: 3,
      plazas: PLAZAS,
      parques: PARQUES,
      coches: 0,
    });
    const mayor = m.agentes.find((a) => a.id === "OLD");
    const joven = m.agentes.find((a) => a.id === "YOUNG");
    expect(mayor).toBeDefined();
    expect(joven).toBeDefined();
    expect(mayor!.velocidadBase).toBeLessThan(joven!.velocidadBase);
  });

  it("tras 600 s simulados, alguien se ha parado y ha cambiado de destino", () => {
    const m = mundoSintetico({ coches: 0, semilla: 5 });
    const rutaPrevia = new Map<string, XY[]>();
    const paradas = new Set<string>();
    const cambios = new Map<string, number>();
    correr(m, 600, (mundo) => {
      for (const a of mundo.agentes) {
        if (a.estado === "parado") paradas.add(a.id);
        const previa = rutaPrevia.get(a.id);
        if (previa !== undefined && previa !== a.ruta) cambios.set(a.id, (cambios.get(a.id) ?? 0) + 1);
        rutaPrevia.set(a.id, a.ruta);
      }
    });
    expect([...paradas].some((id) => (cambios.get(id) ?? 0) >= 1)).toBe(true);
  });

  it("los seguidores de un grupo se quedan a menos de 6 m de su líder", () => {
    const m = mundoSintetico({ coches: 0, semilla: 21 });
    const lider = m.agentes.find((a) => a.id === "J1");
    const seguidor = m.agentes.find((a) => a.id === "J2");
    expect(lider).toBeDefined();
    expect(seguidor).toBeDefined();
    expect(seguidor!.lider).toBe("J1");

    let maxDist = 0;
    correr(m, 300, () => {
      const p1 = aMetros(GRAFO.origen, posicionAgente(lider!, GRAFO).p);
      const p2 = aMetros(GRAFO.origen, posicionAgente(seguidor!, GRAFO).p);
      maxDist = Math.max(maxDist, Math.hypot(p1[0] - p2[0], p1[1] - p2[1]));
    });
    expect(maxDist).toBeLessThan(6);
  });

  it("posicionAgente devuelve puntos dentro de la caja del grafo, con 10 m de margen", () => {
    const xs = GRAFO.nodos.map((n) => n.xy[0]);
    const ys = GRAFO.nodos.map((n) => n.xy[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const m = mundoSintetico({ coches: 6 });
    let fuera = 0;
    let muestras = 0;
    correr(m, 600, (mundo) => {
      for (const a of mundo.agentes) {
        const [x, y] = aMetros(GRAFO.origen, posicionAgente(a, GRAFO).p);
        muestras++;
        if (x < minX - 10 || x > maxX + 10 || y < minY - 10 || y > maxY + 10) fuera++;
      }
    });
    expect(muestras).toBeGreaterThan(0);
    expect(fuera).toBe(0);
  });

  it("rendimiento con la red real (calles.json), 40 vecinos reales y 30 coches: 600 pasos de 1 s en < 1500 ms", () => {
    const datos = fileURLToPath(new URL("../../docs/datos/", import.meta.url));
    const mapa = JSON.parse(readFileSync(`${datos}mapa/calles.json`, "utf8")) as {
      calles: CalleEntrada[];
      plazas: { n: string; c: [number, number] }[];
      parques: { n?: string; c: [number, number][] }[];
    };
    const vecinos = JSON.parse(readFileSync(`${datos}vecinos.json`, "utf8")) as {
      vecinos: (VecinoMin & { animo: number })[];
    };
    const grafo = crearGrafo(mapa.calles);
    const animos = Object.fromEntries(vecinos.vecinos.map((v) => [v.id, v.animo]));
    const m = crearMundo({
      grafo,
      vecinos: vecinos.vecinos,
      animos,
      franja: "tarde",
      semilla: 2026,
      plazas: mapa.plazas,
      parques: mapa.parques,
      coches: 30,
    });
    const inicio = performance.now();
    for (let i = 0; i < 600; i++) pasoMundo(m, grafo, 1);
    const ms = performance.now() - inicio;
    console.info(`pasoMundo: 600 llamadas con ${m.agentes.length} agentes: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(1500);
  });
});
