// Simulación de peatones y coches sobre la red de calles de Lleida (src/lib/red-calles.ts).
// Lógica pura: sin React, sin DOM y sin Math.random. Todo el azar sale de Mundo.rng (src/motor/rng.ts),
// así que la misma semilla da siempre la misma simulación.
// Por rendimiento, pasoMundo muta el mundo que recibe y lo devuelve. Las plazas y parques se guardan
// aparte (ver lugaresDeMundo), así que pasoMundo debe recibir el Mundo que devolvió crearMundo.

import {
  aLonLat,
  aMetros,
  componentePrincipal,
  nodoMasCercano,
  rutaAPolilinea,
  rutaMasCorta,
  type Grafo,
  type XY,
} from "./red-calles";
import { elegirPonderado, siguiente } from "../motor/rng";

export type Franja = "manana" | "tarde" | "noche" | "madrugada";

export interface Agente {
  id: string;
  tipo: "persona" | "coche";
  perfil?: string;
  zona: string | null;
  estado: "andando" | "parado";
  /** Polilínea en metros (mismo sistema que Grafo.nodos[i].xy). No se muta: cada ruta nueva es un array nuevo. */
  ruta: XY[];
  /** Índice del tramo actual: va de ruta[tramo] a ruta[tramo + 1]. */
  tramo: number;
  /** Metros recorridos dentro del tramo actual. */
  enTramo: number;
  velocidadBase: number;
  velocidad: number;
  espera: number;
  /** Desplazamiento lateral en metros respecto al eje de la calle. Positivo = derecha del sentido de marcha. */
  lado: number;
  lider?: string;
  /** Nombre de la plaza o parque de destino, o "calle". */
  destino?: string;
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
const INTENTOS_COCHE = 8;
const MAX_EXPANSIONES_PERSONA = 6000;
const MAX_EXPANSIONES_COCHE = 30000;
const COCHE_MIN = 800; // m
const COCHE_MAX = 3000; // m
const COCHE_OBJETIVO = 1900; // m, si ninguna ruta cae en el rango se toma la más cercana a este valor
const VEL_COCHE: [number, number] = [8.3, 13.9]; // m/s (30-50 km/h)
const LADO_COCHE = 1.8; // m, carril derecho
const VEL_MAX_PERSONA = 2.3; // m/s, salvo P7 (bici/patinete)
const VEL_CORRER = 2.2; // m/s, niños (P10) cuando corren
const ESPERA_SIN_RUTA = 10; // s, si no encuentra destino espera y vuelve a probar
const SEPARACION_GRUPO = 1.2; // m, separación lateral extra del seguidor
const DETRAS_GRUPO = 1; // m, el seguidor va un metro por detrás del líder
const LADO_CELDA = 80; // m: tamaño de celda del índice espacial de nodos
const RADIO_LUGAR = 80; // m: un nodo de zona cerca de una plaza o parque la sitúa en esa zona
const ESTRECHA = new Set(["familia", "amistad"]);
const MAJOR = new Set(["trunk", "primary", "secondary", "tertiary"]);

const RANGO_ESPERA: Record<Categoria, [number, number]> = {
  plaza: [60, 300],
  parque: [120, 600],
  calle: [5, 40],
};

type Categoria = "plaza" | "parque" | "calle";

// ---------- Índices por grafo y por mundo (cacheados; no cambian la forma de Grafo ni de Mundo) ----------

interface Destino {
  nombre: string;
  nodo: number;
}

interface BaseGrafo {
  /** Ids del componente principal. */
  principal: Set<number>;
  /** Nodos del componente principal con alguna arista de vía trunk/primary/secondary/tertiary. */
  mayores: number[];
  /** Nodos del componente principal con zona, por zona. */
  nodosPorZona: Map<string, number[]>;
  /** Nodos del componente principal por celda de LADO_CELDA metros. */
  celdas: Map<string, number[]>;
}

interface LugaresMundo {
  plazas: Map<string, Destino[]>;
  parques: Map<string, Destino[]>;
  nombresPlaza: Set<string>;
  nombresParque: Set<string>;
}

const basesPorGrafo = new WeakMap<Grafo, BaseGrafo>();
const lugaresPorMundo = new WeakMap<Mundo, LugaresMundo>();
const LUGARES_VACIOS: LugaresMundo = {
  plazas: new Map(),
  parques: new Map(),
  nombresPlaza: new Set(),
  nombresParque: new Set(),
};

function claveCelda(x: number, y: number): string {
  return `${Math.floor(x / LADO_CELDA)},${Math.floor(y / LADO_CELDA)}`;
}

function distancia(a: XY, b: XY): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

function baseDe(g: Grafo): BaseGrafo {
  const previa = basesPorGrafo.get(g);
  if (previa) return previa;
  const principal = componentePrincipal(g);
  const mayores: number[] = [];
  const nodosPorZona = new Map<string, number[]>();
  const celdas = new Map<string, number[]>();
  for (const id of principal) {
    const nodo = g.nodos[id];
    if (nodo.vecinos.some((a) => MAJOR.has(a.tipo))) mayores.push(id);
    if (nodo.zona !== null) añadirA(nodosPorZona, nodo.zona, id);
    añadirA(celdas, claveCelda(nodo.xy[0], nodo.xy[1]), id);
  }
  const base: BaseGrafo = { principal, mayores, nodosPorZona, celdas };
  basesPorGrafo.set(g, base);
  return base;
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

function esMayor(tipo: string): boolean {
  return MAJOR.has(tipo);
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

function asignarRuta(a: Agente, ids: number[], g: Grafo): void {
  a.ruta = rutaAPolilinea(g, ids);
  a.tramo = 0;
  a.enTramo = 0;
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

/** Retrocede `d` metros por la ruta desde (tramo, enTramo). */
function retroceder(ruta: XY[], tramo: number, enTramo: number, d: number): { tramo: number; enTramo: number } {
  let t = tramo;
  let e = enTramo;
  let r = d;
  while (r > 0) {
    if (e >= r) {
      e -= r;
      break;
    }
    r -= e;
    if (t === 0) {
      e = 0;
      break;
    }
    t -= 1;
    e = longitudSeg(ruta, t);
  }
  return { tramo: t, enTramo: e };
}

/** Nodo del grafo en el último punto de la ruta del agente. */
function nodoAlFinal(a: Agente, g: Grafo, base: BaseGrafo): number {
  const pt = a.ruta[a.ruta.length - 1];
  const cerca = nodosCerca(base, g, pt, 1);
  if (cerca.length > 0) return cerca[0];
  return nodoMasCercano(g, aLonLat(g.origen, pt));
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

/**
 * Elige un destino dentro de la zona del agente (plaza peso 3, parque peso 2, nodo cualquiera peso 1)
 * y le asigna la ruta. Si la ruta pasa de 1500 m prueba otro destino (máx 5 intentos).
 * Devuelve false si no encuentra ninguna ruta: el agente se queda donde está.
 */
function nuevaRutaPersona(
  a: Agente,
  m: Mundo,
  g: Grafo,
  base: BaseGrafo,
  lug: LugaresMundo,
  origen: number,
): boolean {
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
    return false;
  }
  asignarRuta(a, r.ids, g);
  a.destino = r.nombre;
  return true;
}

/**
 * Ruta de coche: solo por vías trunk/primary/secondary/tertiary, entre 800 y 3000 m.
 * Los destinos se buscan a 800-3000 m en línea recta (la ruta por calles es más larga que esa distancia).
 * Nunca se acepta una ruta de más de 3000 m: si no hay ninguna, la ruta queda en el propio punto.
 */
function nuevaRutaCoche(a: Agente, m: Mundo, g: Grafo, base: BaseGrafo, origen: number): boolean {
  const xyOrigen = g.nodos[origen].xy;
  const candidatos = base.mayores.filter((id) => {
    const d = distancia(xyOrigen, g.nodos[id].xy);
    return d >= COCHE_MIN && d <= COCHE_MAX;
  });
  const grupo = candidatos.length > 0 ? candidatos : base.mayores;
  let enRango: Ruta | null = null;
  let cercana: Ruta | null = null;
  for (let intento = 0; intento < INTENTOS_COCHE; intento++) {
    const destino = grupo[indiceAzar(m, grupo.length)];
    if (destino === origen) continue;
    const ids = rutaMasCorta(g, origen, destino, { permitir: esMayor, maxNodos: MAX_EXPANSIONES_COCHE });
    if (ids === null) continue;
    const ruta: Ruta = { ids, largo: longitudIds(g, ids), nombre: "calle" };
    if (ruta.largo >= COCHE_MIN && ruta.largo <= COCHE_MAX) {
      enRango = ruta;
      break;
    }
    if (ruta.largo <= COCHE_MAX && (cercana === null || Math.abs(ruta.largo - COCHE_OBJETIVO) < Math.abs(cercana.largo - COCHE_OBJETIVO))) {
      cercana = ruta;
    }
  }
  const r = enRango ?? cercana;
  if (r === null) {
    asignarRuta(a, [origen], g);
    a.destino = "calle";
    return false;
  }
  asignarRuta(a, r.ids, g);
  a.destino = "calle";
  return true;
}

// ---------- Creación ----------

function crearPersona(
  v: VecinoMin,
  zona: string,
  animo: number,
  m: Mundo,
  g: Grafo,
  base: BaseGrafo,
  lug: LugaresMundo,
): Agente {
  const [lo, hi] = rangoVelocidad(v.perfil, v.edad);
  const velBase = uniforme(m, lo, hi) * factorAnimo(animo);
  const lado = (azar(m) < 0.5 ? -1 : 1) * uniforme(m, 2.5, 4.5);
  const a: Agente = {
    id: v.id,
    tipo: "persona",
    perfil: v.perfil,
    zona,
    estado: "andando",
    ruta: [],
    tramo: 0,
    enTramo: 0,
    velocidadBase: velBase,
    velocidad: velBase,
    espera: 0,
    lado,
    destino: "calle",
  };
  const nodos = base.nodosPorZona.get(zona) ?? [];
  const origen = nodos[indiceAzar(m, nodos.length)];
  if (!nuevaRutaPersona(a, m, g, base, lug, origen)) {
    a.estado = "parado";
    a.velocidad = 0;
    a.espera = ESPERA_SIN_RUTA;
    return a;
  }
  colocarEnRuta(a, m);
  if (azar(m) < 0.2) {
    // Algunos ya están parados al empezar: en el destino, con parte de la espera pendiente.
    ponerAlFinal(a);
    a.estado = "parado";
    a.velocidad = 0;
    const [, hiEspera] = RANGO_ESPERA[categoriaDe(a, lug)];
    a.espera = uniforme(m, 0, hiEspera);
  }
  return a;
}

/** Seguidor de un grupo: no tiene ruta propia; va con el líder, 1 m por detrás y 1.2 m más hacia el centro. */
function crearSeguidor(v: VecinoMin, zona: string, lider: Agente): Agente {
  const r = retroceder(lider.ruta, lider.tramo, lider.enTramo, DETRAS_GRUPO);
  return {
    id: v.id,
    tipo: "persona",
    perfil: v.perfil,
    zona,
    estado: lider.estado,
    ruta: lider.ruta,
    tramo: r.tramo,
    enTramo: r.enTramo,
    velocidadBase: lider.velocidadBase,
    velocidad: lider.velocidad,
    espera: lider.espera,
    lado: lider.lado - Math.sign(lider.lado) * SEPARACION_GRUPO,
    lider: lider.id,
    destino: lider.destino,
  };
}

function crearCoche(i: number, m: Mundo, g: Grafo, base: BaseGrafo): Agente {
  const a: Agente = {
    id: `COCHE-${i + 1}`,
    tipo: "coche",
    zona: null,
    estado: "andando",
    ruta: [],
    tramo: 0,
    enTramo: 0,
    velocidadBase: uniforme(m, VEL_COCHE[0], VEL_COCHE[1]),
    velocidad: 0,
    espera: 0,
    lado: LADO_COCHE,
    destino: "calle",
  };
  const origen = base.mayores[indiceAzar(m, base.mayores.length)];
  nuevaRutaCoche(a, m, g, base, origen);
  colocarEnRuta(a, m);
  a.velocidad = a.velocidadBase;
  return a;
}

/**
 * Crea el mundo. Sale una persona por vecino con rutina en la franja y zona con nodos en el grafo;
 * de madrugada como mucho 1 de cada 5, de noche 2 de cada 3 (elegidos con el RNG).
 * Los coches son la mitad de noche y un cuarto de madrugada.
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
      m.agentes.push(crearSeguidor(vecino, zona, grupo.agente));
      continue;
    }
    const agente = crearPersona(vecino, zona, p.animos[vecino.id] ?? 50, m, g, base, lug);
    m.agentes.push(agente);
    lideres.push({ agente, vecino });
  }

  const nCoches =
    p.franja === "madrugada"
      ? Math.floor(p.coches / 4)
      : p.franja === "noche"
        ? Math.floor(p.coches / 2)
        : p.coches;
  if (base.mayores.length > 0) {
    for (let i = 0; i < nCoches; i++) m.agentes.push(crearCoche(i, m, g, base));
  }
  return m;
}

// ---------- Movimiento ----------

/** Velocidad objetivo del agente en este instante (m/s). */
function objetivoVelocidad(a: Agente, reloj: number): number {
  const [fase1, fase2] = fases(a.id);
  const variacion = 1 + 0.06 * Math.sin(reloj / 7 + fase1) + 0.03 * Math.sin(reloj / 2.3 + fase2);
  let obj: number;
  if (a.tipo === "coche") {
    obj = Math.min(VEL_COCHE[1], Math.max(VEL_COCHE[0], a.velocidadBase * variacion));
  } else if (a.perfil === "P7") {
    obj = a.velocidadBase * variacion;
  } else if (a.perfil === "P10" && estaCorriendo(a.id, reloj)) {
    obj = Math.min(VEL_MAX_PERSONA, VEL_CORRER * variacion);
  } else {
    obj = Math.min(VEL_MAX_PERSONA, a.velocidadBase * variacion);
  }
  if (girarPronto(a)) obj *= FRENADA;
  return obj;
}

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

function llegada(a: Agente, m: Mundo, g: Grafo, base: BaseGrafo, lug: LugaresMundo): void {
  if (a.tipo === "coche") {
    nuevaRutaCoche(a, m, g, base, nodoAlFinal(a, g, base));
    return;
  }
  a.estado = "parado";
  const [lo, hi] = RANGO_ESPERA[categoriaDe(a, lug)];
  a.espera = uniforme(m, lo, hi);
}

function avanzar(a: Agente, m: Mundo, g: Grafo, base: BaseGrafo, lug: LugaresMundo, h: number): void {
  if (a.estado === "parado") {
    a.velocidad -= a.velocidad * (1 - Math.pow(1 - ACELERACION, h));
    a.espera -= h;
    if (a.espera > 0) return;
    a.espera = 0;
    if (!nuevaRutaPersona(a, m, g, base, lug, nodoAlFinal(a, g, base))) {
      a.estado = "parado";
      a.espera = ESPERA_SIN_RUTA;
      return;
    }
    a.estado = "andando";
    return;
  }

  const obj = objetivoVelocidad(a, m.reloj);
  a.velocidad += (obj - a.velocidad) * (1 - Math.pow(1 - ACELERACION, h));
  let d = a.velocidad * h;
  while (d > 0) {
    if (a.ruta.length < 2) {
      llegada(a, m, g, base, lug);
      return;
    }
    const ultimo = a.ruta.length - 2;
    const L = longitudSeg(a.ruta, a.tramo);
    const resto = L - a.enTramo;
    if (d < resto) {
      a.enTramo += d;
      return;
    }
    d -= resto;
    if (a.tramo >= ultimo) {
      a.enTramo = L;
      llegada(a, m, g, base, lug);
      return;
    }
    a.tramo += 1;
    a.enTramo = 0;
  }
}

/** El seguidor copia el estado del líder y se queda 1 m por detrás en la misma ruta. */
function sincronizarSeguidor(a: Agente, lider: Agente): void {
  a.ruta = lider.ruta;
  a.estado = lider.estado;
  a.velocidad = lider.velocidad;
  a.espera = lider.espera;
  a.destino = lider.destino;
  const r = retroceder(lider.ruta, lider.tramo, lider.enTramo, DETRAS_GRUPO);
  a.tramo = r.tramo;
  a.enTramo = r.enTramo;
}

/**
 * Avanza el mundo `dt` segundos simulados (subdividido en pasos de 1 s o menos).
 * Muta `m` y lo devuelve. Usar el Mundo que devolvió crearMundo: las plazas y parques viven con él.
 */
export function pasoMundo(m: Mundo, g: Grafo, dt: number): Mundo {
  if (!(dt > 0)) return m;
  const base = baseDe(g);
  const lug = lugaresPorMundo.get(m) ?? LUGARES_VACIOS;
  const pasos = Math.ceil(dt);
  const h = dt / pasos;
  for (let s = 0; s < pasos; s++) {
    m.reloj += h;
    for (const a of m.agentes) {
      if (a.lider === undefined) avanzar(a, m, g, base, lug, h);
    }
    const porId = new Map<string, Agente>();
    for (const a of m.agentes) porId.set(a.id, a);
    for (const a of m.agentes) {
      if (a.lider === undefined) continue;
      const lider = porId.get(a.lider);
      if (lider !== undefined) sincronizarSeguidor(a, lider);
    }
  }
  return m;
}

/**
 * Posición del agente: [lon, lat], rumbo en radianes (0 = este, positivo hacia el norte) y si está parado.
 * El desplazamiento lateral se aplica perpendicular al tramo actual.
 */
export function posicionAgente(a: Agente, g: Grafo): { p: [number, number]; rumbo: number; parado: boolean } {
  const ruta = a.ruta;
  let x = 0;
  let y = 0;
  let ux = 1;
  let uy = 0;
  if (ruta.length === 1) {
    [x, y] = ruta[0];
  } else if (ruta.length > 1) {
    const t = Math.min(a.tramo, ruta.length - 2);
    const p0 = ruta[t];
    const p1 = ruta[t + 1];
    const L = distancia(p0, p1);
    const f = L > 0 ? Math.min(1, a.enTramo / L) : 0;
    x = p0[0] + (p1[0] - p0[0]) * f;
    y = p0[1] + (p1[1] - p0[1]) * f;
    if (L > 0) {
      ux = (p1[0] - p0[0]) / L;
      uy = (p1[1] - p0[1]) / L;
    }
  }
  // Perpendicular a la derecha del sentido de marcha: (uy, -ux). Con lado > 0 el agente va a la derecha.
  const px = x + a.lado * uy;
  const py = y - a.lado * ux;
  return {
    p: aLonLat(g.origen, [px, py]),
    rumbo: Math.atan2(uy, ux),
    parado: a.estado === "parado",
  };
}
