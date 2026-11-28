// Caminantes: vecinos que andan por las calles reales de Lleida.
// Lógica pura: sin React, sin DOM y sin Math.random. Las calles llegan como parámetro
// (docs/datos/mapa/calles.json) y el azar sale de una semilla, así que la misma semilla da los mismos paseos.

import { siguiente } from "@/motor/rng";
import type { Franja } from "@/motor/tipos";

/** [lon, lat] */
export type Punto = [number, number];

/** Formato de docs/datos/mapa/calles.json: t = tipo de vía, z = consell de barri (Z01..Z15) o null. */
export type Calle = { t: string; n?: string; z: string | null; c: Punto[] };

export interface Red {
  /** Calles agrupadas por zona. Solo entran las que tienen zona. */
  porZona: Map<string, Calle[]>;
  /** Todas las calles con longitud > 0. */
  todas: Calle[];
}

export interface Caminante {
  /** Id del vecino. */
  id: string;
  perfil: string;
  animo: number;
  /** Zona de la rutina en esta franja. */
  zona: string;
  /** Polilínea por la que anda. */
  ruta: Punto[];
  /**
   * Metros recorridos en el tramo actual, en [0, longitud(ruta)].
   * `sentido` indica si el tramo va de inicio a fin (1) o al revés (-1).
   */
  avance: number;
  /** m/s «de juego»: el componente escala el tiempo. */
  velocidad: number;
  sentido: 1 | -1;
}

/** Lo mínimo que necesita un vecino para caminar. Un Vecino de motor/tipos ya lo cumple. */
export interface VecinoCaminable {
  id: string;
  perfil: string;
  zona_casa: string;
  rutina: { franja: Franja; zona: string; lugar?: string; actividad?: string }[];
}

export interface ParamsCaminantes {
  vecinos: VecinoCaminable[];
  animos: Record<string, number>;
  franja: Franja;
  red: Red;
  semilla: number;
  /** Si se pasa, solo camina quien tiene esa zona en su rutina de la franja. */
  zona?: string | null;
}

const RADIO_TIERRA = 6371008.8; // m
const DISTANCIA_UNION = 40; // m: distancia máxima para enlazar dos calles
const CALLES_MIN = 2;
const CALLES_MAX = 4;
const FACTOR_JUEGO = 5; // multiplica la velocidad real para que se vea movimiento
// Peso al elegir la calle de inicio: las calles de convivencia se prefieren.
const PESO_CALLE: Record<string, number> = { pedestrian: 4, living_street: 4, residential: 3 };

/** Distancia en metros entre dos puntos [lon, lat] (haversine). */
function metros(a: Punto, b: Punto): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIO_TIERRA * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Longitud de una polilínea en metros. */
export function longitud(ruta: Punto[]): number {
  let total = 0;
  for (let i = 0; i < ruta.length - 1; i++) total += metros(ruta[i], ruta[i + 1]);
  return total;
}

export function crearRed(calles: Calle[]): Red {
  const todas = calles.filter((k) => k.c.length >= 2 && longitud(k.c) > 0);
  const porZona = new Map<string, Calle[]>();
  for (const k of todas) {
    if (k.z === null) continue;
    const lista = porZona.get(k.z);
    if (lista) lista.push(k);
    else porZona.set(k.z, [k]);
  }
  return { porZona, todas };
}

/** Elige una calle de la zona con pesos. `tirar` devuelve un número en [0, 1). */
function elegirCalle(calles: Calle[], tirar: () => number): number {
  const pesos = calles.map((k) => PESO_CALLE[k.t] ?? 1);
  const total = pesos.reduce((a, b) => a + b, 0);
  let objetivo = tirar() * total;
  for (let i = 0; i < pesos.length; i++) {
    objetivo -= pesos[i];
    if (objetivo < 0) return i;
  }
  return pesos.length - 1;
}

/**
 * Ruta de 2 a 4 calles de la zona. Cada calle nueva se engancha al final de la ruta
 * si su extremo más cercano está a 40 m o menos; si no hay ninguna, la ruta acaba ahí.
 */
function construirRuta(calles: Calle[], tirar: () => number): Punto[] {
  const inicio = calles[elegirCalle(calles, tirar)];
  const usadas = new Set<Calle>([inicio]);
  const ruta: Punto[] = inicio.c.map((p) => [p[0], p[1]] as Punto);
  const objetivo = CALLES_MIN + Math.floor(tirar() * (CALLES_MAX - CALLES_MIN + 1));

  for (let n = 1; n < objetivo; n++) {
    const fin = ruta[ruta.length - 1];
    let mejor: { calle: Calle; dist: number; alFinal: boolean } | null = null;
    for (const k of calles) {
      if (usadas.has(k)) continue;
      const dIni = metros(fin, k.c[0]);
      const dFin = metros(fin, k.c[k.c.length - 1]);
      const dist = Math.min(dIni, dFin);
      if (dist <= DISTANCIA_UNION && (mejor === null || dist < mejor.dist)) {
        mejor = { calle: k, dist, alFinal: dFin < dIni };
      }
    }
    if (mejor === null) break;
    usadas.add(mejor.calle);
    // El primer punto de `pts` es siempre el extremo más cercano al final de la ruta.
    const pts = mejor.alFinal ? [...mejor.calle.c].reverse() : mejor.calle.c;
    const nuevos = metros(fin, pts[0]) > 0 ? pts : pts.slice(1);
    for (const p of nuevos) ruta.push([p[0], p[1]] as Punto);
  }
  return ruta;
}

/**
 * Crea un caminante por vecino con rutina en la franja, en una zona con calles.
 * Con zona, solo los de esa zona. En madrugada camina como mucho 1 de cada 4 vecinos.
 * Los de menor ánimo andan más despacio.
 */
export function crearCaminantes(params: ParamsCaminantes): Caminante[] {
  const { vecinos, animos, franja, red, semilla } = params;
  const zona = params.zona ?? null;

  let estado = semilla;
  const tirar = (): number => {
    const [valor, nuevo] = siguiente(estado);
    estado = nuevo;
    return valor;
  };

  // Vecinos con rutina en la franja (y en la zona pedida, si la hay).
  const candidatos: { v: VecinoCaminable; zona: string }[] = [];
  for (const v of vecinos) {
    const r = v.rutina.find((x) => x.franja === franja);
    if (!r) continue;
    if (zona !== null && r.zona !== zona) continue;
    candidatos.push({ v, zona: r.zona });
  }

  // Madrugada: sortea quién anda, con como mucho 1 de cada 4 del total.
  const caminan = new Set<string>();
  if (franja === "madrugada") {
    const cupo = Math.floor(candidatos.length / 4);
    const conCalles = candidatos.filter((c) => (red.porZona.get(c.zona)?.length ?? 0) > 0);
    const orden = conCalles.map((c) => ({ id: c.v.id, r: tirar() })).sort((a, b) => a.r - b.r);
    for (const o of orden.slice(0, cupo)) caminan.add(o.id);
  }

  const caminantes: Caminante[] = [];
  for (const c of candidatos) {
    const calles = red.porZona.get(c.zona);
    if (!calles || calles.length === 0) continue;
    if (franja === "madrugada" && !caminan.has(c.v.id)) continue;

    const ruta = construirRuta(calles, tirar);
    const largo = longitud(ruta);
    if (largo === 0) continue;

    const animo = Math.min(100, Math.max(0, animos[c.v.id] ?? 50));
    caminantes.push({
      id: c.v.id,
      perfil: c.v.perfil,
      animo,
      zona: c.zona,
      ruta,
      avance: tirar() * largo,
      velocidad: (0.6 + (animo / 100) * 0.9) * FACTOR_JUEGO,
      sentido: tirar() < 0.5 ? 1 : -1,
    });
  }
  return caminantes;
}

/** Punto en el que está el caminante ahora mismo (interpolado sobre la ruta). */
export function posicion(c: Caminante): Punto {
  const { ruta } = c;
  if (ruta.length === 0) return [0, 0];
  const total = longitud(ruta);
  if (total === 0) return ruta[0];

  const a = Math.min(Math.max(c.avance, 0), total);
  const d = c.sentido === 1 ? a : total - a; // distancia desde el inicio de la ruta
  let acum = 0;
  for (let i = 0; i < ruta.length - 1; i++) {
    const A = ruta[i];
    const B = ruta[i + 1];
    const s = metros(A, B);
    if (s > 0 && acum + s >= d) {
      const t = (d - acum) / s;
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    }
    acum += s;
  }
  return ruta[ruta.length - 1];
}

/**
 * Avanza el caminante dtSegundos. Devuelve uno nuevo (no muta el original).
 * Al llegar a un extremo invierte el sentido, así que la ida y vuelta no se corta nunca.
 */
export function avanzar(c: Caminante, dtSegundos: number): Caminante {
  const largo = longitud(c.ruta);
  if (largo === 0) return { ...c, avance: 0 };
  const total = c.avance + c.velocidad * Math.max(0, dtSegundos);
  const vueltas = Math.floor(total / largo);
  const avance = Math.min(Math.max(total - vueltas * largo, 0), largo);
  const sentido = vueltas % 2 === 0 ? c.sentido : c.sentido === 1 ? -1 : 1;
  return { ...c, avance, sentido };
}
