import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { aLonLat, aMetros, crearGrafo, type CalleEntrada, type Grafo, type XY } from "./red-calles";
import { ANCHO_CALLE, crearMundo, pasoMundo, posicionAgente, type Agente, type Franja, type Mundo, type VecinoMin } from "./peatones";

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
const PARQUES = [{ n: "Jardí", c: [en(850, 850), en(950, 850), en(950, 950), en(850, 950)] as [number, number][] }]; // Z02

/** Vecino con la zona de rutina `zona` y la de casa `casa` (por defecto, la misma). */
function vecino(
  id: string,
  edad: number,
  perfil: string,
  zona: string,
  relaciones: VecinoMin["relaciones"] = [],
  casa: string = zona,
): VecinoMin {
  return {
    id,
    edad,
    perfil,
    zona_casa: casa,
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
  vecino("R1", 30, "P12", "Z02", [], "Z01"), // repartidor: furgoneta desde Z01 hasta Z02
  vecino("M1", 50, "P3", "Z01"),
  vecino("M2", 45, "P4", "Z02"),
  vecino("C1", 45, "P17", "Z02", [], "Z01"), // conductor: siempre tiene coche
  vecino("C2", 40, "P3", "Z02", [], "Z01"), // adulto con rutina fuera de casa: a veces conduce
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

/** Distancia en metros entre dos agentes (posición de la red local). */
function distanciaEntre(a: Agente, b: Agente): number {
  const p = aMetros(GRAFO.origen, posicionAgente(a, GRAFO).p);
  const q = aMetros(GRAFO.origen, posicionAgente(b, GRAFO).p);
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
}

const personas = (m: Mundo) => m.agentes.filter((a) => a.tipo === "persona");
const coches = (m: Mundo) => m.agentes.filter((a) => a.tipo === "coche");
const porId = (m: Mundo, id: string) => m.agentes.find((a) => a.id === id);

/** Ancho de la vía del tramo actual de un agente. */
const anchoActual = (a: Agente): number => ANCHO_CALLE[a.tipos[a.tramo] ?? "residential"] ?? 9;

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

  it("el máximo de coches se respeta y de noche o de madrugada conduce menos gente", () => {
    expect(coches(mundoSintetico({ coches: 0 }))).toHaveLength(0);
    expect(coches(mundoSintetico({ coches: 2 })).length).toBeLessThanOrEqual(2);
    let tarde = 0;
    let madrugada = 0;
    for (let s = 1; s <= 20; s++) {
      tarde += coches(mundoSintetico({ semilla: s, franja: "tarde", coches: 12 })).length;
      madrugada += coches(mundoSintetico({ semilla: s, franja: "madrugada", coches: 12 })).length;
    }
    expect(tarde).toBeGreaterThan(0);
    expect(madrugada).toBeLessThan(tarde);
  });

  it("todo coche tiene conductor, el conductor existe entre los vecinos y va con cocheId", () => {
    const ids = new Set(VECINOS.map((v) => v.id));
    for (let s = 1; s <= 5; s++) {
      const m = mundoSintetico({ semilla: s, coches: 6 });
      for (const c of coches(m)) {
        expect(c.conductor).toBeDefined();
        expect(ids.has(c.conductor!)).toBe(true);
        expect(porId(m, c.conductor!)?.cocheId).toBe(c.id);
      }
    }
  });

  it("el repartidor conduce una furgoneta y el conductor de P17 siempre tiene coche", () => {
    const m = mundoSintetico({ coches: 6 });
    const furgoneta = coches(m).find((c) => c.conductor === "R1");
    expect(furgoneta?.furgoneta).toBe(true);
    expect(furgoneta?.tipo).toBe("coche");
    expect(porId(m, "C1")?.cocheId).toBeDefined();
  });

  it("la persona en coche está a menos de 3 m de su coche", () => {
    const m = mundoSintetico({ semilla: 7, coches: 6 });
    let comprobadas = 0;
    correr(m, 400, (mundo) => {
      for (const p of personas(mundo)) {
        if (!p.enCoche) continue;
        const c = porId(mundo, p.cocheId!);
        expect(c).toBeDefined();
        expect(distanciaEntre(p, c!)).toBeLessThan(3);
        expect(posicionAgente(p, GRAFO).enCoche).toBe(true);
        comprobadas++;
      }
    });
    expect(comprobadas).toBeGreaterThan(0);
  });

  it("tras llegar, el coche queda aparcado y el conductor sigue a pie", () => {
    const m = mundoSintetico({ semilla: 7, coches: 6 });
    correr(m, 1500);
    const aparcados = coches(m).filter((c) => c.estado === "aparcado");
    expect(aparcados.length).toBeGreaterThan(0);
    for (const c of aparcados) {
      const conductor = porId(m, c.conductor!)!;
      expect(conductor.enCoche).toBe(false);
      expect(conductor.estado).not.toBe("en_coche");
      expect(["andando", "parado", "paseando"]).toContain(conductor.estado);
    }
  });

  it("el repartidor para la furgoneta, baja a repartir a pie y vuelve a subir", () => {
    // Según la semilla, la furgoneta puede empezar aparcada: se prueban varias.
    let paro = false;
    let bajo = false;
    for (let s = 1; s <= 8 && !(paro && bajo); s++) {
      const m = mundoSintetico({ semilla: s, coches: 6 });
      correr(m, 900, (mundo) => {
        const v = coches(mundo).find((c) => c.conductor === "R1");
        if (v?.furgoneta && v.estado === "parado") paro = true;
        if (porId(mundo, "R1")?.libre?.modo === "reparto") bajo = true;
      });
    }
    expect(paro).toBe(true);
    expect(bajo).toBe(true);
  });

  it("en calle con coches, las personas a pie van por la acera: |lateral| entre w/2−2.6 y w/2−0.3 (salvo cruzando)", () => {
    let muestras = 0;
    for (let s = 1; s <= 4; s++) {
      correr(mundoSintetico({ semilla: s, coches: 0 }), 300, (mundo) => {
        for (const a of personas(mundo)) {
          if (a.perfil === "P7" || a.libre || a.enCoche || a.cruzando || a.estado === "en_coche") continue;
          const w = anchoActual(a);
          muestras++;
          expect(Math.abs(a.lateral)).toBeGreaterThanOrEqual(w / 2 - 2.6);
          expect(Math.abs(a.lateral)).toBeLessThanOrEqual(w / 2 - 0.3);
        }
      });
    }
    expect(muestras).toBeGreaterThan(0);
  });

  it("el lateral de una persona no es recto: toma al menos 5 valores distintos (0,1 m) en 120 s", () => {
    let mejor = 0;
    for (let s = 1; s <= 5; s++) {
      const m = mundoSintetico({ semilla: s, coches: 0 });
      const vistos = new Map<string, Set<string>>();
      correr(m, 120, (mundo) => {
        for (const a of personas(mundo)) {
          if (a.estado !== "andando") continue;
          const set = vistos.get(a.id) ?? new Set<string>();
          set.add(a.lateral.toFixed(1));
          vistos.set(a.id, set);
        }
      });
      for (const set of vistos.values()) mejor = Math.max(mejor, set.size);
    }
    expect(mejor).toBeGreaterThanOrEqual(5);
  });

  it("hay micro-paradas de 2-8 s andando (escaparates, saludos)", () => {
    let paradas = 0;
    for (let s = 1; s <= 3; s++) {
      const m = mundoSintetico({ semilla: s, coches: 0 });
      const antes = new Map<string, boolean>();
      correr(m, 600, (mundo) => {
        for (const a of personas(mundo)) {
          const breve = a.estado === "parado" && a.paradaBreve;
          if (breve && !antes.get(a.id)) paradas++;
          antes.set(a.id, breve);
        }
      });
    }
    expect(paradas).toBeGreaterThan(0);
  });

  it("en una plaza o parque pasa por 'paseando' y se queda dentro del radio del paseo", () => {
    let paseando = 0;
    for (let s = 1; s <= 3; s++) {
      correr(mundoSintetico({ semilla: s, coches: 0 }), 600, (mundo) => {
        for (const a of personas(mundo)) {
          if (a.estado !== "paseando" || !a.libre) continue;
          paseando++;
          expect(a.libre.modo).toBe("paseo");
          expect(a.libre.radio).toBeGreaterThanOrEqual(8);
          expect(a.libre.radio).toBeLessThanOrEqual(40);
          const d = Math.hypot(a.libre.pos[0] - a.libre.centro[0], a.libre.pos[1] - a.libre.centro[1]);
          expect(d).toBeLessThanOrEqual(a.libre.radio + 1e-6);
        }
      });
    }
    expect(paseando).toBeGreaterThan(0);
  });

  it("velocidades: personas a pie ≤ 2,3 m/s salvo P7; coches andando entre 5 y 14 m/s", () => {
    const m = mundoSintetico({ coches: 6 });
    let maxPersona = 0;
    let maxBici = 0;
    let minCoche = Infinity;
    let maxCoche = 0;
    correr(m, 600, (mundo) => {
      for (const a of mundo.agentes) {
        if (a.tipo === "coche") {
          if (a.estado !== "andando") continue;
          minCoche = Math.min(minCoche, a.velocidad);
          maxCoche = Math.max(maxCoche, a.velocidad);
        } else if (a.perfil === "P7") {
          maxBici = Math.max(maxBici, a.velocidad);
        } else if (a.estado === "andando") {
          maxPersona = Math.max(maxPersona, a.velocidad);
        }
      }
    });
    expect(maxPersona).toBeLessThanOrEqual(2.3 + 1e-9);
    expect(maxBici).toBeGreaterThan(2.3); // la excepción existe: la bici va más rápido
    expect(minCoche).toBeGreaterThanOrEqual(5 - 1e-9);
    expect(maxCoche).toBeLessThanOrEqual(14 + 1e-9);
  });

  it("los anchos de calle son los de la especificación", () => {
    expect(ANCHO_CALLE).toMatchObject({ trunk: 24, primary: 20, secondary: 16, tertiary: 12, unclassified: 9, residential: 9, living_street: 7, pedestrian: 10 });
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
      maxDist = Math.max(maxDist, distanciaEntre(lider!, seguidor!));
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

  it("rendimiento con la red real (calles.json), 40 vecinos reales y 12 coches: 600 pasos de 1 s en < 1500 ms", () => {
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
      coches: 12,
    });
    const inicio = performance.now();
    for (let i = 0; i < 600; i++) pasoMundo(m, grafo, 1);
    const ms = performance.now() - inicio;
    console.info(`pasoMundo: 600 llamadas con ${m.agentes.length} agentes: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(1500);
  });
});
