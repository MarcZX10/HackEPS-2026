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
  nodoMasCercano,
  rutaAPolilinea,
  rutaMasCorta,
  claveCeldaNum,
  type Arista,
  type Grafo,
  type XY,
} from "./red-calles";
import { elegirPonderado, siguiente } from "../motor/rng";
import { DATOS } from "@/motor";
import { datosEn, porId } from "@/i18n/datos";
import { idiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { calle } from "@/i18n/textos/calle";
import { nombreZona as nombreZonaIdioma } from "@/lib/consells";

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
  modo: "paseo" | "reparto" | "transito";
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
  /** Nodo del grafo al que vuelve al terminar el paseo (o al que llega al caminar, en "transito"). */
  nodo: number;
  /** Solo en "transito": la ruta que toma al llegar al nodo, calculada desde donde estaba cuando cambió el contexto. */
  pendiente?: RutaPendiente;
  /** true en el paseo del corrillo del foco: se mueve muy despacio y para largo rato. */
  corrillo?: boolean;
}

/** Ruta nueva guardada mientras la persona camina hasta el nodo de salida (sin teletransportarla). */
export interface RutaPendiente {
  ruta: XY[];
  tipos: string[];
  nodoFinal: number;
  destino?: string;
  motivo?: string;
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
  /** Ánimo con el que se calculó velocidadBase (para reajustarla sin rehacer el mundo). */
  animo?: number;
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
  /** Por qué hace lo que hace (se muestra en el tooltip), p. ej. «Se van a Noguerola tras la sanción». */
  motivo?: string;
  /** Personas: corrillo del foco ("corrillo"), corrillo mixto tras una mediación ("mixto") o gente que va a usar la mejora ("uso"). */
  grupo?: string;
}

export interface Mundo {
  agentes: Agente[];
  /** Segundos simulados. */
  reloj: number;
  /** Estado del RNG (mulberry32). */
  rng: number;
  /** Franja con la que se creó (de noche se evita lo que no es seguro). */
  franja?: Franja;
  /** Contexto de calle vigente (ver ContextoCalle y actualizarContexto). */
  contexto?: ContextoCalle;
  /** Nombre de cada vecino (id → nombre), para el resumen de la calle. */
  nombres?: Record<string, string>;
}

/** Lo que la simulación necesita de cada vecino (un Vecino de src/motor/tipos.ts lo cumple). */
export interface VecinoMin {
  id: string;
  /** Nombre para el resumen de la calle (opcional; un Vecino de tipos.ts lo cumple). */
  nombre?: string;
  edad: number;
  perfil: string;
  zona_casa: string;
  rutina: { franja: Franja; zona: string; lugar: string; actividad: string }[];
  relaciones: { con: string; tipo: string; intensidad: number }[];
}

/**
 * Lo que pasa en la calle, tal como lo decide quien juega. Se pasa a crearMundo (`contexto`) o a
 * actualizarContexto. Los indicadores van de 0 a 100 (docs/datos/indicadores.json). Las claves de
 * `zonas`, `vecindad` y `reaccion.zona` son ids de consell (Z01…Z15); los efectos, ids de perfil (P1…P17).
 */
export interface ContextoCalle {
  /** Indicadores por consell: zonas.Z01.seguridad_noche = 31. */
  zonas: Record<string, Record<string, number>>;
  /** Consells vecinos de cada consell (docs/datos/mapa/vecindad.json). */
  vecindad: Record<string, string[]>;
  /** Nombre que se muestra de cada consell en el resumen (si falta, se usa el id). */
  nombres?: Record<string, string>;
  /** Situación abierta: acude a la plaza del consell la gente de estos perfiles. `punto` en [lon, lat]. */
  foco?: { zona: string; titulo: string; perfiles: string[]; punto?: [number, number] };
  /**
   * Decisión tomada en el foco. Su efecto se nota ~15 min simulados desde `desde` (reloj del mundo) y luego se diluye.
   * `destino` es el consell al que se va el problema, el que anotó el motor en esa sanción (ver destinoSancion en
   * lib/consells.ts). Sin `destino`, una sanción no dispersa a nadie.
   */
  reaccion?: { zona: string; tipo: string; efectos: Record<string, number>; desde: number; destino?: string };
  /** Desplazamientos recientes: 2-3 jóvenes del consell `desde` pasan la franja en una plaza de `a`. */
  desplazamientos?: { desde: string; a: string }[];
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

// Contexto de calle (ver ContextoCalle y actualizarContexto).
const FOCO_RADIO: [number, number] = [6, 12]; // m: radio del corrillo alrededor del foco
const FOCO_VEL: [number, number] = [0.15, 0.3]; // m/s dentro del corrillo: muy lento
const FOCO_PERMANENCIA: [number, number] = [240, 600]; // s que dura el corrillo
const FOCO_PAUSA: [number, number] = [30, 90]; // s parado dentro del corrillo entre paseos
const FOCO_VECINOS_EXTRA = 4; // como mucho, de consells vecinos
const PROB_VOLVER_FOCO = 0.7; // al acabar un corrillo, probabilidad de volver al foco en la ruta siguiente
const VENTANA_REACCION = 900; // s simulados con el efecto completo
const DILUCION_REACCION = 900; // s después: el efecto baja hasta cero
const RADIO_NO_INTERVENIR = 150; // m alrededor del foco que evitan los afectados
const PERFILES_EVITAN_NOCHE = new Set(["P4", "P5", "P6", "P10"]);
const PERFILES_RUIDO_NOCHE = new Set(["P1", "P5"]);
const SEGURIDAD_NOCHE_MIN = 40;
const RUIDO_NOCHE_MAX = 65;
const LIMPIEZA_MIN = 35;
const ACTIVIDAD_ALTA = 65;
const CONVIVENCIA_ALTA = 60;
const MAX_EVITADAS_RUTA = 2; // nodos de una zona evitada que tolera una ruta (los del punto de salida)
const PERFILES_JOVENES = new Set(["P2", "P13"]);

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
  celdas: Map<number, number[]>;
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
/** Foco ya resuelto (punto en metros, nodo de la red y nombre de la plaza) por mundo. */
interface FocoResuelto {
  zona: string;
  titulo: string;
  perfiles: Set<string>;
  xy: XY;
  nodo: number;
  nombre: string;
}
const focoPorMundo = new WeakMap<Mundo, FocoResuelto>();
const LUGARES_VACIOS: LugaresMundo = {
  plazas: new Map(),
  parques: new Map(),
  nombresPlaza: new Set(),
  nombresParque: new Set(),
};

// ---------- Celdas, lugares de plazas y parques, y utilidades ----------

function claveCelda(x: number, y: number): number {
  return claveCeldaNum(Math.floor(x / LADO_CELDA), Math.floor(y / LADO_CELDA));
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
      const ids = base.celdas.get(claveCeldaNum(cx + dx, cy + dy));
      if (ids === undefined) continue;
      for (const id of ids) {
        if (distancia(xy, g.nodos[id].xy) <= r) salida.push(id);
      }
    }
  }
  return salida;
}

type ListaPlazas = { n: string; c: [number, number] }[];
type ListaParques = { n?: string; c: [number, number][] }[];
const SIN_PARQUES: ListaParques = [];
/** Los lugares solo dependen del grafo y de las listas (que no cambian): se calculan una vez por combinación. */
const cacheLugares = new WeakMap<Grafo, WeakMap<ListaPlazas, WeakMap<ListaParques, LugaresMundo>>>();
function construirLugares(g: Grafo, base: BaseGrafo, plazas: ListaPlazas, parques: ListaParques): LugaresMundo {
  let porPlazas = cacheLugares.get(g);
  if (!porPlazas) cacheLugares.set(g, (porPlazas = new WeakMap()));
  let porParques = porPlazas.get(plazas);
  if (!porParques) porPlazas.set(plazas, (porParques = new WeakMap()));
  let lug = porParques.get(parques);
  if (!lug) porParques.set(parques, (lug = calcularLugares(g, base, plazas, parques)));
  return lug;
}

/** Asocia plazas y parques a las zonas con nodos del componente principal cerca. */
function calcularLugares(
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
  const celdas = new Map<number, number[]>();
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

/** Opciones de una ruta nueva de persona: destino fijo (dispersión, desplazamiento), ir al foco o no acercarse a él. */
interface OpcionesRuta {
  /** Consell de destino fijo. */
  zona?: string;
  /** Solo plazas, si la zona tiene alguna. */
  categoria?: "plaza";
  /** Va al foco. Si no hay camino corto, deja el grupo y vuelve a su rutina. */
  alFoco?: boolean;
  /** Motivo que se guarda en el agente (sustituye al automático). */
  motivo?: string;
  /** No elige destinos a menos de RADIO_NO_INTERVENIR de este punto (en metros). */
  lejosDe?: XY;
}

/**
 * Elige un destino dentro de la zona del agente (plaza peso 3, parque peso 2, nodo cualquiera peso 1)
 * y le asigna la ruta. Si la ruta pasa de 1500 m prueba otro destino (máx 5 intentos).
 * Con contexto: el corrillo del foco va al foco; de noche, quien evita una zona elige destinos de otras;
 * y los afectados por «no intervenir» no van a menos de 150 m del foco.
 * Devuelve false si no encuentra ninguna ruta: el agente se queda donde está.
 */
function nuevaRutaPersona(a: Agente, ctx: Ctx, origen: number, opciones: OpcionesRuta = {}): boolean {
  const { m, g, base, lug } = ctx;
  const foco = focoPorMundo.get(m);
  a.motivo = undefined;
  if (foco !== undefined && esGrupoFoco(a)) {
    const insiste = opciones.alFoco === true || (a.grupo !== "uso" && azar(m) < PROB_VOLVER_FOCO);
    if (insiste) {
      if (rutaAFoco(a, ctx, origen, foco, motivoFoco(a, foco))) return true;
      a.grupo = undefined; // no hay camino corto al foco: vuelve a su rutina
    }
  }

  const zonaBase = a.zona ?? "";
  let zonas: string[];
  if (opciones.zona !== undefined) zonas = [opciones.zona];
  else if (zonaEvitada(a, m, zonaBase)) {
    zonas = (m.contexto?.vecindad[zonaBase] ?? []).filter((z) => base.nodosPorZona.has(z) && !zonaEvitada(a, m, z));
  } else zonas = [zonaBase];
  if (zonas.length === 0) return sinRuta(a, origen, g);

  const zona = zonas.length === 1 ? zonas[0] : zonas[indiceAzar(m, zonas.length)];
  const plazas = lug.plazas.get(zona) ?? [];
  const parques = lug.parques.get(zona) ?? [];
  const nodos = base.nodosPorZona.get(zona) ?? [];
  const rx = intensidadReaccion(m);
  const realce = rx !== null && rx.r.tipo === "infraestructura" && rx.r.zona === zona ? 1 + 0.8 * rx.f : 1;
  const lejos = opciones.lejosDe ?? noIntervenirDe(a, m);
  let mejor: { ruta: Ruta; evitadas: number } | null = null;
  let mascorta: Ruta | null = null;

  for (let intento = 0; intento < INTENTOS_DESTINO; intento++) {
    const soloPlaza = opciones.categoria === "plaza" && plazas.length > 0;
    const pesos = soloPlaza
      ? [3, 0, 0]
      : [plazas.length > 0 ? 3 * realce : 0, parques.length > 0 ? 2 : 0, nodos.length > 0 ? 1 : 0];
    const [cat, nuevoRng] = elegirPonderado(pesos, m.rng);
    m.rng = nuevoRng;
    if (cat < 0) break;

    let destino: Destino;
    if (cat === 0) destino = plazas[indiceAzar(m, plazas.length)];
    else if (cat === 1) destino = parques[indiceAzar(m, parques.length)];
    else destino = { nombre: "calle", nodo: nodos[indiceAzar(m, nodos.length)] };
    if (destino.nodo === origen) continue;
    if (lejos !== undefined && distancia(g.nodos[destino.nodo].xy, lejos) <= RADIO_NO_INTERVENIR) continue;

    const ids = rutaMasCorta(g, origen, destino.nodo, { permitir: sinTrunk, maxNodos: MAX_EXPANSIONES_PERSONA });
    if (ids === null) continue;
    const ruta: Ruta = { ids, largo: longitudIds(g, ids), nombre: destino.nombre };
    if (ruta.largo > DISTANCIA_MAX_PASEO) {
      if (mascorta === null || ruta.largo < mascorta.largo) mascorta = ruta;
      continue;
    }
    // Entre las rutas válidas, la que menos pasa por zonas que evita (de noche).
    const evitadas = esNoche(m) ? ids.filter((id) => zonaEvitadaNodo(a, m, g, id)).length : 0;
    if (mejor === null || evitadas < mejor.evitadas) mejor = { ruta, evitadas };
    if (evitadas <= MAX_EVITADAS_RUTA) break;
  }
  const r = mejor?.ruta ?? mascorta;
  if (r === null) return sinRuta(a, origen, g);
  asignarRuta(a, r.ids, g, sinTrunk);
  a.destino = r.nombre;
  ajustarLateral(a); // la acera de la calle nueva, no la de la anterior
  if (opciones.motivo !== undefined) a.motivo = opciones.motivo;
  else if (opciones.zona === undefined && zona !== zonaBase) a.motivo = `Evita ${zonaBase} de noche`;
  else if (lejos !== undefined) a.motivo = "Evitan la plaza";
  return true;
}

/** Sin ruta: se queda en el nodo de origen, en la calle. */
function sinRuta(a: Agente, origen: number, g: Grafo): boolean {
  asignarRuta(a, [origen], g);
  a.destino = "calle";
  ajustarLateral(a);
  return false;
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

function crearPersona(v: VecinoMin, zona: string, animo: number, ctx: Ctx, corrillo = false): Agente {
  const { m, base } = ctx;
  const [lo, hi] = rangoVelocidad(v.perfil, v.edad);
  const a = agenteBase(v.id, "persona", zona, uniforme(m, lo, hi) * factorAnimo(animo));
  a.perfil = v.perfil;
  a.animo = animo;
  if (corrillo) a.grupo = "corrillo";
  const nodos = base.nodosPorZona.get(zona) ?? [];
  const origen = nodos[indiceAzar(m, nodos.length)];
  if (!nuevaRutaPersona(a, ctx, origen, corrillo ? { alFoco: true } : {})) {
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
  /** Situación, reacciones y evitación de la calle (opcional: sin él, la simulación es la de siempre). */
  contexto?: ContextoCalle;
}): Mundo {
  const g = p.grafo;
  const base = baseDe(g);
  const m: Mundo = { agentes: [], reloj: 0, rng: p.semilla, franja: p.franja };
  const nombres: Record<string, string> = {};
  for (const v of p.vecinos) if (v.nombre !== undefined) nombres[v.id] = v.nombre;
  if (Object.keys(nombres).length > 0) m.nombres = nombres;
  const lug = construirLugares(g, base, p.plazas, p.parques);
  lugaresPorMundo.set(m, lug);
  if (p.contexto !== undefined) {
    m.contexto = p.contexto;
    if (p.contexto.foco !== undefined) focoPorMundo.set(m, resolverFoco(g, p.plazas, p.contexto.foco, p.contexto.nombres));
  }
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

  // Con situación abierta, quien acude al foco empieza yendo hacia él.
  const foco = focoPorMundo.get(m);
  const alFoco =
    foco !== undefined
      ? elegirCorrillo(salen.map((s) => ({ id: s.vecino.id, zona: s.zona, perfil: s.vecino.perfil })), foco, m)
      : new Set<string>();

  const lideres: { agente: Agente; vecino: VecinoMin }[] = [];
  for (const { vecino, zona } of salen) {
    const grupo = lideres.find((l) => l.agente.zona === zona && estrecha(l.vecino, vecino));
    if (grupo !== undefined) {
      añadirAgente(ctx, crearSeguidor(vecino, zona, grupo.agente));
      continue;
    }
    const agente = crearPersona(vecino, zona, p.animos[vecino.id] ?? 50, ctx, alFoco.has(vecino.id));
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


// ---------- Contexto de calle: indicadores, foco, reacción y redirección ----------

function esNoche(m: Mundo): boolean {
  return m.franja === "noche" || m.franja === "madrugada";
}

/** Indicador (0-100) de un consell; `defecto` si no hay contexto. Con el defecto no se activa ningún efecto. */
function indicador(m: Mundo, zona: string | null, nombre: string, defecto = 50): number {
  if (zona === null) return defecto;
  return m.contexto?.zonas[zona]?.[nombre] ?? defecto;
}

/** De noche, los perfiles que evitan la zona no van a consells con seguridad_noche por debajo de 40. */
function zonaEvitada(a: Agente, m: Mundo, zona: string): boolean {
  return esNoche(m) && PERFILES_EVITAN_NOCHE.has(a.perfil ?? "") && indicador(m, zona, "seguridad_noche") < SEGURIDAD_NOCHE_MIN;
}

function zonaEvitadaNodo(a: Agente, m: Mundo, g: Grafo, id: number): boolean {
  const zona = g.nodos[id].zona;
  return zona !== null && zonaEvitada(a, m, zona);
}

/** Intensidad de la reacción: 1 durante la ventana de 15 min simulados, luego baja a 0. Null si no hay efecto. */
function intensidadReaccion(m: Mundo): { r: NonNullable<ContextoCalle["reaccion"]>; f: number } | null {
  const r = m.contexto?.reaccion;
  if (r === undefined) return null;
  const t = m.reloj - r.desde;
  if (t < 0) return null;
  const f = t < VENTANA_REACCION ? 1 : Math.max(0, 1 - (t - VENTANA_REACCION) / DILUCION_REACCION);
  return f > 0 ? { r, f } : null;
}

/** Lleva un factor de efecto `fr` hacia el neutro (1) según la intensidad vigente `k` (0 a 1). */
function mezcla(fr: number, k: number): number {
  return 1 + (fr - 1) * k;
}

/** Con «no intervenir», el vecino con efecto negativo en la zona evita el foco: devuelve el punto que evita. */
function noIntervenirDe(a: Agente, m: Mundo): XY | undefined {
  const rx = intensidadReaccion(m);
  const foco = focoPorMundo.get(m);
  if (rx === null || foco === undefined || rx.r.tipo !== "no_intervenir" || rx.r.zona !== a.zona) return undefined;
  return (rx.r.efectos[a.perfil ?? ""] ?? 0) < 0 ? foco.xy : undefined;
}

function esGrupoFoco(a: Agente): boolean {
  return a.grupo === "corrillo" || a.grupo === "mixto" || a.grupo === "uso";
}

function motivoFoco(a: Agente, foco: FocoResuelto): string {
  if (a.grupo === "mixto") return "Hablando en la mediación";
  if (a.grupo === "uso") return "Estrenan la mejora";
  return `Por la situación: ${foco.titulo}`;
}

function centroide(xs: XY[]): XY {
  let sx = 0;
  let sy = 0;
  for (const p of xs) {
    sx += p[0];
    sy += p[1];
  }
  return [sx / xs.length, sy / xs.length];
}

/** Ruta de la persona hacia el nodo del foco. False si no hay camino corto (1500 m). */
function rutaAFoco(a: Agente, ctx: Ctx, origen: number, foco: FocoResuelto, motivo: string): boolean {
  const { g } = ctx;
  if (origen === foco.nodo) {
    asignarRuta(a, [origen], g);
  } else {
    const ids = rutaMasCorta(g, origen, foco.nodo, { permitir: sinTrunk, maxNodos: MAX_EXPANSIONES_PERSONA });
    if (ids === null || longitudIds(g, ids) > DISTANCIA_MAX_PASEO) return false;
    asignarRuta(a, ids, g, sinTrunk);
  }
  a.destino = foco.nombre;
  a.motivo = motivo;
  ajustarLateral(a);
  return true;
}

/** Nodo de la red (componente principal) más cercano a un punto en metros; -1 si no hay ninguno. */
function nodoCercanoXY(ctx: Ctx, xy: XY): number {
  return nodoMasCercano(ctx.g, aLonLat(ctx.g.origen, xy), (n) => ctx.base.principal.has(n.id));
}

/**
 * Cambia el destino de una persona DESDE DONDE ESTÁ, sin teletransportarla: la ruta nueva se calcula desde
 * el nodo más cercano y queda pendiente; la persona camina hasta ese nodo (modo "transito") y la toma allí.
 * Devuelve false si no hay ruta: la persona sigue como estaba.
 */
function redirigir(a: Agente, ctx: Ctx, opciones: OpcionesRuta): boolean {
  if (a.tipo !== "persona" || a.enCoche || a.lider !== undefined) return false;
  const xy: XY = xyDe(a);
  const origen = nodoCercanoXY(ctx, xy);
  if (origen < 0) return false;
  const previa = {
    ruta: a.ruta,
    tipos: a.tipos,
    tramo: a.tramo,
    enTramo: a.enTramo,
    nodoFinal: a.nodoFinal,
    destino: a.destino,
    motivo: a.motivo,
    lateral: a.lateral,
    lateralObjetivo: a.lateralObjetivo,
    relojLateral: a.relojLateral,
    cruzando: a.cruzando,
  };
  const ok = nuevaRutaPersona(a, ctx, origen, opciones);
  const pendiente: RutaPendiente = { ruta: a.ruta, tipos: a.tipos, nodoFinal: a.nodoFinal, destino: a.destino, motivo: a.motivo };
  Object.assign(a, previa);
  if (!ok) return false;
  const nodo = ctx.g.nodos[origen].xy;
  a.libre = {
    modo: "transito",
    centro: [xy[0], xy[1]],
    pos: [xy[0], xy[1]],
    objetivo: [nodo[0], nodo[1]],
    vel: VEL_REPARTO,
    radio: 0,
    regresa: false,
    nodo: origen,
    pendiente,
  };
  a.estado = "paseando";
  a.motivo = pendiente.motivo; // ya se ve el motivo mientras camina hasta el nodo
  return true;
}

/**
 * Punto de la situación en una zona: la plaza de la zona más cercana a su centro (o el nodo más central de la
 * zona si no hay plazas). `punto` va en [lon, lat], igual que las plazas de calles.json.
 */
export function puntoFoco(
  g: Grafo,
  plazas: { n: string; c: [number, number] }[],
  zona: string,
): { punto: [number, number]; nombre: string } {
  const base = baseDe(g);
  const nodos = base.nodosPorZona.get(zona) ?? [];
  if (nodos.length === 0) return { punto: [g.origen[0], g.origen[1]], nombre: zona };
  const centro = centroide(nodos.map((id) => g.nodos[id].xy));
  const delZona = new Set((construirLugares(g, base, plazas, SIN_PARQUES).plazas.get(zona) ?? []).map((d) => d.nombre));
  let mejor: { punto: [number, number]; nombre: string; d: number } | null = null;
  for (const pl of plazas) {
    if (!delZona.has(pl.n)) continue;
    const d = distancia(aMetros(g.origen, pl.c), centro);
    if (mejor === null || d < mejor.d) mejor = { punto: [pl.c[0], pl.c[1]], nombre: pl.n, d };
  }
  if (mejor !== null) return { punto: mejor.punto, nombre: mejor.nombre };
  let central = nodos[0];
  let dc = Infinity;
  for (const id of nodos) {
    const d = distancia(g.nodos[id].xy, centro);
    if (d < dc) {
      dc = d;
      central = id;
    }
  }
  return { punto: aLonLat(g.origen, g.nodos[central].xy), nombre: zona };
}

function resolverFoco(
  g: Grafo,
  plazas: { n: string; c: [number, number] }[],
  foco: NonNullable<ContextoCalle["foco"]>,
  nombres?: Record<string, string>,
): FocoResuelto {
  const pf = puntoFoco(g, plazas, foco.zona);
  const xy = aMetros(g.origen, foco.punto ?? pf.punto);
  const base = baseDe(g);
  const nodo = nodoMasCercano(g, aLonLat(g.origen, xy), (n) => base.principal.has(n.id));
  // Sin plaza ni calles, puntoFoco dice el id de la zona: se usa el nombre del contexto (p. ej. L'Horta).
  const nombre = pf.nombre === foco.zona ? (nombres?.[foco.zona] ?? pf.nombre) : pf.nombre;
  return { zona: foco.zona, titulo: foco.titulo, perfiles: new Set(foco.perfiles), xy, nodo, nombre };
}

/** Quién acude al foco: quien tiene un perfil del foco en su consell, y hasta FOCO_VECINOS_EXTRA de consells vecinos. */
function elegirCorrillo(items: { id: string; zona: string; perfil: string }[], foco: FocoResuelto, m: Mundo): Set<string> {
  const elegidos = new Set<string>();
  for (const it of items) if (it.zona === foco.zona && foco.perfiles.has(it.perfil)) elegidos.add(it.id);
  const vecinas = new Set(m.contexto?.vecindad[foco.zona] ?? []);
  const extra = barajar(items.filter((it) => vecinas.has(it.zona) && foco.perfiles.has(it.perfil)), m);
  for (const it of extra.slice(0, FOCO_VECINOS_EXTRA)) elegidos.add(it.id);
  return elegidos;
}

/** Cuánto se queda la persona en el sitio (1 = lo normal): ruido y actividad de noche, y la reacción del foco. */
function factorEstancia(a: Agente, m: Mundo, lugar: "calle" | "plaza" | "parque"): number {
  const zona = a.zona ?? "";
  let f = 1;
  if (lugar === "calle") {
    if (esNoche(m) && PERFILES_RUIDO_NOCHE.has(a.perfil ?? "") && indicador(m, zona, "ruido") > RUIDO_NOCHE_MAX) f *= 0.5;
  } else if (indicador(m, zona, "actividad") > ACTIVIDAD_ALTA && indicador(m, zona, "convivencia") > CONVIVENCIA_ALTA) {
    f *= 1.4;
  }
  if (a.grupo === "mixto") f *= 1.5;
  const rx = intensidadReaccion(m);
  if (rx !== null && rx.r.zona === zona) {
    const efecto = rx.r.efectos[a.perfil ?? ""] ?? 0;
    const enCorrillo = a.grupo === "corrillo" || a.grupo === "mixto";
    if (rx.r.tipo === "sancion" && enCorrillo && efecto >= 0) f *= mezcla(0.5, rx.f);
    else if (rx.r.tipo === "infraestructura" && lugar !== "calle") f *= mezcla(1.5, rx.f);
    else if ((rx.r.tipo === "comunicacion" || rx.r.tipo === "mixta") && a.grupo === "corrillo") f *= mezcla(1.2, rx.f);
  }
  return f;
}

// ---------- Cambios de contexto: situación, reacciones y desplazamientos ----------

/** Personas que van por su cuenta (no siguen a un líder y no van en coche). */
function personasLibres(m: Mundo, pred: (a: Agente) => boolean): Agente[] {
  return m.agentes.filter((a) => a.tipo === "persona" && a.lider === undefined && !a.enCoche && pred(a));
}

/** Nombre de un consell para el texto: el del contexto, si no el de su plaza, si no su id. */
function nombreZona(c: Ctx, zona: string): string {
  return c.m.contexto?.nombres?.[zona] ?? c.lug.plazas.get(zona)?.[0]?.nombre ?? zona;
}

function efectoDe(r: NonNullable<ContextoCalle["reaccion"]>, a: Agente): number {
  return r.efectos[a.perfil ?? ""] ?? 0;
}

/** Aplica la decisión tomada en el foco: quién se dispersa, quién se une, quién usa la mejora o evita la plaza. */
function aplicarReaccion(c: Ctx, r: NonNullable<ContextoCalle["reaccion"]>, foco: FocoResuelto | undefined): void {
  if (foco === undefined) return;
  const { m } = c;
  const corrillo = personasLibres(m, (a) => a.grupo === "corrillo" || a.grupo === "mixto");
  const enZona = personasLibres(m, (a) => a.zona === r.zona && !esGrupoFoco(a));
  switch (r.tipo) {
    case "sancion": {
      // Quien tiene efecto negativo se dispersa, algo más rápido, al destino que decidió el motor (r.destino).
      // Sin destino, o sin calles en ese consell, nadie se dispersa: no se inventa un destino.
      const destino = r.destino;
      if (destino === undefined || !c.base.nodosPorZona.has(destino)) return;
      for (const a of corrillo) {
        if (efectoDe(r, a) >= 0) continue;
        a.grupo = undefined;
        a.velocidadBase *= 1.2;
        redirigir(a, c, { zona: destino, categoria: "plaza", motivo: `Se van a ${nombreZona(c, destino)} tras la sanción` });
      }
      return;
    }
    case "mediacion":
    case "participacion":
    case "educacion": {
      // El corrillo se vuelve mixto y se le unen de 2 a 4 vecinos de otros perfiles de la zona.
      for (const a of corrillo) {
        a.grupo = "mixto";
        a.motivo = "Hablando en la mediación";
      }
      const perfilesCorrillo = new Set(corrillo.map((a) => a.perfil));
      const otros = barajar(
        enZona.filter((a) => !perfilesCorrillo.has(a.perfil)),
        m,
      );
      for (const a of otros.slice(0, 2 + indiceAzar(m, 3))) {
        a.grupo = "mixto";
        redirigir(a, c, { alFoco: true });
      }
      return;
    }
    case "infraestructura": {
      // La gente de la zona usa el espacio: unos cuantos van a estrenar la mejora.
      for (const a of barajar(enZona, m).slice(0, 3)) {
        a.grupo = "uso";
        redirigir(a, c, { alFoco: true });
      }
      return;
    }
    case "no_intervenir": {
      // Quien tiene efecto negativo y iba a menos de 150 m del foco elige otro destino.
      for (const a of enZona) {
        if (efectoDe(r, a) >= 0 || a.ruta.length === 0) continue;
        const fin = a.ruta[a.ruta.length - 1];
        if (distancia(fin, foco.xy) > RADIO_NO_INTERVENIR) continue;
        redirigir(a, c, { lejosDe: foco.xy, motivo: "Evitan la plaza" });
      }
      return;
    }
    case "comunicacion":
    case "mixta": {
      // Efecto suave: una persona de otro perfil se une al corrillo.
      const otra = barajar(
        enZona.filter((a) => !foco.perfiles.has(a.perfil ?? "")),
        m,
      )[0];
      if (otra !== undefined) {
        otra.grupo = "mixto";
        redirigir(otra, c, { alFoco: true });
      }
      return;
    }
    default:
      return;
  }
}

/** Desplazamiento reciente: 2 o 3 jóvenes del consell de origen pasan la franja en una plaza del de destino. */
function aplicarDesplazamiento(c: Ctx, d: { desde: string; a: string }): void {
  const jovenes = personasLibres(c.m, (a) => a.zona === d.desde && PERFILES_JOVENES.has(a.perfil ?? "") && !esGrupoFoco(a));
  for (const a of barajar(jovenes, c.m).slice(0, 2 + indiceAzar(c.m, 2))) {
    redirigir(a, c, { zona: d.a, categoria: "plaza", motivo: `Ahora quedan en ${nombreZona(c, d.a)}` });
  }
}

/**
 * Cambia el contexto de la calle SIN teletransportar a nadie. Quien deja la situación vuelve a su rutina y
 * quien acude al foco va hacia él, pero todos caminan desde donde están hasta el nodo más cercano: la
 * posición no salta. Luego aplica la reacción y los desplazamientos. Usa el Mundo que devolvió crearMundo
 * y las mismas plazas y parques con que se creó.
 */
/**
 * Cambia el ánimo de la gente sin rehacer el mundo: cada persona reajusta su paso (y sus seguidores con ella).
 * Mucho más barato que crearMundo, que recalcula todas las rutas.
 */
export function actualizarAnimos(m: Mundo, animos: Record<string, number>): Mundo {
  const porId = new Map(m.agentes.map((a) => [a.id, a] as const));
  for (const a of m.agentes) {
    if (a.tipo !== "persona" || a.animo === undefined) continue;
    const nuevo = animos[a.id];
    if (nuevo === undefined || nuevo === a.animo) continue;
    const f = factorAnimo(nuevo) / factorAnimo(a.animo);
    a.velocidadBase *= f;
    a.animo = nuevo;
  }
  for (const a of m.agentes) {
    if (a.lider === undefined) continue;
    const lider = porId.get(a.lider);
    if (lider) a.velocidadBase = lider.velocidadBase;
  }
  return m;
}

export function actualizarContexto(
  m: Mundo,
  g: Grafo,
  ctx: ContextoCalle,
  plazas: { n: string; c: [number, number] }[],
  parques: { n?: string; c: [number, number][] }[],
): Mundo {
  const base = baseDe(g);
  lugaresPorMundo.set(m, construirLugares(g, base, plazas, parques));
  m.contexto = ctx;
  const foco = ctx.foco !== undefined ? resolverFoco(g, plazas, ctx.foco, ctx.nombres) : undefined;
  if (foco !== undefined) focoPorMundo.set(m, foco);
  else focoPorMundo.delete(m);
  const c: Ctx = {
    m,
    g,
    base,
    lug: lugaresPorMundo.get(m) ?? LUGARES_VACIOS,
    porId: new Map<string, Agente>(m.agentes.map((a): [string, Agente] => [a.id, a])),
  };

  const personas = personasLibres(m, () => true);
  const nuevos =
    foco !== undefined
      ? elegirCorrillo(personas.map((p) => ({ id: p.id, zona: p.zona ?? "", perfil: p.perfil ?? "" })), foco, m)
      : new Set<string>();
  for (const p of personas) {
    if (!esGrupoFoco(p) || nuevos.has(p.id)) continue;
    p.grupo = undefined;
    redirigir(p, c, {});
  }
  if (foco !== undefined) {
    for (const p of personas) {
      if (!nuevos.has(p.id)) continue;
      if (p.grupo !== "mixto") p.grupo = "corrillo";
      if (p.nodoFinal !== foco.nodo) redirigir(p, c, { alFoco: true });
    }
  }
  if (ctx.reaccion !== undefined) aplicarReaccion(c, ctx.reaccion, foco);
  for (const d of ctx.desplazamientos ?? []) aplicarDesplazamiento(c, d);
  return m;
}

// ---------- Resumen de la calle ----------

export type TipoFrase = "reune" | "dispersa" | "evita" | "usa" | "tranquilo";
export type FraseCalle = { texto: string; zona: string; tipo: TipoFrase };

/** Sustantivo del grupo en plural («jóvenes»), o «personas» si mezcla perfiles. */
function nombreGrupo(grupo: Agente[], t: (typeof calle)["es"]): string {
  const perfiles = new Set(grupo.map((a) => a.perfil ?? ""));
  if (perfiles.size !== 1) return t.personas;
  return (t.perfiles as Record<string, string>)[grupo[0].perfil ?? ""] ?? t.personas;
}

/**
 * Lo que pasa en la calle, en frases concretas (hasta 6): corrillos, dispersiones, evitación de zonas y uso de
 * la mejora. Con pocos vecinos se dicen sus nombres (primer nombre); con más, cuántos y de qué perfil.
 * Las frases salen en el idioma pedido (por defecto, el actual).
 */
export function resumenCalle(m: Mundo, ctx: ContextoCalle, idioma: Idioma = idiomaActual()): FraseCalle[] {
  const t = tx(calle, idioma);
  const foco = focoPorMundo.get(m);
  const lugar = foco?.nombre; // sin foco, t.enLugar y t.sinLugar dicen «la calle»
  const personas = m.agentes.filter((a) => a.tipo === "persona" && !a.enCoche);
  const salida: FraseCalle[] = [];

  const primerNombre = (a: Agente): string | undefined => m.nombres?.[a.id]?.split(" ")[0];
  const sujeto = (grupo: Agente[]): string => {
    const nombres = grupo.map(primerNombre).filter((x): x is string => x !== undefined);
    const n = grupo.length;
    if (nombres.length === n) return n <= 2 ? t.unir(nombres) : t.varios(nombres[0], n - 1);
    return t.grupo(n, nombreGrupo(grupo, t));
  };
  const enPlural = (grupo: Agente[]) => grupo.length > 1;

  // Corrillo del foco (o mezcla tras una mediación).
  const corrillo = personas.filter((a) => a.grupo === "corrillo" || a.grupo === "mixto");
  if (foco !== undefined && corrillo.length > 0) {
    const mixtos = corrillo.filter((a) => a.grupo === "mixto");
    if (mixtos.length > 0) {
      const perfiles = [...new Set(mixtos.map((a) => (t.perfiles as Record<string, string>)[a.perfil ?? ""] ?? t.personas))].slice(0, 3);
      salida.push({ texto: t.mixto(t.enLugar(lugar), t.unir(perfiles)), zona: foco.zona, tipo: "reune" });
    } else {
      salida.push({ texto: t.reune(sujeto(corrillo), enPlural(corrillo), t.enLugar(lugar)), zona: foco.zona, tipo: "reune" });
    }
  }

  // Dispersiones tras una sanción: agrupadas por destino (el motivo lo dice: «Se van a X tras la sanción»).
  const porDestino = new Map<string, Agente[]>();
  for (const a of personas) {
    if (a.motivo === undefined || !a.motivo.startsWith("Se van a ")) continue;
    añadirA(porDestino, a.motivo.slice("Se van a ".length).replace(" tras la sanción", ""), a);
  }
  for (const [destino, grupo] of porDestino) {
    salida.push({ texto: t.dispersa(sujeto(grupo), enPlural(grupo), destino), zona: ctx.reaccion?.zona ?? "", tipo: "dispersa" });
  }

  // Evitación de zonas de noche, y evitar la plaza del foco.
  const porEvitacion = new Map<string, Agente[]>();
  for (const a of personas) {
    if (a.motivo === "Evitan la plaza") añadirA(porEvitacion, "plaza", a);
    else if (a.motivo?.startsWith("Evita ") === true) añadirA(porEvitacion, `zona:${a.zona ?? ""}`, a);
  }
  for (const [clave, grupo] of porEvitacion) {
    if (clave === "plaza") {
      salida.push({ texto: t.evita(sujeto(grupo), enPlural(grupo), t.sinLugar(lugar)), zona: foco?.zona ?? "", tipo: "evita" });
      continue;
    }
    const zona = clave.slice("zona:".length);
    const seguridad = Math.round(ctx.zonas[zona]?.seguridad_noche ?? 50);
    const nombre = ctx.nombres?.[zona] ?? zona;
    salida.push({ texto: t.evitaNoche(sujeto(grupo), enPlural(grupo), nombre, seguridad), zona, tipo: "evita" });
  }

  // Uso de la mejora.
  const usan = personas.filter((a) => a.grupo === "uso");
  if (usan.length > 0) salida.push({ texto: t.usa(sujeto(usan), enPlural(usan), t.enLugar(lugar)), zona: foco?.zona ?? "", tipo: "usa" });

  if (salida.length === 0) {
    salida.push({ texto: t.calma(personas.length), zona: "", tipo: "tranquilo" });
  }
  return salida.slice(0, 6);
}

// ---------- Motivos en el idioma elegido ----------

/** Título de una situación en el idioma pedido (los datos fuente están en castellano). */
export function tituloTraducido(titulo: string, idioma: Idioma = idiomaActual()): string {
  if (idioma === "es") return titulo;
  const dat = datosEn(idioma);
  const adulta = DATOS.situaciones.find((s) => s.titulo === titulo);
  if (adulta) return porId(dat.situaciones, adulta.id)?.titulo ?? titulo;
  const infantil = DATOS.situacionesInfantiles.find((s) => s.titulo === titulo);
  if (infantil) return porId(dat.situacionesInfantiles, infantil.id)?.titulo ?? titulo;
  return titulo;
}

const MOTIVOS_FIJOS = new Map<string, "mediacion" | "uso" | "evitanPlaza">([
  ["Hablando en la mediación", "mediacion"],
  ["Estrenan la mejora", "uso"],
  ["Evitan la plaza", "evitanPlaza"],
]);

/**
 * Motivo de un peatón (el que se ve en el globo del mapa), en el idioma pedido. Se guarda en castellano porque lo
 * leen resumenCalle y los tests; aquí se traduce al mostrarlo. Lo que no reconoce sale tal cual.
 */
export function traducirMotivo(motivo: string, idioma: Idioma = idiomaActual()): string {
  const t = tx(calle, idioma).motivo;
  const fijo = MOTIVOS_FIJOS.get(motivo);
  if (fijo !== undefined) return t[fijo];
  const situacion = /^Por la situación: (.*)$/.exec(motivo);
  if (situacion) return t.situacion(tituloTraducido(situacion[1], idioma));
  const sancion = /^Se van a (.*) tras la sanción$/.exec(motivo);
  if (sancion) return t.sancion(sancion[1]);
  const quedan = /^Ahora quedan en (.*)$/.exec(motivo);
  if (quedan) return t.quedanEn(quedan[1]);
  const evita = /^Evita (.*) de noche$/.exec(motivo); // «Evita Z03 de noche»: el id del consell se cambia por su nombre
  if (evita) return t.evitaNoche(nombreZonaIdioma(evita[1], idioma));
  return motivo;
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
  const [vlo, vhi] = L.corrillo ? FOCO_VEL : VEL_PASEO;
  L.vel = uniforme(m, vlo, vhi);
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

/**
 * Persona llega a su destino. Si es el foco y forma corrillo, se queda allí muy despacio. Si es una plaza o
 * un parque, pasea alrededor del punto de llegada durante su estancia. Si no, para un rato en la calle.
 */
function llegadaPersona(a: Agente, ctx: Ctx): void {
  const { m } = ctx;
  a.paradaBreve = false;
  const foco = focoPorMundo.get(m);
  const enFoco = foco !== undefined && a.nodoFinal === foco.nodo;
  if (foco !== undefined && enFoco && (a.grupo === "corrillo" || a.grupo === "mixto")) {
    iniciarPaseo(a, ctx, foco.xy, FOCO_RADIO, FOCO_PERMANENCIA, "corrillo");
    return;
  }
  if (enFoco && a.grupo === "uso") a.grupo = undefined; // una visita para estrenar la mejora
  const cat: Categoria = enFoco ? "plaza" : categoriaDe(a, ctx.lug);
  if (cat === "calle") {
    a.estado = "parado";
    a.velocidad = 0;
    a.espera = uniforme(m, ESPERA_CALLE[0], ESPERA_CALLE[1]) * factorEstancia(a, m, "calle");
    return;
  }
  const lugar = cat === "plaza" ? "plaza" : "parque";
  const fin = a.ruta[a.ruta.length - 1];
  iniciarPaseo(a, ctx, [fin[0], fin[1]], RADIO_PASEO[lugar], PERMANENCIA[lugar], lugar);
}

/**
 * Empieza un paseo alrededor de `centro`. Una plaza o parque empieza en el nodo de llegada. El corrillo
 * camina desde el nodo hasta el foco y se queda allí (`lugar` "corrillo").
 */
function iniciarPaseo(
  a: Agente,
  ctx: Ctx,
  centro: XY,
  radio: [number, number],
  permanencia: [number, number],
  lugar: "plaza" | "parque" | "corrillo",
): void {
  const { m } = ctx;
  const fin = a.ruta[a.ruta.length - 1];
  const corrillo = lugar === "corrillo";
  a.libre = {
    modo: "paseo",
    centro: [centro[0], centro[1]],
    pos: [fin[0], fin[1]],
    objetivo: [centro[0], centro[1]],
    vel: VEL_PASEO[1],
    radio: uniforme(m, radio[0], radio[1]),
    regresa: false,
    nodo: a.nodoFinal,
    corrillo,
  };
  a.permanencia = uniforme(m, permanencia[0], permanencia[1]) * factorEstancia(a, m, corrillo ? "plaza" : lugar);
  a.espera = 0;
  a.velocidad = 0;
  if (corrillo) a.estado = "paseando";
  else nuevoObjetivoPaseo(a, m);
}

/** Al llegar al nodo, quien fue reencaminado toma la ruta nueva (sin haber saltado de sitio). */
function aplicarPendiente(a: Agente, p: RutaPendiente | undefined): void {
  a.libre = undefined;
  a.estado = "andando";
  a.velocidad = 0;
  a.cruzando = false;
  a.paradaBreve = false;
  if (p === undefined) return;
  a.ruta = p.ruta;
  a.tipos = p.tipos;
  a.nodoFinal = p.nodoFinal;
  a.destino = p.destino;
  a.motivo = p.motivo;
  a.tramo = 0;
  a.enTramo = 0;
  ajustarLateral(a);
}

/** Llegada del paseo, del reparto o del tránsito a su objetivo. */
function llegadaLibre(a: Agente, ctx: Ctx): void {
  const L = a.libre;
  if (!L) return;
  if (L.modo === "transito") {
    aplicarPendiente(a, L.pendiente);
    return;
  }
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
  const pausa = L.corrillo ? FOCO_PAUSA : ESPERA_PAUSA_PASEO;
  a.espera = uniforme(ctx.m, pausa[0], pausa[1]);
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

  // Con limpieza baja en la zona, la gente para menos (escaparates, saludos).
  const menosParadas = indicador(ctx.m, a.zona, "limpieza") < LIMPIEZA_MIN ? 0.4 : 1;
  if (azar(ctx.m) < PROB_MICRO_PARADA * h * menosParadas) {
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
