// Simulación de peatones y coches sobre la red de calles de Lleida (src/lib/red-calles.ts).
// Lógica pura: sin React, sin DOM y sin Math.random. Todo el azar sale de Mundo.rng (src/motor/rng.ts),
// así que la misma semilla da siempre la misma simulación.
// Por rendimiento, pasoMundo muta el mundo que recibe y lo devuelve. Las plazas y parques se guardan
// aparte (ver lugaresPorMundo), así que pasoMundo debe recibir el Mundo que devolvió crearMundo.
//
// Las calles tienen anchura (ANCHO_CALLE). Una persona que anda por una calle con coches va por la acera
// (lateral entre w/2−2.5 y w/2−0.4 m del eje) y de vez en cuando cruza la calzada. Los coches siempre llevan
// conductor: la persona va dentro (enCoche) hasta que aparcan, y entonces sale a pie.

import {
  aLonLat,
  aMetros,
  componentePrincipal,
  rutaAPolilinea,
  rutaMasCorta,
  type Arista,
  type Grafo,
  type XY,
} from "./red-calles";
import { elegirPonderado, siguiente } from "../motor/rng";

export type Franja = "manana" | "tarde" | "noche" | "madrugada";

/** Anchura de la calzada con aceras, en metros, por tipo de vía de OpenStreetMap. */
export const ANCHO_CALLE: Record<string, number> = {
  trunk: 24,
  primary: 20,
  secondary: 16,
  tertiary: 12,
  unclassified: 9,
  residential: 9,
  living_street: 7,
  pedestrian: 10,
};
const ANCHO_DEFECTO = 9;

export type EstadoAgente = "andando" | "parado" | "paseando" | "aparcado" | "en_coche";

/** Movimiento libre fuera del grafo: paseo por una plaza o parque, o reparto a pie desde la furgoneta. */
export interface Libre {
  modo: "paseo" | "reparto";
  /** Centro del paseo (el nodo de llegada) o el punto donde está parada la furgoneta. */
  centro: XY;
  /** Posición actual en metros. */
  pos: XY;
  objetivo: XY;
  /** Velocidad a la que camina hacia el objetivo (m/s). */
  vel: number;
  /** Radio del paseo o distancia de reparto (m). */
  radio: number;
  /** true cuando vuelve: al llegar sale del paseo o sube a la furgoneta. */
  regresa: boolean;
  /** Nodo del grafo al que vuelve al terminar el paseo. */
  nodo: number;
}

export interface Agente {
  id: string;
  tipo: "persona" | "coche";
  perfil?: string;
  zona: string | null;
  estado: EstadoAgente;
  /** Polilínea en metros (mismo sistema que Grafo.nodos[i].xy). No se muta: cada ruta nueva es un array nuevo. */
  ruta: XY[];
  /** Tipo de vía de cada tramo: tipos[t] es la vía de ruta[t] a ruta[t + 1]. */
  tipos: string[];
  /** Índice del tramo actual: va de ruta[tramo] a ruta[tramo + 1]. */
  tramo: number;
  /** Metros recorridos dentro del tramo actual. */
  enTramo: number;
  /** Id del último nodo de la ruta. */
  nodoFinal: number;
  velocidadBase: number;
  velocidad: number;
  /** Segundos de parada o espera que quedan. */
  espera: number;
  /** Desplazamiento lateral en metros. Positivo = izquierda del sentido de marcha, negativo = derecha. */
  lateral: number;
  /** Lateral hacia el que tiende la persona; cambia cada 4-15 s. */
  lateralObjetivo: number;
  /** Segundos que faltan para elegir otro lateralObjetivo. */
  relojLateral: number;
  /** Cruzando la calzada hacia la otra acera. */
  cruzando: boolean;
  /** Metros andados acumulados (para animar las piernas). */
  pasos: number;
  /** Parada breve en la calle (un escaparate, un saludo): al acabar se sigue la misma ruta. */
  paradaBreve: boolean;
  /** Segundos que la persona se queda en la plaza o parque antes de volver a la calle. */
  permanencia: number;
  /** Paseo libre o reparto a pie: mientras existe, la posición es libre.pos. */
  libre?: Libre;
  /** Personas: el agente sigue a este líder (grupo familiar o de amistad). */
  lider?: string;
  /** Nombre de la plaza o parque de destino, o "calle". */
  destino?: string;
  /** Personas: id del coche que conduce (o condujo). */
  cocheId?: string;
  /** Personas: true mientras van dentro del coche; su posición es la del coche. */
  enCoche: boolean;
  /** Coches: id de la persona que conduce. Todo coche tiene conductor. */
  conductor?: string;
  /** Coches: furgoneta de reparto (P12). */
  furgoneta?: boolean;
  /** Furgonetas: paradas de reparto que quedan antes de aparcar. */
  paradasRestantes?: number;
}

export interface Mundo {
  agentes: Agente[];
  /** Segundos simulados. */
  reloj: number;
  /** Estado del RNG (mulberry32). */
  rng: number;
}

/** Lo que la simulación necesita de cada vecino (un Vecino de src/motor/tipos.ts lo cumple). */
export interface VecinoMin {
  id: string;
  edad: number;
  perfil: string;
  zona_casa: string;
  rutina: { franja: Franja; zona: string; lugar: string; actividad: string }[];
  relaciones: { con: string; tipo: string; intensidad: number }[];
}

// ---------- Constantes ----------

const ACELERACION = 0.3; // fracción del camino hacia la velocidad objetivo que se recorre por segundo
const FRENADA = 0.6; // en un giro de más de 45° se baja la velocidad objetivo un 40 %
const UMBRAL_GIRO = Math.PI / 4;
const DIST_FRENADA = 5; // m antes del vértice
const DISTANCIA_MAX_PASEO = 1500; // m
const INTENTOS_DESTINO = 5;
const INTENTOS_COCHE = 6;
const MAX_EXPANSIONES_PERSONA = 6000;
const MAX_EXPANSIONES_COCHE = 30000;
const MAX_RUTA_COCHE = 4000; // m
const VEL_COCHE: [number, number] = [8.3, 13.9]; // m/s en vías rápidas (trunk, primary, secondary)
const VEL_COCHE_LENTO: [number, number] = [5.5, 8.3]; // m/s en el resto
const VEL_MIN_COCHE = 5; // m/s: un coche en marcha no baja de aquí, ni siquiera frenando en un giro
const FRENADA_COCHE = 0.6;
const VEL_MAX_PERSONA = 2.3; // m/s, salvo P7 (bici o patinete)
const VEL_CORRER = 2.2; // m/s, niños (P10) cuando corren
const VEL_PASEO: [number, number] = [0.4, 0.8]; // m/s dentro de una plaza o parque
const VEL_REPARTO = 1.2; // m/s, repartidor a pie
const VEL_CRUCE = 1; // m/s, velocidad lateral al cruzar la calzada
const ESPERA_SIN_RUTA = 10; // s, si no encuentra destino espera y vuelve a probar
const ESPERA_CALLE: [number, number] = [5, 30]; // s parado en un destino de calle
const ESPERA_PAUSA_PASEO: [number, number] = [5, 40]; // s parado dentro de una plaza o parque
const ESPERA_MICRO: [number, number] = [2, 8]; // s de una micro-parada en la calle
const PROB_MICRO_PARADA = 0.015; // por segundo andando
const PROB_CRUCE_POR_M = 0.0012; // 0.12 por cada 100 m andados en calle con coches
const CAMBIO_OBJETIVO_LATERAL: [number, number] = [4, 15]; // s
const THETA_LATERAL = 0.2; // 1/s: fuerza que lleva el lateral hacia su objetivo
const SIGMA_LATERAL = 0.12; // m/√s: ruido del lateral
const SEPARACION_PERSONAS = 1.6; // m: por debajo, dos personas andando se apartan
const EMPUJE_SEPARACION = 0.5; // m/s de apartado lateral
const SEPARACION_GRUPO = 1.2; // m, separación lateral extra del seguidor
const DETRAS_GRUPO = 1; // m, el seguidor va un metro por detrás del líder
const LADO_CELDA = 80; // m: tamaño de celda del índice espacial de nodos
const RADIO_LUGAR = 80; // m: un nodo de zona cerca de una plaza o parque la sitúa en esa zona
const RADIO_PASEO: Record<"plaza" | "parque", [number, number]> = { plaza: [8, 25], parque: [15, 40] };
const PERMANENCIA: Record<"plaza" | "parque", [number, number]> = { plaza: [60, 300], parque: [120, 600] };
const PARADAS_REPARTO: [number, number] = [3, 5];
const ESPERA_PARADA_REPARTO: [number, number] = [30, 90]; // s
const DISTANCIA_REPARTO: [number, number] = [10, 20]; // m que camina el repartidor
const PROB_CONDUCIR = 0.3; // adultos con rutina fuera de su zona de casa
const PROB_APARCADO_AL_INICIO = 0.4;
/** Fracción de conductores que salen según la franja: de noche la mitad, de madrugada casi nadie. */
const FACTOR_CONDUCTORES: Record<Franja, number> = { manana: 1, tarde: 1, noche: 0.5, madrugada: 0.1 };
const ESTRECHA = new Set(["familia", "amistad"]);
const PEATONAL = new Set(["pedestrian", "living_street"]);
const VIA_RAPIDA = new Set(["trunk", "primary", "secondary"]);

// ---------- Índices por grafo y por mundo (cacheados; no cambian la forma de Grafo ni de Mundo) ----------

type Categoria = "plaza" | "parque" | "calle";

interface Destino {
  nombre: string;
  nodo: number;
}

interface BaseGrafo {
  /** Ids del componente principal. */
  principal: Set<number>;
  /** Nodos del componente principal con zona, por zona. */
  nodosPorZona: Map<string, number[]>;
  /** Nodos del componente principal por celda de LADO_CELDA metros. */
  celdas: Map<string, number[]>;
  /** Nodos del componente principal por donde puede circular un coche (alguna vía que no sea peatonal). */
  carretera: number[];
  /** Nodos de carretera, por zona. */
  carreteraPorZona: Map<string, number[]>;
}

interface LugaresMundo {
  plazas: Map<string, Destino[]>;
  parques: Map<string, Destino[]>;
  nombresPlaza: Set<string>;
  nombresParque: Set<string>;
}

/** Lo que necesitan los pasos de simulación: el mundo, el grafo, sus índices y los agentes por id. */
interface Ctx {
  m: Mundo;
  g: Grafo;
  base: BaseGrafo;
  lug: LugaresMundo;
  porId: Map<string, Agente>;
}

const basesPorGrafo = new WeakMap<Grafo, BaseGrafo>();
const lugaresPorMundo = new WeakMap<Mundo, LugaresMundo>();
const LUGARES_VACIOS: LugaresMundo = {
  plazas: new Map(),
  parques: new Map(),
  nombresPlaza: new Set(),
  nombresParque: new Set(),
};

// ---------- Celdas, lugares de plazas y parques, y utilidades ----------

function claveCelda(x: number, y: number): string {
  return `${Math.floor(x / LADO_CELDA)},${Math.floor(y / LADO_CELDA)}`;
}

function distancia(a: XY, b: XY): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}
function añadirA<K, V>(mapa: Map<K, V[]>, clave: K, valor: V): void {
  const lista = mapa.get(clave);
  if (lista) lista.push(valor);
  else mapa.set(clave, [valor]);
}
/** Ids de nodos del componente principal a `r` metros o menos de `xy`. */
function nodosCerca(base: BaseGrafo, g: Grafo, xy: XY, r: number): number[] {
  const cx = Math.floor(xy[0] / LADO_CELDA);
  const cy = Math.floor(xy[1] / LADO_CELDA);
  const k = Math.ceil(r / LADO_CELDA);
  const salida: number[] = [];
  for (let dx = -k; dx <= k; dx++) {
    for (let dy = -k; dy <= k; dy++) {
      const ids = base.celdas.get(`${cx + dx},${cy + dy}`);
      if (ids === undefined) continue;
      for (const id of ids) {
        if (distancia(xy, g.nodos[id].xy) <= r) salida.push(id);
      }
    }
  }
  return salida;
}

/** Asocia plazas y parques a las zonas con nodos del componente principal cerca. */
function construirLugares(
  g: Grafo,
  base: BaseGrafo,
  plazas: { n: string; c: [number, number] }[],
  parques: { n?: string; c: [number, number][] }[],
): LugaresMundo {
  const lug: LugaresMundo = {
    plazas: new Map(),
    parques: new Map(),
    nombresPlaza: new Set(),
    nombresParque: new Set(),
  };

  for (const pl of plazas) {
    const xy = aMetros(g.origen, pl.c);
    // Por zona, el nodo de esa zona más cercano a la plaza.
    const mejor = new Map<string, { nodo: number; d: number }>();
    for (const id of nodosCerca(base, g, xy, RADIO_LUGAR)) {
      const nodo = g.nodos[id];
      if (nodo.zona === null) continue;
      const d = distancia(xy, nodo.xy);
      const previa = mejor.get(nodo.zona);
      if (!previa || d < previa.d) mejor.set(nodo.zona, { nodo: id, d });
    }
    for (const [zona, { nodo }] of mejor) añadirA(lug.plazas, zona, { nombre: pl.n, nodo });
    if (mejor.size > 0) lug.nombresPlaza.add(pl.n);
  }

  for (const pq of parques) {
    if (pq.c.length === 0) continue;
    const vertices = pq.c.map((c) => aMetros(g.origen, c));
    const centro: XY = [
      vertices.reduce((s, v) => s + v[0], 0) / vertices.length,
      vertices.reduce((s, v) => s + v[1], 0) / vertices.length,
    ];
    // Nodos de zona cerca de cualquier vértice del parque, agrupados por zona.
    const candidatos = new Map<string, number[]>();
    const vistos = new Set<number>();
    for (const v of vertices) {
      for (const id of nodosCerca(base, g, v, RADIO_LUGAR)) {
        const zona = g.nodos[id].zona;
        if (zona === null || vistos.has(id)) continue;
        vistos.add(id);
        añadirA(candidatos, zona, id);
      }
    }
    const nombre = pq.n ?? "parque";
    for (const [zona, ids] of candidatos) {
      let nodo = ids[0];
      let mejorD = Infinity;
      for (const id of ids) {
        const d = distancia(centro, g.nodos[id].xy);
        if (d < mejorD) {
          mejorD = d;
          nodo = id;
        }
      }
      añadirA(lug.parques, zona, { nombre, nodo });
    }
    if (candidatos.size > 0) lug.nombresParque.add(nombre);
  }
  return lug;
}
// ---------- Azar y utilidades ----------

function azar(m: Mundo): number {
  const [valor, nuevo] = siguiente(m.rng);
  m.rng = nuevo;
  return valor;
}

function uniforme(m: Mundo, lo: number, hi: number): number {
  return lo + (hi - lo) * azar(m);
}

function indiceAzar(m: Mundo, n: number): number {
  return Math.min(n - 1, Math.floor(azar(m) * n));
}

function barajar<T>(xs: T[], m: Mundo): T[] {
  const r = xs.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = indiceAzar(m, i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Fases fijas por agente para las oscilaciones de velocidad (sin estado extra). */
function fases(id: string): [number, number] {
  const h = hashId(id);
  return [(h % 6283) / 1000, ((h >>> 12) % 6283) / 1000];
}

/** Un agente infantil corre el 10 % del tiempo: bloques de 12 s, uno de cada 10 por agente. */
function estaCorriendo(id: string, reloj: number): boolean {
  return (hashId(id) + Math.floor(reloj / 12) * 7919) % 10 === 0;
}

function factorAnimo(animo: number): number {
  const a = Math.min(100, Math.max(0, animo));
  return 0.92 + (a / 100) * 0.16;
}
function rangoVelocidad(perfil: string, edad: number): [number, number] {
  if (perfil === "P7") return [4.0, 5.0]; // bici o patinete
  if (perfil === "P5" || edad >= 70) return [0.75, 1.0];
  if (perfil === "P10") return [1.0, 1.2]; // niños
  if (perfil === "P2" || perfil === "P13") return [1.3, 1.5]; // jóvenes
  if (perfil === "P12") return [1.5, 1.7]; // repartidor
  return [1.2, 1.4];
}
function sinTrunk(tipo: string): boolean {
  return tipo !== "trunk";
}
function longitudSeg(ruta: XY[], t: number): number {
  if (t < 0 || t + 1 >= ruta.length) return 0;
  return distancia(ruta[t], ruta[t + 1]);
}

function longitudIds(g: Grafo, ids: number[]): number {
  let total = 0;
  for (let i = 0; i + 1 < ids.length; i++) {
    total += distancia(g.nodos[ids[i]].xy, g.nodos[ids[i + 1]].xy);
  }
  return total;
}
/** Coloca al agente en un punto aleatorio de su ruta. */
function colocarEnRuta(a: Agente, m: Mundo): void {
  let total = 0;
  for (let t = 0; t + 1 < a.ruta.length; t++) total += longitudSeg(a.ruta, t);
  let s = azar(m) * total;
  for (let t = 0; t + 1 < a.ruta.length; t++) {
    const L = longitudSeg(a.ruta, t);
    if (s < L) {
      a.tramo = t;
      a.enTramo = s;
      return;
    }
    s -= L;
  }
  ponerAlFinal(a);
}

/** Deja al agente al final de su ruta. */
function ponerAlFinal(a: Agente): void {
  a.tramo = Math.max(0, a.ruta.length - 2);
  a.enTramo = longitudSeg(a.ruta, a.tramo);
}

function categoriaDe(a: Agente, lug: LugaresMundo): Categoria {
  if (a.destino === undefined || a.destino === "calle") return "calle";
  if (lug.nombresPlaza.has(a.destino)) return "plaza";
  if (lug.nombresParque.has(a.destino)) return "parque";
  return "calle";
}

function estrecha(a: VecinoMin, b: VecinoMin): boolean {
  return (
    a.relaciones.some((r) => r.con === b.id && ESTRECHA.has(r.tipo)) ||
    b.relaciones.some((r) => r.con === a.id && ESTRECHA.has(r.tipo))
  );
}

// ---------- Rutas y destinos ----------

interface Ruta {
  ids: number[];
  largo: number;
  nombre: string;
}


function baseDe(g: Grafo): BaseGrafo {
  const previa = basesPorGrafo.get(g);
  if (previa) return previa;
  const principal = componentePrincipal(g);
  const nodosPorZona = new Map<string, number[]>();
  const celdas = new Map<string, number[]>();
  const carretera: number[] = [];
  const carreteraPorZona = new Map<string, number[]>();
  for (const id of principal) {
    const nodo = g.nodos[id];
    if (nodo.zona !== null) añadirA(nodosPorZona, nodo.zona, id);
    añadirA(celdas, claveCelda(nodo.xy[0], nodo.xy[1]), id);
    if (nodo.vecinos.some((a) => a.tipo !== "pedestrian")) {
      carretera.push(id);
      if (nodo.zona !== null) añadirA(carreteraPorZona, nodo.zona, id);
    }
  }
  const base: BaseGrafo = { principal, nodosPorZona, celdas, carretera, carreteraPorZona };
  basesPorGrafo.set(g, base);
  return base;
}

// ---------- Anchura, lateral y posición ----------

function anchoDe(tipo: string): number {
  return ANCHO_CALLE[tipo] ?? ANCHO_DEFECTO;
}

/** Tipo de vía del tramo actual (una calle residencial si la ruta no tiene tramos). */
function tipoActual(a: Agente): string {
  return a.tipos[a.tramo] ?? "residential";
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Punto de la ruta del agente (sin desplazamiento lateral) y dirección unitaria del tramo. */
function puntoRuta(a: Agente): { x: number; y: number; ux: number; uy: number } {
  const r = a.ruta;
  if (r.length === 0) return { x: 0, y: 0, ux: 1, uy: 0 };
  if (r.length === 1) return { x: r[0][0], y: r[0][1], ux: 1, uy: 0 };
  const t = Math.min(a.tramo, r.length - 2);
  const p0 = r[t];
  const p1 = r[t + 1];
  const L = distancia(p0, p1);
  const f = L > 0 ? Math.min(1, a.enTramo / L) : 0;
  return {
    x: p0[0] + (p1[0] - p0[0]) * f,
    y: p0[1] + (p1[1] - p0[1]) * f,
    ux: L > 0 ? (p1[0] - p0[0]) / L : 1,
    uy: L > 0 ? (p1[1] - p0[1]) / L : 0,
  };
}

/** Posición en metros: la del paseo libre, o el punto de la ruta desplazado lateralmente. */
function xyDe(a: Agente): XY {
  if (a.libre) return a.libre.pos;
  const q = puntoRuta(a);
  // Perpendicular a la izquierda del sentido de marcha: (-uy, ux). Con lateral > 0, el agente va a la izquierda.
  return [q.x - a.lateral * q.uy, q.y + a.lateral * q.ux];
}

function rumboDe(a: Agente): number {
  if (a.libre) {
    const dx = a.libre.objetivo[0] - a.libre.pos[0];
    const dy = a.libre.objetivo[1] - a.libre.pos[1];
    return dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx);
  }
  const q = puntoRuta(a);
  return Math.atan2(q.uy, q.ux);
}

/** Valores de `lateral` que puede tomar un peatón en una vía de tipo `tipo`. */
function limitesLateral(a: Agente, tipo: string): [number, number] {
  const mitad = anchoDe(tipo) / 2;
  if (PEATONAL.has(tipo)) return [-(mitad - 0.5), mitad - 0.5];
  // Bici: por la calzada, en el lado derecho (negativo).
  if (a.perfil === "P7") return [-(mitad - 1.5), -(mitad - 2.5)];
  // Acera del lado en el que va. El signo se conserva al cambiar de tramo.
  return a.lateral < 0 ? [-(mitad - 0.4), -(mitad - 2.5)] : [mitad - 2.5, mitad - 0.4];
}

/** Lleva el lateral dentro de la banda válida de la vía `tipo` (por defecto, la del tramo actual), sin cambiarle el signo. */
function ajustarLateral(a: Agente, tipo: string = tipoActual(a)): void {
  if (a.cruzando) {
    const mitad = anchoDe(tipo) / 2;
    a.lateral = clamp(a.lateral, -mitad, mitad);
    return;
  }
  const [lo, hi] = limitesLateral(a, tipo);
  a.lateral = clamp(a.lateral, lo, hi);
}

/** Pone un lateral aleatorio dentro de la calle en la que está. */
function reiniciarLateral(a: Agente, m: Mundo): void {
  const mitad = anchoDe(tipoActual(a)) / 2;
  a.lateral = uniforme(m, -1, 1) * mitad;
  a.lateralObjetivo = a.lateral;
  a.relojLateral = uniforme(m, CAMBIO_OBJETIVO_LATERAL[0], CAMBIO_OBJETIVO_LATERAL[1]);
  a.cruzando = false;
  ajustarLateral(a);
}

// ---------- Rutas y destinos ----------

function asignarRuta(a: Agente, ids: number[], g: Grafo, permitir?: (tipo: string) => boolean): void {
  a.ruta = rutaAPolilinea(g, ids);
  a.tipos = tiposDeRuta(g, ids, permitir);
  a.nodoFinal = ids[ids.length - 1];
  a.tramo = 0;
  a.enTramo = 0;
}

/** Vía de cada tramo: la arista más corta entre dos nodos consecutivos, prefiriendo las permitidas. */
function tiposDeRuta(g: Grafo, ids: number[], permitir?: (tipo: string) => boolean): string[] {
  const tipos: string[] = [];
  for (let i = 0; i + 1 < ids.length; i++) {
    let mejor: Arista | null = null;
    let mejorOk = false;
    for (const ar of g.nodos[ids[i]].vecinos) {
      if (ar.a !== ids[i + 1]) continue;
      const ok = permitir ? permitir(ar.tipo) : true;
      if (mejor === null || (ok && !mejorOk) || (ok === mejorOk && ar.m < mejor.m)) {
        mejor = ar;
        mejorOk = ok;
      }
    }
    tipos.push(mejor?.tipo ?? "residential");
  }
  return tipos;
}

const esCarretera = (tipo: string): boolean => tipo !== "pedestrian";

/** Nodo de carretera del componente principal más cercano a `xy` (búsqueda lineal: se usa poco). */
function carreteraCercana(base: BaseGrafo, g: Grafo, xy: XY): number {
  let mejor = -1;
  let mejorD = Infinity;
  for (const id of base.carretera) {
    const d = distancia(xy, g.nodos[id].xy);
    if (d < mejorD) {
      mejorD = d;
      mejor = id;
    }
  }
  return mejor;
}

/**
 * Elige un destino dentro de la zona del agente (plaza peso 3, parque peso 2, nodo cualquiera peso 1)
 * y le asigna la ruta. Si la ruta pasa de 1500 m prueba otro destino (máx 5 intentos).
 * Devuelve false si no encuentra ninguna ruta: el agente se queda donde está.
 */
function nuevaRutaPersona(a: Agente, ctx: Ctx, origen: number): boolean {
  const { m, g, base, lug } = ctx;
  const zona = a.zona ?? "";
  const plazas = lug.plazas.get(zona) ?? [];
  const parques = lug.parques.get(zona) ?? [];
  const nodos = base.nodosPorZona.get(zona) ?? [];
  let elegida: Ruta | null = null;
  let mascorta: Ruta | null = null;

  for (let intento = 0; intento < INTENTOS_DESTINO; intento++) {
    const pesos = [plazas.length > 0 ? 3 : 0, parques.length > 0 ? 2 : 0, nodos.length > 0 ? 1 : 0];
    const [cat, nuevoRng] = elegirPonderado(pesos, m.rng);
    m.rng = nuevoRng;
    if (cat < 0) break;

    let destino: Destino;
    if (cat === 0) destino = plazas[indiceAzar(m, plazas.length)];
    else if (cat === 1) destino = parques[indiceAzar(m, parques.length)];
    else destino = { nombre: "calle", nodo: nodos[indiceAzar(m, nodos.length)] };
    if (destino.nodo === origen) continue;

    const ids = rutaMasCorta(g, origen, destino.nodo, { permitir: sinTrunk, maxNodos: MAX_EXPANSIONES_PERSONA });
    if (ids === null) continue;
    const ruta: Ruta = { ids, largo: longitudIds(g, ids), nombre: destino.nombre };
    if (ruta.largo <= DISTANCIA_MAX_PASEO) {
      elegida = ruta;
      break;
    }
    if (mascorta === null || ruta.largo < mascorta.largo) mascorta = ruta;
  }

  const r = elegida ?? mascorta;
  if (r === null) {
    asignarRuta(a, [origen], g);
    a.destino = "calle";
    ajustarLateral(a);
    return false;
  }
  asignarRuta(a, r.ids, g, sinTrunk);
  a.destino = r.nombre;
  ajustarLateral(a); // la acera de la calle nueva, no la de la anterior
  return true;
}

/** Ruta de coche desde `origen` hasta un nodo de carretera de la zona de rutina del conductor. */
function nuevaRutaCoche(a: Agente, ctx: Ctx, origen: number): boolean {
  const { m, g, base } = ctx;
  const destinos = (a.zona !== null ? base.carreteraPorZona.get(a.zona) : undefined) ?? [];
  if (destinos.length === 0) return false;
  for (let intento = 0; intento < INTENTOS_COCHE; intento++) {
    const destino = destinos[indiceAzar(m, destinos.length)];
    if (destino === origen) continue;
    const ids = rutaMasCorta(g, origen, destino, { permitir: esCarretera, maxNodos: MAX_EXPANSIONES_COCHE });
    if (ids === null || ids.length < 2 || longitudIds(g, ids) > MAX_RUTA_COCHE) continue;
    asignarRuta(a, ids, g, esCarretera);
    a.destino = "calle";
    return true;
  }
  return false;
}

// ---------- Creación ----------

function agenteBase(id: string, tipo: Agente["tipo"], zona: string | null, velocidadBase: number): Agente {
  return {
    id,
    tipo,
    zona,
    estado: "andando",
    ruta: [],
    tipos: [],
    tramo: 0,
    enTramo: 0,
    nodoFinal: -1,
    velocidadBase,
    velocidad: velocidadBase,
    espera: 0,
    lateral: 0,
    lateralObjetivo: 0,
    relojLateral: 0,
    cruzando: false,
    pasos: 0,
    paradaBreve: false,
    permanencia: 0,
    enCoche: false,
    destino: "calle",
  };
}

function añadirAgente(ctx: Ctx, a: Agente): void {
  ctx.m.agentes.push(a);
  ctx.porId.set(a.id, a);
}

function crearPersona(v: VecinoMin, zona: string, animo: number, ctx: Ctx): Agente {
  const { m, base } = ctx;
  const [lo, hi] = rangoVelocidad(v.perfil, v.edad);
  const a = agenteBase(v.id, "persona", zona, uniforme(m, lo, hi) * factorAnimo(animo));
  a.perfil = v.perfil;
  const nodos = base.nodosPorZona.get(zona) ?? [];
  const origen = nodos[indiceAzar(m, nodos.length)];
  if (!nuevaRutaPersona(a, ctx, origen)) {
    a.estado = "parado";
    a.velocidad = 0;
    a.espera = ESPERA_SIN_RUTA;
    return a;
  }
  colocarEnRuta(a, m);
  reiniciarLateral(a, m);
  if (azar(m) < 0.2) {
    // Algunos ya están parados al empezar: al final de la ruta, con parte de la espera o de la estancia pendiente.
    ponerAlFinal(a);
    llegadaPersona(a, ctx);
    a.espera *= azar(m);
    a.permanencia *= azar(m);
  }
  return a;
}

/** Seguidor de un grupo: no tiene ruta propia; va con el líder, 1 m por detrás y 1.2 m más hacia el centro. */
function crearSeguidor(v: VecinoMin, zona: string, lider: Agente): Agente {
  const a = agenteBase(v.id, "persona", zona, lider.velocidadBase);
  a.perfil = v.perfil;
  a.lider = lider.id;
  sincronizarSeguidor(a, lider);
  return a;
}

/** ¿Conduce esta persona? P17 (conductor) y P12 (repartidor) siempre; algunos adultos con rutina fuera de casa. */
function quiereConducir(v: VecinoMin, zona: string, m: Mundo): boolean {
  if (v.perfil === "P17" || v.perfil === "P12") return true;
  if (v.perfil === "P5" || v.perfil === "P7" || v.perfil === "P8" || v.perfil === "P10") return false;
  if (v.edad < 25 || v.edad > 70 || zona === v.zona_casa) return false;
  return azar(m) < PROB_CONDUCIR;
}

/**
 * Da un coche a `conductor`, que ya está creado a pie. El coche sale de la carretera más cerca de su casa
 * y va a un nodo de carretera de su zona de rutina; o, con probabilidad 0,4, empieza aparcado allí y el
 * conductor ya va a pie. Devuelve false si no hay ninguna ruta: entonces la persona sigue a pie.
 */
function crearCoche(conductor: Agente, v: VecinoMin, ctx: Ctx): boolean {
  const { m, g, base } = ctx;
  const zona = conductor.zona ?? "";
  const casas = base.nodosPorZona.get(v.zona_casa) ?? [];
  const destinos = base.carreteraPorZona.get(zona) ?? [];
  if (casas.length === 0 || destinos.length === 0) return false;
  const casa = casas[indiceAzar(m, casas.length)];
  const origen = carreteraCercana(base, g, g.nodos[casa].xy);

  const coche = agenteBase(`COCHE-${v.id}`, "coche", zona, uniforme(m, VEL_COCHE[0], VEL_COCHE[1]));
  coche.conductor = v.id;
  coche.furgoneta = v.perfil === "P12";
  if (coche.furgoneta) coche.paradasRestantes = Math.floor(uniforme(m, PARADAS_REPARTO[0], PARADAS_REPARTO[1] + 1));

  if (azar(m) < PROB_APARCADO_AL_INICIO) {
    const nodo = destinos[indiceAzar(m, destinos.length)];
    asignarRuta(coche, [nodo], g);
    coche.estado = "aparcado";
    coche.velocidad = 0;
    coche.lateral = -(anchoDe(tipoActual(coche)) / 2 - 1.2);
    coche.lateralObjetivo = coche.lateral;
    añadirAgente(ctx, coche);
    conductor.cocheId = coche.id;
    bajarAPie(conductor, coche, ctx);
    return true;
  }

  if (origen < 0 || !nuevaRutaCoche(coche, ctx, origen)) return false;
  colocarEnRuta(coche, m);
  coche.lateral = -anchoDe(tipoActual(coche)) / 4;
  coche.lateralObjetivo = coche.lateral;
  coche.velocidad = coche.velocidadBase;
  añadirAgente(ctx, coche);
  conductor.cocheId = coche.id;
  conductor.libre = undefined;
  conductor.velocidad = 0;
  conductor.espera = 0;
  sincronizarConductor(conductor, coche);
  return true;
}

/**
 * Crea el mundo. Sale una persona por vecino con rutina en la franja y zona con nodos en el grafo;
 * de madrugada como mucho 1 de cada 5, de noche 2 de cada 3 (elegidos con el RNG).
 * `coches` es el máximo: cada coche tiene conductor, y de noche o de madrugada conduce menos gente.
 */
export function crearMundo(p: {
  grafo: Grafo;
  vecinos: VecinoMin[];
  animos: Record<string, number>;
  franja: Franja;
  semilla: number;
  plazas: { n: string; c: [number, number] }[];
  parques: { n?: string; c: [number, number][] }[];
  coches: number;
}): Mundo {
  const g = p.grafo;
  const base = baseDe(g);
  const m: Mundo = { agentes: [], reloj: 0, rng: p.semilla };
  const lug = construirLugares(g, base, p.plazas, p.parques);
  lugaresPorMundo.set(m, lug);
  const ctx: Ctx = { m, g, base, lug, porId: new Map() };

  const candidatos: { vecino: VecinoMin; zona: string }[] = [];
  for (const v of p.vecinos) {
    const r = v.rutina.find((x) => x.franja === p.franja);
    if (r !== undefined && base.nodosPorZona.has(r.zona)) candidatos.push({ vecino: v, zona: r.zona });
  }

  let salen = candidatos;
  if (p.franja === "madrugada" || p.franja === "noche") {
    const k =
      p.franja === "madrugada" ? Math.floor(candidatos.length / 5) : Math.floor((candidatos.length * 2) / 3);
    const idx = barajar(
      candidatos.map((_, i) => i),
      m,
    )
      .slice(0, k)
      .sort((x, y) => x - y);
    salen = idx.map((i) => candidatos[i]);
  }

  const lideres: { agente: Agente; vecino: VecinoMin }[] = [];
  for (const { vecino, zona } of salen) {
    const grupo = lideres.find((l) => l.agente.zona === zona && estrecha(l.vecino, vecino));
    if (grupo !== undefined) {
      añadirAgente(ctx, crearSeguidor(vecino, zona, grupo.agente));
      continue;
    }
    const agente = crearPersona(vecino, zona, p.animos[vecino.id] ?? 50, ctx);
    añadirAgente(ctx, agente);
    lideres.push({ agente, vecino });
  }

  // Conductores: hasta `coches`. No conduce quien va en grupo, porque sus seguidores irían caminando a su lado.
  let coches = 0;
  for (const { agente, vecino } of lideres) {
    if (coches >= p.coches) break;
    if (!quiereConducir(vecino, agente.zona ?? "", m)) continue;
    const factor = FACTOR_CONDUCTORES[p.franja];
    if (factor < 1 && azar(m) >= factor) continue;
    if (m.agentes.some((x) => x.lider === agente.id)) continue;
    if (crearCoche(agente, vecino, ctx)) coches++;
  }
  return m;
}


// ---------- Movimiento ----------

/** ¿Hay un giro de más de 45° a menos de 5 m? */
function girarPronto(a: Agente): boolean {
  const ruta = a.ruta;
  if (a.tramo + 2 >= ruta.length) return false;
  const L = longitudSeg(ruta, a.tramo);
  if (L - a.enTramo > DIST_FRENADA) return false;
  const v1x = ruta[a.tramo + 1][0] - ruta[a.tramo][0];
  const v1y = ruta[a.tramo + 1][1] - ruta[a.tramo][1];
  const v2x = ruta[a.tramo + 2][0] - ruta[a.tramo + 1][0];
  const v2y = ruta[a.tramo + 2][1] - ruta[a.tramo + 1][1];
  const giro = Math.abs(Math.atan2(v1x * v2y - v1y * v2x, v1x * v2x + v1y * v2y));
  return giro > UMBRAL_GIRO;
}

/** Velocidad objetivo de una persona (m/s), con un ruido suave de ±10 %. */
function objetivoVelocidad(a: Agente, reloj: number): number {
  const [fase1, fase2] = fases(a.id);
  const variacion = 1 + 0.07 * Math.sin(reloj / 7 + fase1) + 0.03 * Math.sin(reloj / 2.3 + fase2);
  let obj: number;
  if (a.perfil === "P7") obj = a.velocidadBase * variacion;
  else if (a.perfil === "P10" && estaCorriendo(a.id, reloj)) obj = Math.min(VEL_MAX_PERSONA, VEL_CORRER * variacion);
  else obj = Math.min(VEL_MAX_PERSONA, a.velocidadBase * variacion);
  if (girarPronto(a)) obj *= FRENADA;
  return obj;
}

/** Velocidad objetivo de un coche: 8.3-13.9 m/s en vías rápidas, 5.5-8.3 en el resto. Frena en los giros. */
function objetivoVelocidadCoche(a: Agente, reloj: number): number {
  const [fase1, fase2] = fases(a.id);
  const variacion = 1 + 0.06 * Math.sin(reloj / 7 + fase1) + 0.03 * Math.sin(reloj / 2.3 + fase2);
  let obj = a.velocidadBase * variacion;
  obj = VIA_RAPIDA.has(tipoActual(a))
    ? clamp(obj, VEL_COCHE[0], VEL_COCHE[1])
    : clamp(obj * 0.6, VEL_COCHE_LENTO[0], VEL_COCHE_LENTO[1]);
  if (girarPronto(a)) obj = Math.max(VEL_MIN_COCHE, obj * FRENADA_COCHE);
  return obj;
}

/**
 * Lateral de una persona: paseo aleatorio suave (Ornstein-Uhlenbeck) hacia un lateralObjetivo que cambia
 * cada 4-15 s. Si cruza la calzada, avanza en línea recta hacia la otra acera a VEL_CRUCE.
 * Parada en la calle (`quieto`): solo se mueve ±1 m.
 */
function moverLateral(a: Agente, m: Mundo, h: number, quieto: boolean): void {
  if (a.cruzando) {
    // Si la calle cambia a otra más estrecha durante el cruce, el objetivo y el lateral se recortan a ella.
    const mitad = anchoDe(tipoActual(a)) / 2;
    const signo = a.lateralObjetivo < 0 ? -1 : 1;
    a.lateralObjetivo = signo * clamp(Math.abs(a.lateralObjetivo), Math.max(0, mitad - 2.5), mitad - 0.4);
    const diff = a.lateralObjetivo - a.lateral;
    const paso = VEL_CRUCE * h;
    if (Math.abs(diff) <= paso) {
      a.lateral = a.lateralObjetivo;
      a.cruzando = false;
    } else {
      a.lateral = clamp(a.lateral + Math.sign(diff) * paso, -mitad, mitad);
    }
    return;
  }
  const [lo, hi] = limitesLateral(a, tipoActual(a));
  a.relojLateral -= h;
  if (a.relojLateral <= 0) {
    a.relojLateral = uniforme(m, CAMBIO_OBJETIVO_LATERAL[0], CAMBIO_OBJETIVO_LATERAL[1]);
    a.lateralObjetivo = quieto ? clamp(a.lateral + uniforme(m, -1, 1), lo, hi) : uniforme(m, lo, hi);
  }
  const ruido = (azar(m) * 2 - 1) * Math.sqrt(3); // media 0 y varianza 1
  a.lateral += THETA_LATERAL * (a.lateralObjetivo - a.lateral) * h + SIGMA_LATERAL * Math.sqrt(h) * ruido;
  a.lateral = clamp(a.lateral, lo, hi);
}

/** Al cambiar de tramo: los coches van por el carril derecho de su vía; las personas conservan el lateral. */
function cambioTramo(a: Agente): void {
  if (a.tipo === "coche") a.lateral = -anchoDe(tipoActual(a)) / 4;
  else ajustarLateral(a);
}

/** Avanza `d` metros por la ruta. Devuelve false si llega al final de la ruta. */
function recorrer(a: Agente, d: number): boolean {
  let resto = d;
  while (resto > 0) {
    const L = longitudSeg(a.ruta, a.tramo);
    const falta = L - a.enTramo;
    if (resto < falta) {
      a.enTramo += resto;
      return true;
    }
    resto -= falta;
    if (a.tramo >= a.ruta.length - 2) {
      a.enTramo = L;
      return false;
    }
    a.tramo += 1;
    a.enTramo = 0;
    cambioTramo(a);
  }
  return true;
}

// ---------- Paseos y repartos (fuera del grafo) ----------

/** Elige un nuevo punto del paseo dentro del radio, a una velocidad de paseo. */
function nuevoObjetivoPaseo(a: Agente, m: Mundo): void {
  const L = a.libre;
  if (!L) return;
  const r = L.radio * Math.sqrt(azar(m));
  const th = azar(m) * 2 * Math.PI;
  L.objetivo = [L.centro[0] + r * Math.cos(th), L.centro[1] + r * Math.sin(th)];
  L.vel = uniforme(m, VEL_PASEO[0], VEL_PASEO[1]);
  a.estado = "paseando";
}

/** Camina hacia el objetivo del paseo o del reparto, acelerando suavemente. Devuelve true si ha llegado. */
function caminarLibre(a: Agente, h: number): boolean {
  const L = a.libre;
  if (!L) return true;
  const dx = L.objetivo[0] - L.pos[0];
  const dy = L.objetivo[1] - L.pos[1];
  const d = Math.hypot(dx, dy);
  a.velocidad += (L.vel - a.velocidad) * (1 - Math.pow(1 - ACELERACION, h));
  const paso = a.velocidad * h;
  if (d <= paso) {
    L.pos = [L.objetivo[0], L.objetivo[1]];
    a.pasos += d;
    return true;
  }
  L.pos = [L.pos[0] + (dx / d) * paso, L.pos[1] + (dy / d) * paso];
  a.pasos += paso;
  return false;
}

/** Vuelve al nodo de la calle por donde entró al paseo. */
function volverAlNodo(a: Agente, ctx: Ctx): void {
  const L = a.libre;
  if (!L) return;
  const xy = ctx.g.nodos[L.nodo].xy;
  L.regresa = true;
  L.objetivo = [xy[0], xy[1]];
  L.vel = VEL_PASEO[1];
  a.estado = "paseando";
}

/** Termina el paseo: retoma la calle desde el nodo y elige otro destino. */
function salirDelPaseo(a: Agente, ctx: Ctx): void {
  const nodo = a.libre?.nodo ?? a.nodoFinal;
  a.libre = undefined;
  a.velocidad = 0;
  a.estado = "andando";
  if (!nuevaRutaPersona(a, ctx, nodo)) {
    a.estado = "parado";
    a.espera = ESPERA_SIN_RUTA;
  }
}

/** Persona llega a una plaza o parque: pasea alrededor del punto de llegada durante su estancia. */
function llegadaPersona(a: Agente, ctx: Ctx): void {
  const cat: Categoria = categoriaDe(a, ctx.lug);
  a.paradaBreve = false;
  if (cat === "calle") {
    a.estado = "parado";
    a.velocidad = 0;
    a.espera = uniforme(ctx.m, ESPERA_CALLE[0], ESPERA_CALLE[1]);
    return;
  }
  const lugar = cat === "plaza" ? "plaza" : "parque";
  const fin = a.ruta[a.ruta.length - 1];
  const centro: XY = [fin[0], fin[1]];
  a.libre = {
    modo: "paseo",
    centro,
    pos: [centro[0], centro[1]],
    objetivo: [centro[0], centro[1]],
    vel: VEL_PASEO[0],
    radio: uniforme(ctx.m, RADIO_PASEO[lugar][0], RADIO_PASEO[lugar][1]),
    regresa: false,
    nodo: a.nodoFinal,
  };
  a.permanencia = uniforme(ctx.m, PERMANENCIA[lugar][0], PERMANENCIA[lugar][1]);
  a.espera = 0;
  a.velocidad = 0;
  nuevoObjetivoPaseo(a, ctx.m);
}

/** Llegada del paseo o del reparto a su objetivo. */
function llegadaLibre(a: Agente, ctx: Ctx): void {
  const L = a.libre;
  if (!L) return;
  if (L.regresa) {
    if (L.modo === "reparto") subirAlCoche(a, ctx);
    else salirDelPaseo(a, ctx);
    return;
  }
  if (L.modo === "reparto") {
    L.regresa = true;
    L.objetivo = [L.centro[0], L.centro[1]];
    return;
  }
  if (a.permanencia <= 0) {
    volverAlNodo(a, ctx);
    return;
  }
  a.estado = "parado";
  a.velocidad = 0;
  a.espera = uniforme(ctx.m, ESPERA_PAUSA_PASEO[0], ESPERA_PAUSA_PASEO[1]);
}

/** Persona que pasea o reparte a pie (su estado tiene `libre`). */
function avanzarLibre(a: Agente, ctx: Ctx, h: number): void {
  const L = a.libre;
  if (!L) return;
  if (L.modo === "paseo") a.permanencia -= h;
  if (a.estado === "parado") {
    a.velocidad -= a.velocidad * (1 - Math.pow(1 - ACELERACION, h));
    moverLateral(a, ctx.m, h, true);
    // Se acabó la estancia: no se espera a que termine la pausa.
    if (a.permanencia <= 0) {
      volverAlNodo(a, ctx);
      return;
    }
    a.espera -= h;
    if (a.espera > 0) return;
    a.espera = 0;
    nuevoObjetivoPaseo(a, ctx.m);
    return;
  }
  if (caminarLibre(a, h)) llegadaLibre(a, ctx);
}

/** El repartidor baja de la furgoneta y camina 10-20 m; luego vuelve a ella. */
function bajarDelCoche(conductor: Agente, coche: Agente, ctx: Ctx): void {
  const centro = xyDe(coche);
  const r = uniforme(ctx.m, DISTANCIA_REPARTO[0], DISTANCIA_REPARTO[1]);
  const th = azar(ctx.m) * 2 * Math.PI;
  conductor.enCoche = false;
  conductor.estado = "paseando";
  conductor.velocidad = 0;
  conductor.libre = {
    modo: "reparto",
    centro: [centro[0], centro[1]],
    pos: [centro[0], centro[1]],
    objetivo: [centro[0] + r * Math.cos(th), centro[1] + r * Math.sin(th)],
    vel: VEL_REPARTO,
    radio: r,
    regresa: false,
    nodo: coche.nodoFinal,
  };
}

/** El repartidor vuelve a la furgoneta y se sienta dentro. */
function subirAlCoche(a: Agente, ctx: Ctx): void {
  const coche = a.cocheId !== undefined ? ctx.porId.get(a.cocheId) : undefined;
  a.libre = undefined;
  if (coche) sincronizarConductor(a, coche);
}

/** El conductor sale del coche aparcado y sigue a pie por su zona de rutina. */
function bajarAPie(conductor: Agente, coche: Agente, ctx: Ctx): void {
  conductor.enCoche = false;
  conductor.libre = undefined;
  conductor.velocidad = 0;
  conductor.espera = 0;
  conductor.estado = "andando";
  conductor.cocheId = coche.id;
  if (!nuevaRutaPersona(conductor, ctx, coche.nodoFinal)) {
    conductor.estado = "parado";
    conductor.espera = ESPERA_SIN_RUTA;
    return;
  }
  reiniciarLateral(conductor, ctx.m);
}

// ---------- Avance por agente ----------

/** Persona andando por la ruta, o parada. */
function avanzarPersona(a: Agente, ctx: Ctx, h: number): void {
  if (a.libre) {
    avanzarLibre(a, ctx, h);
    return;
  }
  if (a.estado === "parado") {
    a.velocidad -= a.velocidad * (1 - Math.pow(1 - ACELERACION, h));
    moverLateral(a, ctx.m, h, true);
    a.espera -= h;
    if (a.espera > 0) return;
    a.espera = 0;
    a.estado = "andando";
    if (a.paradaBreve) {
      // Parada breve: sigue la misma ruta.
      a.paradaBreve = false;
      return;
    }
    if (!nuevaRutaPersona(a, ctx, a.nodoFinal)) {
      a.estado = "parado";
      a.espera = ESPERA_SIN_RUTA;
    }
    return;
  }

  if (azar(ctx.m) < PROB_MICRO_PARADA * h) {
    // Mira un escaparate o saluda a alguien.
    a.estado = "parado";
    a.paradaBreve = true;
    a.espera = uniforme(ctx.m, ESPERA_MICRO[0], ESPERA_MICRO[1]);
    return;
  }

  const obj = objetivoVelocidad(a, ctx.m.reloj);
  a.velocidad += (obj - a.velocidad) * (1 - Math.pow(1 - ACELERACION, h));
  const d = a.velocidad * h;
  moverLateral(a, ctx.m, h, false);
  a.pasos += d;
  if (!recorrer(a, d)) {
    llegadaPersona(a, ctx);
    return;
  }
  // Cruce de la calzada: solo en calles con coches, a razón de 0,12 cada 100 m.
  if (d > 0 && !a.cruzando && a.perfil !== "P7" && !PEATONAL.has(tipoActual(a))) {
    if (azar(ctx.m) < PROB_CRUCE_POR_M * d) {
      const mitad = anchoDe(tipoActual(a)) / 2;
      a.cruzando = true;
      a.lateralObjetivo = (a.lateral >= 0 ? -1 : 1) * uniforme(ctx.m, mitad - 2.5, mitad - 0.4);
    }
  }
}

/** El coche llega al final de su ruta: si es de reparto y le quedan paradas, reparte; si no, aparca. */
function llegadaCoche(a: Agente, ctx: Ctx): void {
  const conductor = a.conductor !== undefined ? ctx.porId.get(a.conductor) : undefined;
  if (a.furgoneta && (a.paradasRestantes ?? 0) > 0) {
    a.paradasRestantes = (a.paradasRestantes ?? 1) - 1;
    a.estado = "parado";
    a.velocidad = 0;
    a.espera = uniforme(ctx.m, ESPERA_PARADA_REPARTO[0], ESPERA_PARADA_REPARTO[1]);
    if (conductor) bajarDelCoche(conductor, a, ctx);
    return;
  }
  aparcar(a, ctx);
}

/** Aparca en el carril derecho y el conductor sale a pie. */
function aparcar(a: Agente, ctx: Ctx): void {
  a.estado = "aparcado";
  a.velocidad = 0;
  a.espera = 0;
  a.lateral = -(anchoDe(tipoActual(a)) / 2 - 1.2);
  a.lateralObjetivo = a.lateral;
  const conductor = a.conductor !== undefined ? ctx.porId.get(a.conductor) : undefined;
  if (conductor) bajarAPie(conductor, a, ctx);
}

/** Coche: viaja por carretera; si para (reparto), espera a que su conductor vuelva a bordo. */
function avanzarCoche(a: Agente, ctx: Ctx, h: number): void {
  if (a.estado === "aparcado") return;
  if (a.estado === "parado") {
    a.velocidad -= a.velocidad * (1 - Math.pow(1 - ACELERACION, h));
    a.espera -= h;
    if (a.espera > 0) return;
    a.espera = 0;
    const conductor = a.conductor !== undefined ? ctx.porId.get(a.conductor) : undefined;
    if (!conductor) {
      aparcar(a, ctx);
      return;
    }
    if (!conductor.enCoche) return;
    a.estado = "andando";
    a.velocidad = VEL_MIN_COCHE;
    if (!nuevaRutaCoche(a, ctx, a.nodoFinal)) aparcar(a, ctx);
    else cambioTramo(a);
    return;
  }
  const obj = objetivoVelocidadCoche(a, ctx.m.reloj);
  a.velocidad += (obj - a.velocidad) * (1 - Math.pow(1 - ACELERACION, h));
  const d = a.velocidad * h;
  a.pasos += d;
  if (!recorrer(a, d)) llegadaCoche(a, ctx);
}

function avanzar(a: Agente, ctx: Ctx, h: number): void {
  if (a.tipo === "coche") avanzarCoche(a, ctx, h);
  else avanzarPersona(a, ctx, h);
}

// ---------- Separación y sincronización ----------

function empujar(a: Agente, h: number): void {
  a.lateral += (a.lateral < 0 ? -1 : 1) * EMPUJE_SEPARACION * h;
  ajustarLateral(a);
}

/** Dos personas andando a menos de 1,6 m se apartan lateralmente. Solo se compara dentro de la misma zona. */
function separarPersonas(ctx: Ctx, h: number): void {
  const porZona = new Map<string, Agente[]>();
  for (const a of ctx.m.agentes) {
    if (a.tipo !== "persona" || a.estado !== "andando" || a.libre || a.enCoche || a.lider !== undefined) continue;
    if (a.zona === null) continue;
    añadirA(porZona, a.zona, a);
  }
  for (const grupo of porZona.values()) {
    for (let i = 0; i < grupo.length; i++) {
      for (let j = i + 1; j < grupo.length; j++) {
        const p = grupo[i];
        const q = grupo[j];
        if (distancia(xyDe(p), xyDe(q)) >= SEPARACION_PERSONAS) continue;
        empujar(p, h);
        empujar(q, h);
      }
    }
  }
}

/** El seguidor copia el estado del líder y se queda 1 m por detrás, 1,2 m más hacia el centro de la calle. */
function sincronizarSeguidor(a: Agente, lider: Agente): void {
  a.ruta = lider.ruta;
  a.tipos = lider.tipos;
  a.nodoFinal = lider.nodoFinal;
  a.estado = lider.estado;
  a.velocidad = lider.velocidad;
  a.espera = lider.espera;
  a.destino = lider.destino;
  a.libre = lider.libre;
  a.enCoche = false;
  a.paradaBreve = lider.paradaBreve;
  a.permanencia = lider.permanencia;
  a.pasos = lider.pasos;
  // Va 1 m por detrás dentro del mismo tramo: comparte vía, acera y geometría del líder también en las esquinas.
  a.tramo = lider.tramo;
  a.enTramo = Math.max(0, lider.enTramo - DETRAS_GRUPO);
  // Desfase hacia el centro de la calle: 1,2 m si el líder va por la acera, y nada si cruza por el centro.
  // Así sigue al líder sin saltos también cuando cruza la calzada.
  const desfase = (v: number): number => v - clamp(v, -SEPARACION_GRUPO, SEPARACION_GRUPO);
  a.lateral = desfase(lider.lateral);
  a.lateralObjetivo = desfase(lider.lateralObjetivo);
  a.relojLateral = lider.relojLateral;
  a.cruzando = lider.cruzando;
  ajustarLateral(a);
}

/** La persona que va en coche tiene la ruta, el tramo y el lateral del coche: su posición es la del coche. */
function sincronizarConductor(a: Agente, coche: Agente): void {
  a.ruta = coche.ruta;
  a.tipos = coche.tipos;
  a.tramo = coche.tramo;
  a.enTramo = coche.enTramo;
  a.lateral = coche.lateral;
  a.nodoFinal = coche.nodoFinal;
  a.enCoche = true;
  a.libre = undefined;
  a.estado = "en_coche";
  a.velocidad = 0;
}

/**
 * Avanza el mundo `dt` segundos simulados (subdividido en pasos de 1 s o menos).
 * Muta `m` y lo devuelve. Usar el Mundo que devolvió crearMundo: las plazas y parques viven con él.
 */
export function pasoMundo(m: Mundo, g: Grafo, dt: number): Mundo {
  if (!(dt > 0)) return m;
  const base = baseDe(g);
  const lug = lugaresPorMundo.get(m) ?? LUGARES_VACIOS;
  const porId = new Map<string, Agente>();
  for (const a of m.agentes) porId.set(a.id, a);
  const ctx: Ctx = { m, g, base, lug, porId };
  const pasos = Math.ceil(dt);
  const h = dt / pasos;
  for (let s = 0; s < pasos; s++) {
    m.reloj += h;
    for (const a of m.agentes) {
      // Seguidores y personas en coche se copian del líder o del coche después de moverse los demás.
      if (a.lider !== undefined || a.enCoche) continue;
      avanzar(a, ctx, h);
    }
    separarPersonas(ctx, h);
    for (const a of m.agentes) {
      if (a.enCoche && a.cocheId !== undefined) {
        const coche = porId.get(a.cocheId);
        if (coche) sincronizarConductor(a, coche);
      }
    }
    for (const a of m.agentes) {
      if (a.lider === undefined) continue;
      const lider = porId.get(a.lider);
      if (lider !== undefined) sincronizarSeguidor(a, lider);
    }
  }
  return m;
}

/**
 * Posición del agente: [lon, lat], rumbo en radianes (0 = este, positivo hacia el norte), si está parado,
 * metros andados, si va dentro de un coche y su estado. Los coches y las personas en coche comparten posición.
 */
export function posicionAgente(
  a: Agente,
  g: Grafo,
): { p: [number, number]; rumbo: number; parado: boolean; pasos: number; enCoche: boolean; estado: EstadoAgente } {
  return {
    p: aLonLat(g.origen, xyDe(a)),
    rumbo: rumboDe(a),
    parado: a.estado === "parado" || a.estado === "aparcado" || a.estado === "en_coche",
    pasos: a.pasos,
    enCoche: a.enCoche,
    estado: a.estado,
  };
}
