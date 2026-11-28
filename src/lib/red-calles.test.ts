import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  aLonLat,
  aMetros,
  componentePrincipal,
  crearGrafo,
  nodoMasCercano,
  rutaAPolilinea,
  rutaMasCorta,
  type CalleEntrada,
  type Grafo,
  type XY,
} from "./red-calles";

// Datos sintéticos cerca de Lleida (lon 0.62, lat 41.61). Todo se escribe en metros y se convierte a [lon, lat].
const ORIGEN: [number, number] = [0.62, 41.61];
const en = (x: number, y: number): [number, number] => aLonLat(ORIGEN, [x, y]);

/** Cuadrícula de 5 calles horizontales y 5 verticales, cada una con 5 vértices separados 100 m. */
function cuadricula(tipo: (eje: "h" | "v", i: number) => string): CalleEntrada[] {
  const calles: CalleEntrada[] = [];
  for (let i = 0; i < 5; i++) {
    const h: [number, number][] = [];
    const v: [number, number][] = [];
    for (let k = 0; k < 5; k++) {
      h.push(en(k * 100, i * 100));
      v.push(en(i * 100, k * 100));
    }
    calles.push({ t: tipo("h", i), z: "Z01", c: h });
    calles.push({ t: tipo("v", i), z: "Z01", c: v });
  }
  return calles;
}

/** Id del nodo situado en (x, y) metros del ORIGEN, con 0,5 m de tolerancia. */
function idEn(g: Grafo, x: number, y: number): number {
  const objetivo = aMetros(g.origen, en(x, y));
  const nodo = g.nodos.find((n) => Math.hypot(n.xy[0] - objetivo[0], n.xy[1] - objetivo[1]) < 0.5);
  if (!nodo) throw new Error(`no hay nodo en (${x}, ${y})`);
  return nodo.id;
}

function longitudPolilinea(pts: XY[]): number {
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  return total;
}

/** Comprueba que cada par consecutivo del camino son vecinos directos en el grafo. */
function esCaminoValido(g: Grafo, ids: number[]): boolean {
  for (let i = 0; i + 1 < ids.length; i++) {
    if (!g.nodos[ids[i]].vecinos.some((ar) => ar.a === ids[i + 1])) return false;
  }
  return true;
}

/** Generador determinista (mulberry32): mismo número de semilla, misma secuencia. */
function generadorSemilla(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Referencia por fuerza bruta para comprobar el índice de nodoMasCercano. */
function masCercanoFuerzaBruta(g: Grafo, p: [number, number]): { id: number; dist: number } {
  const q = aMetros(g.origen, p);
  let mejor = -1;
  let mejorDist = Infinity;
  for (const nodo of g.nodos) {
    const d = Math.hypot(nodo.xy[0] - q[0], nodo.xy[1] - q[1]);
    if (d < mejorDist) {
      mejor = nodo.id;
      mejorDist = d;
    }
  }
  return { id: mejor, dist: mejorDist };
}

describe("aMetros y aLonLat", () => {
  it("ida y vuelta con menos de 0,5 m de error", () => {
    const puntos: [number, number][] = [en(0, 0), en(1234, -567), en(-3000, 2500), [0.6, 41.6], [0.65, 41.66]];
    for (const p of puntos) {
      const xy = aMetros(ORIGEN, p);
      const vuelta = aLonLat(ORIGEN, xy);
      // Error en metros: distancia entre el punto original y el que vuelve.
      const errorM = Math.hypot(aMetros(ORIGEN, vuelta)[0] - xy[0], aMetros(ORIGEN, vuelta)[1] - xy[1]);
      expect(errorM).toBeLessThan(0.5);
      expect(vuelta[0]).toBeCloseTo(p[0], 9);
      expect(vuelta[1]).toBeCloseTo(p[1], 9);
    }
  });

  it("en el origen da (0, 0) y el norte es y positivo", () => {
    expect(aMetros(ORIGEN, ORIGEN)).toEqual([0, 0]);
    expect(aMetros(ORIGEN, [ORIGEN[0], ORIGEN[1] + 0.001])[1]).toBeCloseTo(110.54, 2);
    expect(aMetros(ORIGEN, [ORIGEN[0] + 0.001, ORIGEN[1]])[0]).toBeCloseTo(83.2, 0);
  });
});

describe("crearGrafo", () => {
  it("funde vértices a menos de fusionMetros (defecto 6 m)", () => {
    const calles: CalleEntrada[] = [
      { t: "residential", z: "Z01", c: [en(0, 0), en(100, 0)] },
      { t: "residential", z: "Z01", c: [en(100, 2), en(200, 0)] }, // su primer vértice está a 2 m
    ];
    const fundido = crearGrafo(calles);
    expect(fundido.nodos).toHaveLength(3);
    expect(fundido.nodos.map((n) => n.vecinos.length).sort()).toEqual([1, 1, 2]);

    const sinFundir = crearGrafo(calles, { fusionMetros: 0 });
    expect(sinFundir.nodos).toHaveLength(4);

    const separados: CalleEntrada[] = [
      { t: "residential", z: "Z01", c: [en(0, 0), en(100, 0)] },
      { t: "residential", z: "Z01", c: [en(100, 10), en(200, 0)] }, // a 10 m: no se funde
    ];
    expect(crearGrafo(separados).nodos).toHaveLength(4);
  });

  it("aristas bidireccionales con longitud en metros y tipo de la calle", () => {
    const g = crearGrafo([{ t: "secondary", z: null, c: [en(0, 0), en(300, 400)] }]);
    expect(g.nodos).toHaveLength(2);
    for (const nodo of g.nodos) {
      expect(nodo.vecinos).toHaveLength(1);
      expect(nodo.vecinos[0].tipo).toBe("secondary");
      expect(nodo.vecinos[0].m).toBeCloseTo(500, 0); // 3-4-5 escalado
    }
  });

  it("zona del nodo y porZona; quita nodos aislados", () => {
    const g = crearGrafo([
      { t: "residential", z: "Z03", c: [en(0, 0), en(100, 0)] },
      { t: "primary", z: null, c: [en(0, 500), en(100, 500)] },
      { t: "residential", z: "Z07", c: [en(5000, 5000)] }, // un solo vértice: aislado
    ]);
    expect(g.nodos).toHaveLength(4);
    expect(g.nodos.every((n, i) => n.id === i)).toBe(true);
    expect(g.porZona.get("Z03")).toHaveLength(2);
    expect(g.porZona.has("Z07")).toBe(false);
    expect(g.nodos.filter((n) => n.zona === null)).toHaveLength(2);
  });
});

describe("rutaMasCorta", () => {
  it("encuentra el camino más corto en una cuadrícula (Manhattan: 800 m, 9 nodos)", () => {
    const g = crearGrafo(cuadricula(() => "residential"));
    expect(g.nodos).toHaveLength(25);
    const desde = idEn(g, 0, 0);
    const hasta = idEn(g, 400, 400);
    const ruta = rutaMasCorta(g, desde, hasta);
    expect(ruta).not.toBeNull();
    if (ruta === null) return;
    expect(ruta[0]).toBe(desde);
    expect(ruta[ruta.length - 1]).toBe(hasta);
    expect(ruta).toHaveLength(9);
    expect(esCaminoValido(g, ruta)).toBe(true);
    expect(Math.abs(longitudPolilinea(rutaAPolilinea(g, ruta)) - 800)).toBeLessThan(1);
  });

  it("origen igual a destino devuelve [origen]", () => {
    const g = crearGrafo(cuadricula(() => "residential"));
    expect(rutaMasCorta(g, 3, 3)).toEqual([3]);
  });

  it("respeta permitir: evita el tipo filtrado aunque sea más corto", () => {
    // Recta A-B de 200 m por una primary, o rodeo de 400 m por residential.
    const g = crearGrafo([
      { t: "primary", z: null, c: [en(0, 0), en(200, 0)] },
      { t: "residential", z: null, c: [en(0, 0), en(0, 100), en(200, 100), en(200, 0)] },
    ]);
    const a = idEn(g, 0, 0);
    const b = idEn(g, 200, 0);

    const directa = rutaMasCorta(g, a, b);
    expect(directa).toEqual([a, b]);

    const rodeo = rutaMasCorta(g, a, b, { permitir: (t) => t !== "primary" });
    expect(rodeo).not.toBeNull();
    if (rodeo === null) return;
    expect(rodeo).toHaveLength(4);
    expect(rodeo[0]).toBe(a);
    expect(rodeo[rodeo.length - 1]).toBe(b);
    expect(esCaminoValido(g, rodeo)).toBe(true);
    expect(Math.abs(longitudPolilinea(rutaAPolilinea(g, rodeo)) - 400)).toBeLessThan(0.5);

    // Solo trunk: no hay ninguna arista de ese tipo, así que no hay camino.
    expect(rutaMasCorta(g, a, b, { permitir: (t) => t === "trunk" })).toBeNull();
  });

  it("devuelve null si el destino está desconectado", () => {
    const g = crearGrafo([
      { t: "residential", z: null, c: [en(0, 0), en(100, 0)] },
      { t: "residential", z: null, c: [en(1000, 1000), en(1100, 1000)] },
    ]);
    expect(rutaMasCorta(g, idEn(g, 0, 0), idEn(g, 1100, 1000))).toBeNull();
  });

  it("maxNodos corta la búsqueda y devuelve null", () => {
    const g = crearGrafo(cuadricula(() => "residential"));
    const desde = idEn(g, 0, 0);
    const hasta = idEn(g, 400, 400);
    expect(rutaMasCorta(g, desde, hasta, { maxNodos: 2 })).toBeNull();
    expect(rutaMasCorta(g, desde, hasta, { maxNodos: 10000 })).not.toBeNull();
  });
});

describe("nodoMasCercano", () => {
  const g = crearGrafo(cuadricula(() => "residential"));

  it("devuelve el nodo más cercano y respeta el filtro", () => {
    // Desde (130, 40): el más cercano es (100, 0) a 50 m; luego (100, 100) a 67 m.
    const p = en(130, 40);
    expect(nodoMasCercano(g, p)).toBe(idEn(g, 100, 0));
    expect(nodoMasCercano(g, p, (n) => n.id !== idEn(g, 100, 0))).toBe(idEn(g, 100, 100));
    expect(nodoMasCercano(g, p, () => false)).toBe(-1);
  });

  it("coincide con la búsqueda lineal en puntos aleatorios (semilla fija)", () => {
    const rng = generadorSemilla(7);
    for (let i = 0; i < 200; i++) {
      const p = en(-300 + rng() * 800, -300 + rng() * 800);
      const esperado = masCercanoFuerzaBruta(g, p);
      const obtenido = nodoMasCercano(g, p);
      const d = Math.hypot(g.nodos[obtenido].xy[0] - aMetros(g.origen, p)[0], g.nodos[obtenido].xy[1] - aMetros(g.origen, p)[1]);
      expect(Math.abs(d - esperado.dist)).toBeLessThan(1e-6);
    }
  });
});

describe("componentePrincipal", () => {
  it("devuelve el componente más grande", () => {
    const g = crearGrafo([
      ...cuadricula(() => "residential"),
      { t: "residential", z: null, c: [en(5000, 5000), en(5100, 5000)] },
    ]);
    const principal = componentePrincipal(g);
    expect(principal.size).toBe(25);
    expect(principal.has(idEn(g, 0, 0))).toBe(true);
    expect(principal.has(idEn(g, 5000, 5000))).toBe(false);
  });
});

// ---------- Datos reales: docs/datos/mapa/calles.json ----------

interface CalleJson {
  t: string;
  n?: string;
  z: string | null;
  c: [number, number][];
}

function cargarCallesReales(): CalleEntrada[] {
  const ruta = fileURLToPath(new URL("../../docs/datos/mapa/calles.json", import.meta.url));
  const datos = JSON.parse(readFileSync(ruta, "utf8")) as { calles: CalleJson[] };
  return datos.calles;
}

describe("datos reales de Lleida", () => {
  const calles = cargarCallesReales();
  const grafo = crearGrafo(calles);
  const principal = componentePrincipal(grafo);

  it("construye el grafo en menos de 1 s", () => {
    const t0 = performance.now();
    const construido = crearGrafo(calles);
    const ms = performance.now() - t0;
    expect(construido.nodos.length).toBe(grafo.nodos.length);
    expect(ms).toBeLessThan(1000);
  });

  it("el componente principal tiene más del 70 % de los nodos", () => {
    expect(principal.size / grafo.nodos.length).toBeGreaterThan(0.7);
  });

  it("las zonas son Z01..Z15", () => {
    for (const zona of grafo.porZona.keys()) expect(zona).toMatch(/^Z(0[1-9]|1[0-5])$/);
  });

  it("hay ruta entre nodos al azar del componente principal (semilla fija)", () => {
    const lista = [...principal];
    const rng = generadorSemilla(2026);
    for (let i = 0; i < 5; i++) {
      const desde = lista[Math.floor(rng() * lista.length)];
      const hasta = lista[Math.floor(rng() * lista.length)];
      const ruta = rutaMasCorta(grafo, desde, hasta);
      expect(ruta).not.toBeNull();
      if (ruta === null) continue;
      expect(ruta[0]).toBe(desde);
      expect(ruta[ruta.length - 1]).toBe(hasta);
      expect(esCaminoValido(grafo, ruta)).toBe(true);
    }
  });
});
