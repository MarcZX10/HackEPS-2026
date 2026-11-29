// Transeúntes: la gente anónima que llena las calles del mapa vivo, además de los 40 vecinos modelados.
// Son muy ligeros: sin rutina, sin rutas A* y sin ficha propia. crearGente sortea el perfil de cada uno según
// la franja (MEZCLA_PERFILES); después MapaVivo asigna a cada uno un residente de la población
// (asignarResidentes, con src/motor/poblacion.ts), y de ese residente salen su identidad, su perfil definitivo
// y su ánimo. Caminan de esquina en esquina por la red de calles, eligiendo al azar la siguiente, por la acera
// y con alguna parada.
//
// Reparto (sin inventar datos): no hay cifras públicas de población por consell de barri, así que la
// gente aparece donde hay más calle de vivienda según OpenStreetMap (metros de calle residencial y
// peatonal de cada consell; las avenidas pesan menos, ver PESO_APARICION), que refleja la densidad
// urbanizada. En cada esquina se prefieren las calles peatonales y residenciales. Cuánta gente hay en cada franja del día es una estimación de diseño (CANTIDAD).

import { type Grafo, type XY } from "./red-calles";
import { ANCHO_CALLE, type Franja } from "./peatones";

export interface Transeunte {
  /** Perfil (P1…P17): el sorteado por la franja al crear la gente y, luego, el del residente asignado (MapaVivo). */
  perfil: string;
  /** Nodo de salida y de llegada del tramo que recorre. */
  a: number;
  b: number;
  /** Avance en el tramo, de 0 a 1. */
  t: number;
  /** Longitud del tramo en metros. */
  largo: number;
  /** Tipo de calle del tramo (para el ancho de la acera). */
  tipo: string;
  /** Velocidad al andar, en m/s. */
  v: number;
  /** Acera: -1 izquierda, 1 derecha (según el sentido de la marcha), y cuánto se acerca al borde (0-1). */
  lado: number;
  borde: number;
  /** Segundos que le quedan parado (charlando, mirando un escaparate…). */
  espera: number;
  /** Fases de su paso irregular (acelera y frena un poco, como los vecinos modelados). */
  f1: number;
  f2: number;
  /** Diferencia de ánimo respecto a la media de su perfil y barrio (-12 a 12): no todos están igual. */
  sesgo: number;
}

export interface Gente {
  lista: Transeunte[];
  /** Estado del generador de números (determinista con la semilla). */
  rng: number;
  /** Segundos simulados desde que se creó. */
  reloj: number;
}

/** Cuánta gente anónima hay en la calle en cada franja (estimación de diseño, no un dato medido). */
export const CANTIDAD: Record<Franja, number> = { manana: 1000, tarde: 1200, noche: 450, madrugada: 90 };

/**
 * Peso de cada metro de calle al decidir dónde aparece la gente. Las calles residenciales y peatonales
 * son donde se vive y se pasea; las avenidas y carreteras, largas y de paso, cuentan menos. Fuera de los
 * consells (calles sin zona, en el término rural) no aparece nadie.
 */
const PESO_APARICION: Record<string, number> = {
  residential: 1, living_street: 1, pedestrian: 1.4, unclassified: 0.5, tertiary: 0.6, secondary: 0.35, primary: 0.3,
};

/** Preferencia al elegir calle en una esquina. Las autovías (trunk) no se usan a pie. */
const PREFERENCIA: Record<string, number> = {
  pedestrian: 3, living_street: 2.2, residential: 1.6, unclassified: 1.1, tertiary: 1, secondary: 0.8, primary: 0.7,
};
const A_PIE = (tipo: string) => tipo !== "trunk";

/**
 * Qué tipo de persona es cada transeúnte, según la franja. Es una mezcla de diseño (no un dato medido)
 * para que la calle se parezca a la de cada hora: de día, vecindario, gente mayor, familias e infancia;
 * de noche, jóvenes, estudiantes y quien vuelve de trabajar; de madrugada, casi solo estos últimos.
 */
export const MEZCLA_PERFILES: Record<Franja, Record<string, number>> = {
  manana: { P1: 26, P5: 16, P6: 12, P10: 8, P2: 6, P13: 7, P11: 7, P3: 5, P9: 4, P14: 4, P12: 3, P8: 1, P16: 1 },
  tarde: { P1: 26, P5: 12, P6: 13, P10: 10, P2: 11, P13: 8, P11: 7, P3: 4, P9: 4, P14: 3, P12: 1, P8: 1 },
  noche: { P1: 30, P2: 20, P13: 14, P4: 14, P11: 8, P3: 4, P5: 4, P9: 3, P14: 3 },
  madrugada: { P4: 40, P2: 20, P13: 12, P1: 10, P12: 8, P11: 6, P8: 4 },
};
const PROB_PARADA = 0.06;

/** Generador mulberry32: devuelve [valor 0-1, estado nuevo]. */
function azar(g: Gente): number {
  let t = (g.rng = (g.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Tramos a pie del grafo (cada calle una vez) con su peso acumulado (metros × PESO_APARICION), para sortear. */
interface Tramos { a: Int32Array; b: Int32Array; m: Float64Array; tipo: string[]; acumulado: Float64Array; total: number }
const tramosPorGrafo = new WeakMap<Grafo, Tramos>();
function tramosDe(g: Grafo): Tramos {
  const previo = tramosPorGrafo.get(g);
  if (previo) return previo;
  const a: number[] = [], b: number[] = [], m: number[] = [], tipo: string[] = [], peso: number[] = [];
  for (const nodo of g.nodos) {
    for (const ar of nodo.vecinos) {
      if (ar.a <= nodo.id || !A_PIE(ar.tipo) || ar.m <= 0) continue;
      a.push(nodo.id); b.push(ar.a); m.push(ar.m); tipo.push(ar.tipo);
      peso.push(nodo.zona !== null || g.nodos[ar.a].zona !== null ? ar.m * (PESO_APARICION[ar.tipo] ?? 0.5) : 0);
    }
  }
  const acumulado = new Float64Array(m.length);
  let total = 0;
  for (let i = 0; i < m.length; i++) acumulado[i] = total += peso[i];
  const tramos = { a: Int32Array.from(a), b: Int32Array.from(b), m: Float64Array.from(m), tipo, acumulado, total };
  tramosPorGrafo.set(g, tramos);
  return tramos;
}

/** Índice del tramo que contiene el metro `x` (búsqueda binaria en el acumulado). */
function tramoEn(tr: Tramos, x: number): number {
  let lo = 0, hi = tr.acumulado.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tr.acumulado[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Crea la gente de una franja, repartida por metros de calle transitable. */
export function crearGente(g: Grafo, franja: Franja, semilla = 1): Gente {
  const gente: Gente = { lista: [], rng: semilla | 0, reloj: 0 };
  const tr = tramosDe(g);
  if (tr.total === 0) return gente;
  const n = CANTIDAD[franja];
  const mezcla = Object.entries(MEZCLA_PERFILES[franja]);
  const totalMezcla = mezcla.reduce((s, [, w]) => s + w, 0);
  const perfil = () => {
    let x = azar(gente) * totalMezcla;
    for (const [id, w] of mezcla) if ((x -= w) <= 0) return id;
    return mezcla[0][0];
  };
  for (let i = 0; i < n; i++) {
    const k = tramoEn(tr, azar(gente) * tr.total);
    const alReves = azar(gente) < 0.5;
    gente.lista.push({
      perfil: perfil(),
      a: alReves ? tr.b[k] : tr.a[k],
      b: alReves ? tr.a[k] : tr.b[k],
      t: azar(gente),
      largo: tr.m[k],
      tipo: tr.tipo[k],
      // Paso normal de 0,9 a 1,6 m/s; de madrugada, algo más rápido.
      v: (0.9 + azar(gente) * 0.7) * (franja === "madrugada" ? 1.1 : 1),
      lado: azar(gente) < 0.5 ? -1 : 1,
      borde: 0.7 + azar(gente) * 0.25,
      espera: azar(gente) < 0.15 ? azar(gente) * 20 : 0,
      f1: azar(gente) * Math.PI * 2,
      f2: azar(gente) * Math.PI * 2,
      sesgo: (azar(gente) - 0.5) * 24,
    });
  }
  return gente;
}

/** Elige la siguiente calle al llegar a una esquina (sin dar media vuelta salvo en un callejón sin salida). */
function siguiente(g: Grafo, gente: Gente, p: Transeunte): void {
  const nodo = g.nodos[p.b];
  let total = 0;
  for (const ar of nodo.vecinos) if (A_PIE(ar.tipo) && ar.a !== p.a) total += PREFERENCIA[ar.tipo] ?? 1;
  let elegida = null as (typeof nodo.vecinos)[number] | null;
  if (total > 0) {
    let x = azar(gente) * total;
    for (const ar of nodo.vecinos) {
      if (!A_PIE(ar.tipo) || ar.a === p.a) continue;
      x -= PREFERENCIA[ar.tipo] ?? 1;
      if (x <= 0) { elegida = ar; break; }
    }
  }
  const vuelta = nodo.vecinos.find((ar) => ar.a === p.a);
  const ar = elegida ?? vuelta;
  if (!ar) { p.t = 1; p.espera = 5; return; }
  p.a = p.b;
  p.b = ar.a;
  p.largo = Math.max(ar.m, 0.5);
  p.tipo = ar.tipo;
  if (azar(gente) < PROB_PARADA) p.espera = 3 + azar(gente) * 25;
}

/** Avanza la gente `dt` segundos simulados. Muta y devuelve la misma Gente (se llama en cada fotograma). */
export function pasoGente(g: Grafo, gente: Gente, dt: number): Gente {
  if (dt <= 0) return gente;
  gente.reloj += dt;
  const r = gente.reloj;
  for (const p of gente.lista) {
    if (p.espera > 0) { p.espera -= dt; continue; }
    // Mismo paso irregular que los vecinos modelados (peatones.ts, objetivoVelocidad).
    const variacion = 1 + 0.07 * Math.sin(r / 7 + p.f1) + 0.03 * Math.sin(r / 2.3 + p.f2);
    p.t += (p.v * variacion * dt) / p.largo;
    let vueltas = 0;
    while (p.t >= 1 && vueltas++ < 4) {
      const sobra = (p.t - 1) * p.largo;
      siguiente(g, gente, p);
      p.t = p.espera > 0 ? 0 : sobra / p.largo;
    }
    if (p.t > 1) p.t = 1;
  }
  return gente;
}

/** Medio ancho de acera útil (m) en una calle: la gente va cerca del borde, no por el centro. */
export function desplazamientoAcera(p: Transeunte): number {
  const ancho = ANCHO_CALLE[p.tipo] ?? 9;
  return p.lado * (ancho / 2 - 1) * p.borde;
}

/** Posición en metros (para pruebas y diagnósticos; el mapa la calcula en sus propias coordenadas). */
export function posicionTranseunte(g: Grafo, p: Transeunte): XY {
  const A = g.nodos[p.a].xy, B = g.nodos[p.b].xy;
  const dx = B[0] - A[0], dy = B[1] - A[1];
  const l = Math.hypot(dx, dy) || 1;
  const off = desplazamientoAcera(p);
  return [A[0] + dx * p.t - (dy / l) * off, A[1] + dy * p.t + (dx / l) * off];
}
