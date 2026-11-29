"use client";
// Mapa vivo de Lleida: calles, parques y río reales (OpenStreetMap, guardados en docs/datos/mapa),
// los 15 consells coloreados por el indicador elegido y los vecinos caminando por las calles según
// su rutina y la franja del día. Todo en un <canvas> con zoom y arrastre (d3-zoom).
// Pasar el ratón: nombre del consell o del vecino. Clic: elige el consell o abre la ficha del vecino.

import { EVENTO_AJUSTES, movimientoReducido } from "@/lib/ajustes";
import { useIdioma } from "@/i18n/estado";
import { useT } from "@/i18n/textos";
import { useDatos } from "@/i18n/datos";
import { mapa } from "@/i18n/textos/mapa";
import { comun } from "@/i18n/textos/comun";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath, geoArea, type GeoPermissibleObjects } from "d3-geo";
import { select } from "d3-selection";
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import consellsJson from "../../docs/datos/mapa/consells.json";
import segreJson from "../../docs/datos/mapa/segre.json";
import callesJson from "../../docs/datos/mapa/calles.json";
import { DATOS, buscarSituacion, poblacion, type Estado, type Franja, type Vecino } from "@/motor";
import { animosResidentes } from "@/estado/poblacion";
import { useShallow } from "zustand/react/shallow";
import { usePartida, type Capa } from "@/estado/partida";
import { CAPAS, CALIDAD_CRITICA, COLOR_CONSELL, calidad, destinoSancion, nombreIndicador, nombreZona, nombresZonas } from "@/lib/consells";
import type { Calle, Punto } from "@/lib/caminantes";
import { crearGrafo, type Grafo } from "@/lib/red-calles";
import { ZOOM_ROTULO_CALLE, ZOOM_ROTULO_PLAZA, elegirRotulos, ordenarRotulosCalle, puedeRotularCalle } from "@/lib/rotulos";
import { ANCHO_CALLE, actualizarAnimos, actualizarContexto, crearMundo, pasoMundo, posicionAgente, puntoFoco, resumenCalle, tituloTraducido, traducirMotivo, type ContextoCalle, type Mundo } from "@/lib/peatones";
import { MEZCLA_PERFILES, crearGente, desplazamientoAcera, pasoGente, type Gente, type Transeunte } from "@/lib/transeuntes";
import vecindadJson from "../../docs/datos/mapa/vecindad.json";
import { Tarjeta } from "./ui";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Ban, Clock, Minus, Moon, MoonStar, Pause, Play, Plus, Smile, Sparkles, Sun, Sunrise, Users, type LucideIcon } from "lucide-react";

// ---------- Datos y proyección (una sola vez) ----------

interface PropsConsell { zona: string; consell: number; nombre: string; aproximado?: boolean }
interface DatosCalles { calles: Calle[]; parques: { n?: string; c: Punto[] }[]; plazas: { n: string; c: Punto }[] }

/** d3-geo es esférico: si un anillo sale «al revés» (área > media esfera) se le da la vuelta. */
function enderezar(fc: FeatureCollection<Geometry, PropsConsell>) {
  for (const f of fc.features) {
    if (geoArea(f as GeoPermissibleObjects) <= 2 * Math.PI) continue;
    const g = f.geometry as unknown as { type: string; coordinates: number[][][] | number[][][][] };
    if (g.type === "Polygon") (g.coordinates as number[][][]).forEach((r) => r.reverse());
    if (g.type === "MultiPolygon") (g.coordinates as number[][][][]).forEach((p) => p.forEach((r) => r.reverse()));
  }
  return fc;
}

const W = 1000, H = 720; // coordenadas base del dibujo
const CONSELLS = enderezar(structuredClone(consellsJson) as unknown as FeatureCollection<Geometry, PropsConsell>);
const URBANOS = { ...CONSELLS, features: CONSELLS.features.filter((f) => f.properties.zona !== "Z13") };
const PROY = geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], URBANOS as GeoPermissibleObjects);
const CALLES = callesJson as unknown as DatosCalles;
/**
 * Grafo de calles para la simulación de peatones. Construirlo cuesta ~25 ms: no se hace al cargar el
 * módulo (bloquearía el primer pintado del mapa) sino justo después, en una tarea aparte.
 */
let GRAFO_LISTO: Grafo | null = null;
const grafo = () => (GRAFO_LISTO ??= crearGrafo(CALLES.calles));
/** Posición de cada nodo del grafo en coordenadas base del dibujo (x, y intercalados). Se calcula una vez. */
let NODOS_BASE: Float64Array | null = null;
const nodosBase = () => {
  if (NODOS_BASE) return NODOS_BASE;
  const g = grafo();
  const xy = new Float64Array(g.nodos.length * 2);
  g.nodos.forEach((n, i) => { const [x, y] = proyectar(n.p); xy[2 * i] = x; xy[2 * i + 1] = y; });
  return (NODOS_BASE = xy);
};
/** Posición de un transeúnte en coordenadas base, escrita en `fuera` (sin crear objetos: se llama 1.200 veces por fotograma). */
const POS_T = new Float64Array(2);
function baseTranseunte(p: Transeunte, nb: Float64Array, fuera: Float64Array = POS_T): Float64Array {
  const ax = nb[2 * p.a], ay = nb[2 * p.a + 1], bx = nb[2 * p.b], by = nb[2 * p.b + 1];
  const dx = bx - ax, dy = by - ay;
  const l = Math.hypot(dx, dy) || 1;
  const off = desplazamientoAcera(p) / METROS_POR_UNIDAD;
  fuera[0] = ax + dx * p.t - (dy / l) * off;
  fuera[1] = ay + dy * p.t + (dx / l) * off;
  return fuera;
}
/** Qué hace un transeúnte ahora, en una frase corta (con los textos del idioma elegido). */
const actividadTranseunte = (p: Transeunte, actividad: (typeof mapa)["es"]["actividad"]) =>
  p.espera > 0 ? actividad.parado : p.tipo === "pedestrian" ? actividad.peatonal : actividad.caminando;
/** Zoom a partir del cual la gente anónima se puede señalar y pulsar (por debajo, el clic elige consell). */
const ZOOM_GENTE = 2;
/** Consell sin calles (L'Horta): su foco y su encuadre van a su centroide (docs/datos/mapa/vecindad.json), no a una caja de calles. */
const ZONA_SIN_CALLES = "Z13";
/** Gente anónima de la última franja: sobrevive a que el mapa se desmonte al cambiar de modo. */
let GENTE_GUARDADA: { franja: Franja; gente: Gente; asignacion: Int32Array } | null = null;

/**
 * Quién es cada persona que camina: un residente de la población (motor/poblacion.ts) del consell por el que
 * pasa, con un perfil propio de la franja (de madrugada, no salen niños). Cada residente camina una sola vez.
 */
function asignarResidentes(gente: Gente, franja: Franja): Int32Array {
  const res = poblacion(DATOS);
  const g = grafo();
  const mezcla = MEZCLA_PERFILES[franja];
  const porZona = new Map<string, number[]>();
  res.forEach((v, i) => { const l = porZona.get(v.zona_casa); if (l) l.push(i); else porZona.set(v.zona_casa, [i]); });
  const usado = new Uint8Array(res.length);
  const out = new Int32Array(gente.lista.length);
  gente.lista.forEach((p, k) => {
    const z = g.nodos[p.a]?.zona ?? g.nodos[p.b]?.zona;
    const pool = (z && porZona.get(z)) || [];
    let elegido = pool.find((i) => !usado[i] && (mezcla[res[i].perfil] ?? 0) > 0) ?? pool.find((i) => !usado[i]) ?? -1;
    if (elegido < 0) elegido = res.findIndex((v, i) => !usado[i] && (mezcla[v.perfil] ?? 0) > 0);
    if (elegido < 0) elegido = k % res.length;
    usado[elegido] = 1;
    out[k] = elegido;
    p.perfil = res[elegido].perfil;
  });
  return out;
}

const proyectar = (p: Punto): [number, number] => PROY(p) as [number, number];
const CALLES_XY = CALLES.calles.map((c) => ({ t: c.t, n: c.n, xy: c.c.map(proyectar) }));
const PARQUES_XY = CALLES.parques.map((p) => p.c.map(proyectar));
const PLAZAS_XY = CALLES.plazas.map((p) => ({ n: p.n, xy: proyectar(p.c) }));
const SEGRE_XY = ((segreJson as unknown as FeatureCollection).features ?? []).flatMap((f) => {
  const g = f.geometry as { type: string; coordinates: number[][] | number[][][] };
  return g.type === "LineString" ? [(g.coordinates as Punto[]).map(proyectar)] : (g.coordinates as Punto[][]).map((l) => l.map(proyectar));
});
const RUTA_CANVAS = geoPath(PROY);
const VECINDAD = (vecindadJson as unknown as { vecindad: Record<string, string[]> }).vecindad;
const CENTROIDES = (vecindadJson as unknown as { centroides: Record<string, [number, number]> }).centroides;
const CONSELLS_XY = CONSELLS.features.map((f) => ({
  zona: f.properties.zona,
  consell: f.properties.consell,
  feature: f as Feature<Geometry, PropsConsell>,
  path: new Path2D(RUTA_CANVAS(f as GeoPermissibleObjects) ?? ""),
  centro: (f.properties.zona === ZONA_SIN_CALLES ? proyectar(CENTROIDES[ZONA_SIN_CALLES]) : RUTA_CANVAS.centroid(f as GeoPermissibleObjects)) as [number, number],
  caja: RUTA_CANVAS.bounds(f as GeoPermissibleObjects),
}));

/** Foco de cada consell sin calles, en [lon, lat]: su centroide. */
const PUNTO_SIN_CALLES: Partial<Record<string, [number, number]>> = { [ZONA_SIN_CALLES]: CENTROIDES[ZONA_SIN_CALLES] };
/** Zoom con el que se encuadra un consell sin calles. Estimación de diseño: no hay calles que medir. */
const ZOOM_SIN_CALLES = 2.5;
/** Como mucho cuántos nombres de calle y de plaza se escriben a la vez (tope de diseño). */
const MAX_ROTULOS_CALLE = 12;
const MAX_ROTULOS_PLAZA = 8;
/** Nombre que se muestra de cada consell (para las frases de la calle). */
const NOMBRES_ZONAS = nombresZonas();
/** Longitud de una polilínea en el dibujo base. */
const longitudXY = (xy: [number, number][]) => xy.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - xy[i - 1][0], p[1] - xy[i - 1][1]) : 0), 0);
/** Calles con nombre, en el orden en que se rotulan (tipo más importante y, dentro del tipo, la más larga). Se ordenan una vez. */
const CALLES_NOMBRADAS = ordenarRotulosCalle(CALLES_XY.flatMap((cl) => (cl.n && cl.xy.length >= 2 ? [{ n: cl.n, tipo: cl.t, largo: longitudXY(cl.xy), xy: cl.xy }] : [])));
/** Foco de la calle para una situación en `zona`: en un consell sin calles, con su centroide. */
const focoDe = (zona: string, titulo: string, perfiles: string[]): NonNullable<ContextoCalle["foco"]> => {
  const punto = PUNTO_SIN_CALLES[zona];
  return punto ? { zona, titulo, perfiles, punto } : { zona, titulo, perfiles };
};

// Grosor de calle por tipo (en píxeles de pantalla a zoom 1).
const GROSOR: Record<string, number> = { trunk: 3.2, primary: 2.8, secondary: 2.2, tertiary: 1.8, unclassified: 1.2, residential: 1.1, living_street: 1.1, pedestrian: 1.4 };

const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];
const ICONO_FRANJA: Record<Franja, LucideIcon> = { manana: Sunrise, tarde: Sun, noche: Moon, madrugada: MoonStar };
/** Icono de cada tipo de frase de «Qué pasa en la calle». */
const ICONO_FRASE: Record<string, LucideIcon> = { reune: Users, dispersa: ArrowUpRight, evita: Ban, usa: Sparkles, tranquilo: Smile };
/** Velocidad fija del reloj de simulación: 5 veces el tiempo real (no se puede cambiar). */
const VELOCIDAD = 5;
/** Hora a la que empieza cada franja (para el reloj). */
const HORA_FRANJA: Record<Franja, number> = { manana: 9, tarde: 17, noche: 22, madrugada: 3 };
/** Metros que mide una unidad del dibujo base (para dibujar coches a escala). */
const METROS_POR_UNIDAD = (() => {
  const o = PROY.invert!([W / 2, H / 2]) as [number, number];
  const a = PROY(o) as [number, number];
  const b = PROY([o[0] + 100 / (111320 * Math.cos((o[1] * Math.PI) / 180)), o[1]]) as [number, number];
  return 100 / Math.hypot(b[0] - a[0], b[1] - a[1]);
})();

// ---------- Trazados por lotes y búsquedas (una vez; las coordenadas base no cambian) ----------

/** Añade una polilínea (o un polígono si `cerrar`) a un Path2D ya existente. */
function trazar(p: Path2D, pts: [number, number][], cerrar: boolean) {
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (cerrar) p.closePath();
}

/**
 * Calles en teselas: la ciudad se parte en una rejilla y, dentro de cada tesela, todas las calles de un
 * mismo tipo van en un único Path2D. Al acercarse solo se trazan las teselas que se ven.
 * Cada tesela guarda la caja real de sus calles (una calle larga puede salirse de su celda).
 */
const TESELAS_X = 8, TESELAS_Y = 6;
interface Tesela { x0: number; y0: number; x1: number; y1: number; paths: Map<Calle["t"], Path2D> }
const TIPOS_CALLE: Calle["t"][] = [];
const TESELAS: Tesela[] = Array.from({ length: TESELAS_X * TESELAS_Y }, () => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, paths: new Map() }));
for (const cl of CALLES_XY) {
  if (!TIPOS_CALLE.includes(cl.t)) TIPOS_CALLE.push(cl.t);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of cl.xy) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const cx = Math.min(TESELAS_X - 1, Math.max(0, Math.floor(((x0 + x1) / 2 / W) * TESELAS_X)));
  const cy = Math.min(TESELAS_Y - 1, Math.max(0, Math.floor(((y0 + y1) / 2 / H) * TESELAS_Y)));
  const ts = TESELAS[cy * TESELAS_X + cx];
  ts.x0 = Math.min(ts.x0, x0); ts.y0 = Math.min(ts.y0, y0); ts.x1 = Math.max(ts.x1, x1); ts.y1 = Math.max(ts.y1, y1);
  let path = ts.paths.get(cl.t);
  if (!path) ts.paths.set(cl.t, (path = new Path2D()));
  trazar(path, cl.xy, false);
}
const TESELAS_LLENAS = TESELAS.filter((ts) => ts.paths.size > 0);
/** Todos los parques en un solo relleno. */
const PARQUES_PATH = new Path2D();
for (const pq of PARQUES_XY) trazar(PARQUES_PATH, pq, true);
/** Todo el río en un solo trazo. */
const RIO_PATH = new Path2D();
for (const l of SEGRE_XY) trazar(RIO_PATH, l, false);

/** Búsquedas por id: así no se recorre DATOS.vecinos en cada fotograma. */
const VECINO_POR_ID = new Map(DATOS.vecinos.map((v) => [v.id, v] as const));
const PILA_POR_ID = new Map(DATOS.vecinos.map((v) => [v.id, v.nombre.split(" ")[0]] as const));
const PIEZA_POR_ZONA = new Map<string, (typeof CONSELLS_XY)[number]>();
for (const p of CONSELLS_XY) if (!PIEZA_POR_ZONA.has(p.zona)) PIEZA_POR_ZONA.set(p.zona, p);
const SIN_AGENTES: Mundo["agentes"] = [];
/** Último mundo creado (franja y semana): sobrevive a que el mapa se desmonte al cambiar de modo. */
let MUNDO_GUARDADO: { clave: string; mundo: Mundo } | null = null;
/** Lienzos cacheados del mapa (capa fija y ciudad entera): sobreviven a que el mapa se desmonte. */
const LIENZOS: { fija: Fija | null; general: Fija | null; rotulos: HTMLCanvasElement | null } = { fija: null, general: null, rotulos: null };
const SIN_GUION: number[] = [];

function colorIndicador(q: number, alfa: number, luz = 48) {
  return `hsl(${Math.round((q / 100) * 120)} 65% ${luz}% / ${alfa})`;
}

/**
 * Colores del mapa. Tres paletas: día con tema claro, día con tema oscuro y noche (la franja de noche o
 * madrugada, con cualquier tema). En las oscuras las calles son grises (no blancas, que deslumbran) y
 * los textos son claros con halo oscuro, para que números y nombres se lean.
 */
interface Paleta {
  fondo: string; parque: string; borde: string; calle: string; calleMayor: string; rio: string;
  texto: string; halo: string; plaza: string; nombreCalle: string; focoBien: string; focoMal: string;
  /** Borde de los puntos de la gente: fino y que contraste con el fondo sin brillar. */
  bordePersona: string;
  /** Opacidad del color del indicador: consell atenuado, normal y elegido. */
  alfa: [number, number, number];
  luz: number;
}
const PALETAS: Record<"claro" | "oscuro" | "noche", Paleta> = {
  claro: {
    fondo: "#efe6d6", parque: "rgba(108,160,90,.55)", borde: "rgba(120,104,84,.55)", calle: "#fffdf8", calleMayor: "#fffdf8",
    rio: "#3b8fd0", texto: "#26211d", halo: "#fffdf8", plaza: "#5b4f43", nombreCalle: "#7a6c5d", focoBien: "#2f6b20", focoMal: "#a52a22",
    alfa: [0.08, 0.22, 0.32], luz: 48, bordePersona: "rgba(255,253,248,.9)",
  },
  oscuro: {
    fondo: "#1c1a18", parque: "rgba(86,140,84,.42)", borde: "#0d0c0b", calle: "#57514b", calleMayor: "#80776d",
    rio: "#4a9ae0", texto: "#f3ede5", halo: "#1c1a18", plaza: "#e6ddd1", nombreCalle: "#c2b8ab", focoBien: "#9be08a", focoMal: "#ff9a8f",
    alfa: [0.05, 0.16, 0.3], luz: 60, bordePersona: "rgba(20,18,16,.75)",
  },
  noche: {
    fondo: "#1d2333", parque: "rgba(70,120,70,.45)", borde: "#0f131d", calle: "#566078", calleMayor: "#717c9c",
    rio: "#3b8fd0", texto: "#f1ebe3", halo: "#1d2333", plaza: "#e9e2d6", nombreCalle: "#c9c2b6", focoBien: "#9be08a", focoMal: "#ff9a8f",
    alfa: [0.05, 0.17, 0.3], luz: 60, bordePersona: "rgba(15,19,29,.75)",
  },
};
const paletaDe = (noche: boolean, oscuro: boolean) => PALETAS[noche ? "noche" : oscuro ? "oscuro" : "claro"];
const CALLES_MAYORES = new Set(["trunk", "primary", "secondary"]);
/** Hora simulada «hh:mm» a partir del inicio de la franja y los segundos transcurridos. */
function textoReloj(franja: Franja, reloj: number) {
  return `${String(Math.floor((HORA_FRANJA[franja] + reloj / 3600) % 24)).padStart(2, "0")}:${String(Math.floor((reloj / 60) % 60)).padStart(2, "0")}`;
}
/** Colores de estado del mapa (--bien, --regular, --mal). El canvas no entiende var(): se leen del CSS con el tema. */
interface Estados { bien: string; regular: string; mal: string }
const ESTADOS_BASE: Estados = { bien: "#4f9a3a", regular: "#d29a22", mal: "#c8463d" };
/** Color de un ánimo de 0 a 100: mal (menos de 35), regular (menos de 55) o bien. */
const colorAnimo = (a: number, e: Estados) => (a < 35 ? e.mal : a < 55 ? e.regular : e.bien);
/** Contexto fuera de pantalla para probar si un punto cae dentro de un trazo (isPointInPath); se crea al primer uso. */
let PRUEBA: CanvasRenderingContext2D | null = null;
const contextoPrueba = () => (PRUEBA ??= document.createElement("canvas").getContext("2d")!);


// ---------- Capa fija (cacheada) ----------

/** Todo lo que decide el aspecto de la capa fija. Si cambia algo, se repinta. */
interface Clave {
  k: number; x: number; y: number;
  cw: number; ch: number; dpr: number;
  zona: string | null; capa: Capa; zonas: Estado["zonas"];
  noche: boolean; oscuro: boolean; tinta: string;
  hover: string | null;
}
interface Fija { lienzo: HTMLCanvasElement; clave: Clave | null }

/** ¿Cambia algo aparte del encuadre (zoom y desplazamiento)? */
function distintoFondo(a: Clave, b: Clave) {
  return a.cw !== b.cw || a.ch !== b.ch || a.dpr !== b.dpr
    || a.zona !== b.zona || a.capa !== b.capa || a.zonas !== b.zonas || a.noche !== b.noche
    || a.oscuro !== b.oscuro || a.tinta !== b.tinta;
}
function distinta(a: Clave, b: Clave) {
  return a.k !== b.k || a.x !== b.x || a.y !== b.y || a.hover !== b.hover || distintoFondo(a, b);
}
/** Mientras el mapa se mueve, la capa fija no se repinta: se reutiliza escalada. Se repinta nítida al parar. */
const QUIETO_MS = 140;
/** Durante un zoom largo, se repinta nítida si la imagen reutilizada ya está escalada más de esto. */
const ESCALA_MAX = 1.6;

/**
 * Rayado diagonal suave dentro de un consell (su indicador está en estado crítico). Separación de diseño de 7 px
 * de pantalla, con como mucho 120 rayas por consell para que no cueste en los zooms cerrados.
 */
function rayar(f: CanvasRenderingContext2D, p: (typeof CONSELLS_XY)[number], color: string, px: number) {
  const [[x0, y0], [x1, y1]] = p.caja;
  const alto = y1 - y0;
  const sep = Math.max(7 * px, (x1 - x0 + alto) / 120);
  f.save();
  f.clip(p.path);
  f.beginPath();
  for (let u = x0 - alto; u < x1; u += sep) { f.moveTo(u, y0); f.lineTo(u + alto, y1); }
  f.globalAlpha = 0.3;
  f.strokeStyle = color;
  f.lineWidth = 1.2 * px;
  f.stroke();
  f.restore();
}

/** Pinta lo que no se mueve, en el mismo orden de siempre: fondo, consells, parques, calles, río, bordes, nombres y números. */
function pintarFija(f: CanvasRenderingContext2D, v: Clave) {
  const { k, x, y, cw, ch, dpr, zona, capa, zonas, noche, oscuro, hover } = v;
  const pal = paletaDe(noche, oscuro);
  const s = cw / W;
  const px = 1 / (k * s); // 1 píxel de pantalla en coordenadas base
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.clearRect(0, 0, f.canvas.width, f.canvas.height);
  f.setTransform(dpr, 0, 0, dpr, 0, 0);
  f.globalAlpha = 1;
  f.fillStyle = pal.fondo;
  f.fillRect(0, 0, cw, ch);
  f.translate(x, y);
  f.scale(k * s, k * s);

  // Consells coloreados por el indicador.
  for (const p of CONSELLS_XY) {
    const val = zonas[p.zona]?.[capa] ?? 50;
    const atenuado = zona !== null && zona !== p.zona;
    f.fillStyle = colorIndicador(calidad(capa, val), atenuado ? pal.alfa[0] : p.zona === zona ? pal.alfa[2] : pal.alfa[1], pal.luz);
    f.fill(p.path);
    // Indicador en estado crítico: rayado encima del relleno (en las tres paletas, con el color de texto).
    if (calidad(capa, val) < CALIDAD_CRITICA) rayar(f, p, pal.texto, px);
  }
  // Parques.
  f.fillStyle = pal.parque;
  f.fill(PARQUES_PATH);
  // Calles: borde y relleno. Un trazo por tipo, pasada y tesela visible; el grosor se fija por tipo.
  f.lineCap = "round";
  f.lineJoin = "round";
  // Lo que se ve, en coordenadas base, con margen para el grosor de las calles.
  const holgura = 12 * px + 30 / METROS_POR_UNIDAD;
  const vx0 = -x / (k * s) - holgura, vy0 = -y / (k * s) - holgura;
  const vx1 = (cw - x) / (k * s) + holgura, vy1 = (ch - y) / (k * s) + holgura;
  const visibles = TESELAS_LLENAS.filter((ts) => ts.x1 >= vx0 && ts.x0 <= vx1 && ts.y1 >= vy0 && ts.y0 <= vy1);
  for (const pasada of [0, 1]) {
    for (const tipo of TIPOS_CALLE) {
      f.strokeStyle = pasada === 0 ? pal.borde : CALLES_MAYORES.has(tipo) ? pal.calleMayor : pal.calle;
      // Anchura real de la calle en metros, con un mínimo visible cuando se ve la ciudad entera.
      const real = (ANCHO_CALLE[tipo] ?? 9) / METROS_POR_UNIDAD;
      const g = Math.max((GROSOR[tipo] ?? 1) * px, real);
      f.lineWidth = pasada === 0 ? g + 1.2 * px : g;
      for (const ts of visibles) {
        const path = ts.paths.get(tipo);
        if (path) f.stroke(path);
      }
    }
  }
  // Río Segre.
  f.strokeStyle = pal.rio;
  f.lineWidth = 5 * Math.min(3, Math.sqrt(k)) * px;
  f.stroke(RIO_PATH);
  // Bordes de consell.
  for (const p of CONSELLS_XY) {
    const sel = p.zona === zona;
    const hov = hover === p.zona;
    f.strokeStyle = COLOR_CONSELL[p.zona];
    f.globalAlpha = zona !== null && !sel ? 0.35 : 1;
    f.lineWidth = (sel ? 4 : hov ? 3.2 : 1.8) * px;
    f.stroke(p.path);
    f.globalAlpha = 1;
  }
}

/**
 * Rótulos (nombres de plazas y calles, número de cada consell) en una capa propia y transparente: se dibuja
 * ENCIMA de la gente, para que lo importante no quede tapado. Se cachea con la misma clave que la capa fija.
 */
function pintarRotulos(f: CanvasRenderingContext2D, v: Clave) {
  const { k, x, y, cw, ch, dpr, zona, noche, oscuro } = v;
  const pal = paletaDe(noche, oscuro);
  const s = cw / W;
  const px = 1 / (k * s);
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.clearRect(0, 0, f.canvas.width, f.canvas.height);
  f.setTransform(dpr, 0, 0, dpr, 0, 0);
  f.translate(x, y);
  f.scale(k * s, k * s);
  // Nombres de plazas y de calles. Como mucho MAX_ROTULOS_PLAZA y MAX_ROTULOS_CALLE, sin pisarse, medido en
  // píxeles de pantalla. Plazas y calles comparten la lista de ocupados: no se pisan entre sí (lib/rotulos.ts).
  f.textBaseline = "alphabetic";
  const ocupados: { x: number; y: number }[] = [];
  const dentro = (sx: number, sy: number) => sx >= 0 && sy >= 0 && sx <= cw && sy <= ch;
  if (k > ZOOM_ROTULO_PLAZA) {
    f.font = `600 ${10 * px}px system-ui`;
    f.fillStyle = pal.plaza;
    f.textAlign = "center";
    const candidatas = PLAZAS_XY.flatMap((pl) => {
      const sx = pl.xy[0] * k * s + x, sy = pl.xy[1] * k * s + y;
      return dentro(sx, sy) ? [{ x: sx, y: sy, clave: pl.n, n: pl.n, bx: pl.xy[0], by: pl.xy[1] }] : [];
    });
    for (const pl of elegirRotulos(candidatas, MAX_ROTULOS_PLAZA, ocupados)) {
      f.lineWidth = 3 * px;
      f.strokeStyle = pal.halo;
      f.strokeText(pl.n, pl.bx, pl.by);
      f.fillText(pl.n, pl.bx, pl.by);
    }
  }
  if (k > ZOOM_ROTULO_CALLE) {
    f.font = `${10 * px}px system-ui`;
    f.fillStyle = pal.nombreCalle;
    f.textAlign = "center";
    const candidatas: { x: number; y: number; clave: string; n: string; bx: number; by: number }[] = [];
    for (const cl of CALLES_NOMBRADAS) {
      if (!puedeRotularCalle(cl.tipo, k)) continue; // peatonales solo desde ZOOM_ROTULO_PEATONAL
      const m = cl.xy[Math.floor(cl.xy.length / 2)];
      const sx = m[0] * k * s + x, sy = m[1] * k * s + y;
      if (dentro(sx, sy)) candidatas.push({ x: sx, y: sy, clave: cl.n, n: cl.n, bx: m[0], by: m[1] });
    }
    for (const c of elegirRotulos(candidatas, MAX_ROTULOS_CALLE, ocupados)) {
      f.lineWidth = 3 * px;
      f.strokeStyle = pal.halo;
      f.strokeText(c.n, c.bx, c.by - 3 * px);
      f.fillText(c.n, c.bx, c.by - 3 * px);
    }
  }
  // Número de cada consell.
  f.textAlign = "center";
  f.textBaseline = "middle";
  for (const p of CONSELLS_XY) {
    if (zona !== null && p.zona !== zona && k > 2) continue;
    f.font = `800 ${16 * px}px system-ui`;
    f.lineWidth = 4 * px;
    f.strokeStyle = pal.halo;
    f.strokeText(String(p.consell), p.centro[0], p.centro[1]);
    f.fillStyle = pal.texto;
    f.fillText(String(p.consell), p.centro[0], p.centro[1]);
  }
}

type Encima =
  | { tipo: "vecino"; id: string; motivo?: string; x: number; y: number }
  | { tipo: "coche"; id: string; conductor: string; aparcado: boolean; x: number; y: number }
  | { tipo: "consell"; zona: string; x: number; y: number }
  | { tipo: "transeunte"; id: string; i: number; nombre: string; perfil: string; zona: string; actividad: string; animo: number; x: number; y: number }
  | null;

export function MapaVivo({ compacto = false }: { compacto?: boolean }) {
  // Lo que el mapa dibuja (estado, zona, capa y reacción). Avisos, IA, pestañas o modo no lo repintan ni lo re-renderizan.
  const { estado, zona, capa: capaElegida, elegirZona, elegirCapa, elegirVecino, elegirHabitante, habitante, resultado } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, capa: p.capa, elegirZona: p.elegirZona, elegirCapa: p.elegirCapa, elegirVecino: p.elegirVecino,
    elegirHabitante: p.elegirHabitante, habitante: p.habitante, resultado: p.resultado,
  })));
  // En modo infantil (compacto) el color de los barrios es siempre la convivencia: no el último indicador elegido en adulto.
  const capa: Capa = compacto ? "convivencia" : capaElegida;
  // Idioma y textos. Se traducen aquí, en el render de React; el bucle del canvas no llama a useT: lo que pinta va en `vivo`.
  const idioma = useIdioma((s) => s.idioma);
  const tm = useT(mapa);
  const tc = useT(comun);
  const datos = useDatos();
  const nombrePerfil = useMemo(() => new Map(datos.perfiles.map((p) => [p.id, p.nombre] as const)), [datos]);
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const relojRef = useRef<HTMLSpanElement>(null);
  const globoRef = useRef<HTMLDivElement>(null);
  const transformacion = useRef<ZoomTransform>(zoomIdentity);
  /** Tamaño del lienzo en px CSS. Lo mide un ResizeObserver: leerlo con getBoundingClientRect forzaría el layout. */
  const tam = useRef({ w: 0, h: 0 });
  /** Lleva el mapa al consell elegido (lo prepara el efecto de la zona; lo llama también el primer ResizeObserver). */
  const encuadrarZona = useRef<(animar: boolean) => (() => void) | void>(() => {});
  const comportamiento = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const mundo = useRef<Mundo | null>(null);
  const gente = useRef<Gente | null>(null);
  /** Transeúnte al que se sigue (índice en la lista), tras pulsarlo. */
  const seguido = useRef<number | null>(null);
  /** Ficha (habitante generado) y ánimo de cada persona anónima, por índice. */
  /** Residente (índice en la población) de cada persona que camina. */
  const asignacion = useRef<Int32Array | null>(null);
  // Al cerrar la ficha de una persona anónima, el mapa deja de seguirla.
  useEffect(() => { if (!habitante) seguido.current = null; }, [habitante]);
  const minutoMostrado = useRef(-1);
  const encimaRef = useRef<Encima>(null);
  const [franja, setFranja] = useState<Franja>("tarde");
  const [encima, setEncima] = useState<Encima>(null);
  const [resumen, setResumen] = useState<ReturnType<typeof resumenCalle>>([]);
  const reaccionDesde = useRef<{ clave: string; reloj: number } | null>(null);
  /** Movimiento reducido del sistema: sin latidos, sin rayas animadas y sin transición de zoom (la gente sigue andando). */
  const movReducido = useRef(false);
  /** Animación en pausa (botón junto al reloj). Con movimiento reducido, empieza en pausa. Sin pausa no avanzan personas, coches ni reloj. */
  const [pausa, setPausa] = useState(() => movimientoReducido());
  const pausaRef = useRef(pausa);
  useEffect(() => { pausaRef.current = pausa; }, [pausa]);
  /** Último movimiento del puntero (px del canvas) y el fotograma que lo procesa: como mucho uno por fotograma. */
  const puntero = useRef<{ x: number; y: number } | null>(null);
  const turnoPuntero = useRef(0);

  // Contexto de la calle: indicadores, situación abierta (foco), reacción a la última decisión y desplazamientos.
  const contexto = useMemo<ContextoCalle>(() => {
    const sit = buscarSituacion(DATOS, estado.situacion?.id);
    const ctx: ContextoCalle = {
      zonas: estado.zonas,
      vecindad: VECINDAD,
      nombres: NOMBRES_ZONAS,
      desplazamientos: estado.desplazamientos
        .filter((d) => estado.turno - d.turno <= 6) // las flechas se ven 6 semanas
        .map((d) => ({ desde: d.desde, a: d.a })),
    };
    if (sit && estado.situacion) ctx.foco = focoDe(estado.situacion.zona, sit.titulo, sit.perfiles);
    if (resultado) {
      const sr = buscarSituacion(DATOS, resultado.situacionId);
      const op = sr?.opciones.find((o) => o.id === resultado.opcionId);
      if (op) {
        // Si fue sanción, el destino es el que anotó el motor en este turno (si no lo anotó, nadie se dispersa).
        const destino = op.tipo === "sancion" ? destinoSancion(estado.desplazamientos, estado.turno, resultado.zona) : undefined;
        // «desde» se fija en el efecto (no se pueden leer refs durante el render).
        ctx.reaccion = { zona: resultado.zona, tipo: op.tipo ?? "mixta", efectos: op.efectos, desde: 0, ...(destino !== undefined ? { destino } : {}) };
        ctx.foco = focoDe(resultado.zona, sr!.titulo, sr!.perfiles);
      }
    }
    return ctx;
  }, [estado, resultado]);
  const claveReaccion = resultado ? `${resultado.situacionId}-${resultado.opcionId}-${estado.turno}` : "";
  /** Pone en la reacción el reloj del mundo en el momento de decidir (solo dentro de efectos). */
  const conDesde = (ctx: ContextoCalle): ContextoCalle => {
    if (!ctx.reaccion) return ctx;
    if (reaccionDesde.current?.clave !== claveReaccion) reaccionDesde.current = { clave: claveReaccion, reloj: mundo.current?.reloj ?? 0 };
    return { ...ctx, reaccion: { ...ctx.reaccion, desde: reaccionDesde.current.reloj } };
  };
  // Grafo listo: hasta entonces se dibujan las calles, sin gente (llega un instante después).
  const [listo, setListo] = useState(GRAFO_LISTO !== null);
  useEffect(() => {
    if (listo) return;
    let id = 0;
    const raf = requestAnimationFrame(() => { id = window.setTimeout(() => { grafo(); setListo(true); }, 0); });
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, [listo]);
  const foco = useMemo(() => {
    if (!listo || !contexto.foco) return null;
    const z = contexto.foco.zona;
    // Sin calles (L'Horta), el foco es su centroide y se llama por su nombre, no por su id.
    const punto = PUNTO_SIN_CALLES[z];
    return punto ? { punto, nombre: nombreZona(z, idioma) } : puntoFoco(grafo(), CALLES.plazas, z);
  }, [contexto.foco, listo, idioma]);

  // Geometría de flechas y foco: se calcula al cambiar el contexto, no en cada fotograma.
  const flechas = useMemo(() => (contexto.desplazamientos ?? []).flatMap((d) => {
    const a0 = CENTROIDES[d.desde], b0 = CENTROIDES[d.a];
    if (!a0 || !b0) return [];
    const [ax, ay] = proyectar(a0), [bx, by] = proyectar(b0);
    const mx = (ax + bx) / 2 - (by - ay) * 0.2, my = (ay + by) / 2 + (bx - ax) * 0.2;
    return [{ ax, ay, bx, by, mx, my, ang: Math.atan2(by - my, bx - mx) }];
  }), [contexto]);
  const focoPos = useMemo(() => (foco ? proyectar(foco.punto) : null), [foco]);
  const focoTexto = foco && contexto.foco ? `${contexto.reaccion ? "" : "! "}${tituloTraducido(contexto.foco.titulo, idioma)} · ${foco.nombre}` : "";
  // Gente anónima: se crea al tener el grafo y al cambiar de franja (cuánta hay depende de la hora).
  useEffect(() => {
    if (!listo) return;
    if (GENTE_GUARDADA?.franja === franja) { gente.current = GENTE_GUARDADA.gente; asignacion.current = GENTE_GUARDADA.asignacion; return; }
    nodosBase();
    gente.current = crearGente(grafo(), franja, 11);
    asignacion.current = asignarResidentes(gente.current, franja);
    seguido.current = null;
    GENTE_GUARDADA = { franja, gente: gente.current, asignacion: asignacion.current };
  }, [franja, listo]);

  /** Ficha (residente) de la persona i que camina. */
  const habitanteDe = (i: number): Vecino => poblacion(DATOS)[asignacion.current?.[i] ?? 0];
  /** Ánimo actual de la persona i que camina (el de su residente; 50 mientras se calcula la primera vez). */
  const animoDe = (i: number, animos: Float32Array | null) => (animos && asignacion.current ? animos[asignacion.current[i]] : 50);

  // Lo último que ha pintado React, para el bucle de dibujo (que no se reinicia con cada cambio).
  const animos = useMemo(() => Object.fromEntries(Object.entries(estado.vecinos).map(([id, v]) => [id, v.animo])), [estado.vecinos]);
  const vivo = useRef({ estado, zona, capa, franja, idioma, persona: tm.persona, reaccion: !!contexto.reaccion, foco: contexto.foco, flechas, focoPos, focoTexto, animos, contexto });
  useEffect(() => {
    vivo.current = { estado, zona, capa, franja, idioma, persona: tm.persona, reaccion: !!contexto.reaccion, foco: contexto.foco, flechas, focoPos, focoTexto, animos, contexto };
  });

  // Crea el mundo (personas y coches) al cambiar la franja o la semana. Se guarda fuera del componente:
  // al cambiar de modo (el mapa se desmonta y se vuelve a montar) la gente sigue donde estaba.
  useEffect(() => {
    if (!listo) return;
    const clave = `${franja}-${estado.turno}`;
    if (MUNDO_GUARDADO?.clave === clave) {
      mundo.current = MUNDO_GUARDADO.mundo;
      mundo.current = actualizarContexto(mundo.current, grafo(), conDesde(contexto), CALLES.plazas, CALLES.parques);
      MUNDO_GUARDADO = { clave, mundo: mundo.current };
      return;
    }
    // Crear el mundo cuesta unos 10 ms: va en una tarea aparte, después de pintar el cambio.
    const crear = () => {
      minutoMostrado.current = -1;
      mundo.current = crearMundo({
        grafo: grafo(), vecinos: DATOS.vecinos, animos: vivo.current.animos, franja, semilla: estado.turno * 7 + 3,
        plazas: CALLES.plazas, parques: CALLES.parques, coches: 14, contexto: conDesde(vivo.current.contexto),
      });
      MUNDO_GUARDADO = { clave, mundo: mundo.current };
    };
    if (!mundo.current) { crear(); return; }
    let id = 0;
    const raf = requestAnimationFrame(() => { id = window.setTimeout(crear, 0); });
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, [franja, estado.turno, listo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al cambiar el ánimo, cada persona ajusta su paso (sin rehacer el mundo ni recalcular rutas).
  useEffect(() => {
    if (mundo.current) actualizarAnimos(mundo.current, animos);
  }, [animos]);

  // Al decidir o cambiar la situación, la gente cambia de plan desde donde está (sin teletransportarse).
  useEffect(() => {
    if (mundo.current) {
      mundo.current = actualizarContexto(mundo.current, grafo(), conDesde(contexto), CALLES.plazas, CALLES.parques);
      if (MUNDO_GUARDADO) MUNDO_GUARDADO.mundo = mundo.current;
    }
  }, [contexto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resumen de lo que pasa en la calle, en el idioma elegido: al cambiar el contexto o el idioma, y luego cada 2 s.
  useEffect(() => {
    const emitir = () => {
      if (!mundo.current) return;
      const nuevo = resumenCalle(mundo.current, contexto, idioma);
      // Sin re-render si la calle cuenta lo mismo.
      setResumen((prev) => (JSON.stringify(prev) === JSON.stringify(nuevo) ? prev : nuevo));
    };
    emitir();
    const id = setInterval(emitir, 2000);
    return () => clearInterval(id);
  }, [contexto, idioma]);

  // Movimiento reducido: se lee al empezar y se escucha su cambio (sin releer en cada fotograma).
  useEffect(() => {
    // Ajuste efectivo (panel de Ajustes o sistema): data-reducido en <html>, avisado con EVENTO_AJUSTES.
    const leer = () => { movReducido.current = movimientoReducido(); };
    leer();
    window.addEventListener(EVENTO_AJUSTES, leer);
    return () => window.removeEventListener(EVENTO_AJUSTES, leer);
  }, []);

  // Zoom y arrastre.
  useEffect(() => {
    const c = lienzo.current!;
    const z = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, 14])
      .on("zoom", (e) => { transformacion.current = e.transform; });
    comportamiento.current = z;
    const sel = select(c);
    sel.call(z).on("dblclick.zoom", null);
    // El ResizeObserver avisa también al empezar a observar (antes de pintar).
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      const primera = tam.current.w === 0;
      tam.current = { w: width, h: height };
      z.extent([[0, 0], [width, height]]).translateExtent([[0, 0], [width, height]]);
      if (primera) encuadrarZona.current(false);
    });
    ro.observe(c);
    return () => { ro.disconnect(); sel.on(".zoom", null); };
  }, []);

  // Al elegir un consell, el mapa se acerca a él (y se aleja al volver a la media).
  useEffect(() => {
    encuadrarZona.current = (animar) => {
    const c = lienzo.current, z = comportamiento.current;
    if (!c || !z || tam.current.w === 0) return;
    const r = { width: tam.current.w, height: tam.current.h };
    const s = r.width / W;
    let destino = zoomIdentity;
    const pieza = CONSELLS_XY.find((p) => p.zona === zona);
    const sinCalles: [number, number] | undefined = zona !== null ? PUNTO_SIN_CALLES[zona] : undefined;
    if (sinCalles) {
      // Sin calles (L'Horta): se encuadra su centroide, no una caja de calles.
      const [cx, cy] = proyectar(sinCalles);
      destino = zoomIdentity.translate(r.width / 2 - ZOOM_SIN_CALLES * cx * s, r.height / 2 - ZOOM_SIN_CALLES * cy * s).scale(ZOOM_SIN_CALLES);
    } else if (pieza) {
      const [[x0, y0], [x1, y1]] = pieza.caja;
      const k = Math.min(8, 0.8 / Math.max((x1 - x0) / W, (y1 - y0) / H));
      const cx = ((x0 + x1) / 2) * s, cy = ((y0 + y1) / 2) * s;
      destino = zoomIdentity.translate(r.width / 2 - k * cx, r.height / 2 - k * cy).scale(k);
    }
    // Con movimiento reducido, el zoom salta directo (sin transición).
    if (!animar || movReducido.current) { select(c).call(z.transform, destino); return; }
    // Transición suave hecha a mano (sin d3-transition).
    const desde = transformacion.current;
    const t0 = performance.now();
    let id = 0;
    const paso = (ahora: number) => {
      const u = Math.min(1, (ahora - t0) / 450);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      const k = desde.k + (destino.k - desde.k) * e;
      const x = desde.x + (destino.x - desde.x) * e;
      const y = desde.y + (destino.y - desde.y) * e;
      select(c).call(z.transform, zoomIdentity.translate(x, y).scale(k));
      if (u < 1) id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
    };
    return encuadrarZona.current(true) ?? undefined;
  }, [zona]);

  // Bucle de dibujo y animación. Lo fijo va a una capa cacheada que solo se repinta si cambia algo
  // de lo que depende; encima se dibuja lo que se mueve. El bucle se detiene si no se ve.
  useEffect(() => {
    const c = lienzo.current!;
    const ctx = c.getContext("2d")!;
    const medir = process.env.NODE_ENV !== "production";

    // Las capas viven fuera del componente: al volver a montar el mapa (cambio de modo) no se repintan.
    if (!LIENZOS.fija) LIENZOS.fija = { lienzo: document.createElement("canvas"), clave: null };
    const fija = LIENZOS.fija;
    const fctx = fija.lienzo.getContext("2d")!;
    // Ciudad entera (zoom 1): rellena lo que la capa fija reutilizada no cubre al alejarse.
    if (!LIENZOS.general) LIENZOS.general = { lienzo: document.createElement("canvas"), clave: null };
    const general = LIENZOS.general;
    if (!LIENZOS.rotulos) LIENZOS.rotulos = document.createElement("canvas");
    const rotulos = LIENZOS.rotulos;
    const rctx = rotulos.getContext("2d")!;
    const gctx = general.lienzo.getContext("2d")!;

    // Tema: se lee del CSS al empezar y cada vez que cambian los ajustes o el sistema (nunca en cada fotograma).
    const tema = { oscuro: false, tinta: "#26211d", estados: ESTADOS_BASE };
    const leerTema = () => {
      const css = getComputedStyle(document.documentElement);
      const leer = (nombre: string, respaldo: string) => css.getPropertyValue(nombre).trim() || respaldo;
      tema.oscuro = css.getPropertyValue("color-scheme").includes("dark");
      tema.tinta = leer("--tinta", "#26211d");
      tema.estados = { bien: leer("--bien", ESTADOS_BASE.bien), regular: leer("--regular", ESTADOS_BASE.regular), mal: leer("--mal", ESTADOS_BASE.mal) };
    };
    leerTema();
    // Cambia con el panel de Ajustes y con el sistema (si la persona eligió «sistema»): src/lib/ajustes.ts.
    window.addEventListener(EVENTO_AJUSTES, leerTema);

    // Clave de la capa fija (un solo objeto, reutilizado en cada fotograma).
    const v0 = vivo.current;
    const vista: Clave = { k: 1, x: 0, y: 0, cw: 0, ch: 0, dpr: 1, zona: v0.zona, capa: v0.capa, zonas: v0.estado.zonas, noche: false, oscuro: false, tinta: "", hover: null };
    const guion: number[] = [0, 0];
    let ultK = transformacion.current.k, ultX = transformacion.current.x, ultY = transformacion.current.y;
    let ultimoMovimiento = -Infinity;
    let ultimoPintado = -Infinity;
    /** Pinta la ciudad entera (zoom 1) si ha cambiado algo de lo que depende. */
    const prepararGeneral = () => {
      const vg: Clave = { ...vista, k: 1, x: 0, y: 0, hover: null };
      if (vg.cw === 0 || (general.clave && !distinta(vg, general.clave))) return;
      if (general.lienzo.width !== c.width) general.lienzo.width = c.width;
      if (general.lienzo.height !== c.height) general.lienzo.height = c.height;
      pintarFija(gctx, vg);
      general.clave = vg;
    };
    // Se deja preparada en un momento libre, para que el primer alejamiento no dé un tirón.
    const ocioso = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    let idOcioso = 0;
    const prepararLuego = () => {
      if (idOcioso) return;
      const f = () => { idOcioso = 0; prepararGeneral(); };
      idOcioso = ocioso ? ocioso(f, { timeout: 2000 }) : window.setTimeout(f, 400);
    };

    let ultimo = performance.now();
    let frame = 0;
    let corriendo = false;
    let enPantalla = true;
    let acumMs = 0;
    let nMedidas = 0;
    const activo = () => !document.hidden && enPantalla;

    const dibujar = (ahora: number) => {
      const { estado, zona, capa, franja, reaccion, foco: focoCtx, flechas, focoPos, focoTexto, persona } = vivo.current;
      const noche = franja === "noche" || franja === "madrugada";
      const dt = Math.max(0, Math.min(0.1, (ahora - ultimo) / 1000));
      ultimo = ahora;
      // Quieto: sin latidos ni rayas en movimiento (movimiento reducido o animación en pausa). La gente no avanza en pausa.
      const quieto = movReducido.current || pausaRef.current;
      if (mundo.current && !pausaRef.current) {
        mundo.current = pasoMundo(mundo.current, grafo(), dt * VELOCIDAD);
        if (gente.current) pasoGente(grafo(), gente.current, dt * VELOCIDAD);
      }
      // La hora se escribe aunque esté en pausa (si no, en pausa desde el inicio el reloj quedaría vacío).
      if (mundo.current) {
        const minuto = Math.floor(mundo.current.reloj / 60);
        if (minuto !== minutoMostrado.current && relojRef.current) {
          // La hora se escribe directamente: sin re-render del mapa cada minuto simulado.
          minutoMostrado.current = minuto;
          relojRef.current.textContent = textoReloj(franja, mundo.current.reloj);
        }
      }

      const tIni = medir ? performance.now() : 0;
      const dpr = window.devicePixelRatio || 1;
      const r = { width: tam.current.w, height: tam.current.h };
      if (r.width === 0) { frame = requestAnimationFrame(dibujar); return; }
      if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
        c.width = Math.round(r.width * dpr);
        c.height = Math.round(r.height * dpr);
      }
      const s = r.width / W;
      const t = transformacion.current;
      const k = t.k;
      const enc = encimaRef.current;
      const tinta = tema.tinta;
      const pal = paletaDe(noche, tema.oscuro);

      // 1) Capa fija: solo se repinta si cambia zoom, tamaño, dpr, zona, indicador, estado.zonas, franja, tema o hover.
      vista.k = k; vista.x = t.x; vista.y = t.y;
      vista.cw = r.width; vista.ch = r.height; vista.dpr = dpr;
      vista.oscuro = tema.oscuro; vista.tinta = tinta;
      vista.zona = zona; vista.capa = capa; vista.zonas = estado.zonas; vista.noche = noche;
      vista.hover = enc?.tipo === "consell" ? enc.zona : null;
      if (k !== ultK || t.x !== ultX || t.y !== ultY) { ultimoMovimiento = ahora; ultK = k; ultX = t.x; ultY = t.y; }
      const c0 = fija.clave;
      let reutilizar = false;
      if (c0 && distinta(vista, c0)) {
        // Solo ha cambiado el encuadre y el mapa sigue moviéndose: se reutiliza la imagen escalada,
        // salvo que ya esté muy estirada y haga rato que no se repinta.
        const moviendo = ahora - ultimoMovimiento < QUIETO_MS;
        const estirada = Math.abs(Math.log(k / c0.k)) > Math.log(ESCALA_MAX) && ahora - ultimoPintado > 120;
        reutilizar = moviendo && !distintoFondo(vista, c0) && !estirada;
      }
      if (!reutilizar && (!c0 || distinta(vista, c0))) {
        if (fija.lienzo.width !== c.width) fija.lienzo.width = c.width;
        if (fija.lienzo.height !== c.height) fija.lienzo.height = c.height;
        pintarFija(fctx, vista);
        if (rotulos.width !== c.width) rotulos.width = c.width;
        if (rotulos.height !== c.height) rotulos.height = c.height;
        pintarRotulos(rctx, vista);
        fija.clave = { ...vista };
        ultimoPintado = ahora;
        prepararLuego();
      }

      // 2) Se copia la capa fija y encima va lo que se mueve.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      const cf = fija.clave!;
      // Transformación con la que se copian la capa fija y la de rótulos (escalada si se reutiliza).
      let bEsc = 1, bX = 0, bY = 0;
      if (!reutilizar) {
        ctx.drawImage(fija.lienzo, 0, 0);
      } else {
        const esc = k / cf.k;
        const ox = t.x - esc * cf.x, oy = t.y - esc * cf.y; // esquina de la imagen reutilizada, en px CSS
        const cubre = ox <= 0.5 && oy <= 0.5 && ox + esc * cf.cw >= r.width - 0.5 && oy + esc * cf.ch >= r.height - 0.5;
        if (!cubre) {
          // Al alejarse, la imagen no llega a los bordes: debajo va la ciudad entera.
          prepararGeneral();
          ctx.setTransform(k, 0, 0, k, t.x * dpr, t.y * dpr);
          ctx.drawImage(general.lienzo, 0, 0);
        }
        ctx.setTransform(esc, 0, 0, esc, ox * dpr, oy * dpr);
        ctx.drawImage(fija.lienzo, 0, 0);
        bEsc = esc; bX = ox * dpr; bY = oy * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(t.x, t.y);
      ctx.scale(k * s, k * s);
      const px = 1 / (k * s); // 1 píxel de pantalla en coordenadas base
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let marcarGente: ((i: number, etiqueta: boolean) => void) | null = null;
      // Gente anónima: un solo trazado con todos los puntos (mucho más barato que uno por persona).
      const nb = NODOS_BASE;
      if (gente.current && nb) {
        // Algo más pequeños que los 40 vecinos al ver la ciudad entera (si no, taparían el mapa); al acercarse, iguales.
        const escala = Math.min(1.8, 0.45 + k / 4.5) * px;
        const rg = 4 * escala;
        const animosT = animosResidentes();
        // Lo que se ve, en coordenadas base, para no trazar a quien está fuera de pantalla.
        const vx0 = -t.x / (k * s) - 5 * rg, vy0 = -t.y / (k * s) - 5 * rg;
        const vx1 = (r.width - t.x) / (k * s) + 5 * rg, vy1 = (r.height - t.y) / (k * s) + 5 * rg;
        // Tres trazados (uno por color de ánimo), con el mismo aspecto que los vecinos modelados.
        ctx.strokeStyle = pal.bordePersona;
        ctx.lineWidth = 0.6 * px;
        const lista = gente.current.lista;
        for (let tramo = 0; tramo < 3; tramo++) {
          ctx.fillStyle = tramo === 0 ? tema.estados.mal : tramo === 1 ? tema.estados.regular : tema.estados.bien;
          ctx.beginPath();
          for (let i = 0; i < lista.length; i++) {
            const a = animoDe(i, animosT);
            if ((a < 35 ? 0 : a < 55 ? 1 : 2) !== tramo) continue;
            const p = lista[i];
            const pt = baseTranseunte(p, nb); const x = pt[0], y = pt[1];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const radio = (p.espera > 0 ? 3.4 : 4) * escala;
            ctx.moveTo(x + radio, y);
            ctx.arc(x, y, radio, 0, Math.PI * 2);
          }
          ctx.fill();
          ctx.stroke();
        }
        // Resaltado: la persona bajo el ratón y la que se sigue (anillo y su perfil).
        const marcar = (i: number, etiqueta: boolean) => {
          const p = gente.current!.lista[i];
          if (!p) return;
          const pt = baseTranseunte(p, nb); const x = pt[0], y = pt[1];
          ctx.fillStyle = colorAnimo(animoDe(i, animosT), tema.estados);
          ctx.strokeStyle = pal.bordePersona;
          ctx.lineWidth = 0.8 * px;
          ctx.beginPath(); ctx.arc(x, y, rg * 1.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "#b3261e";
          ctx.lineWidth = 2 * px;
          ctx.beginPath(); ctx.arc(x, y, rg * 1.7 + 4 * px, 0, Math.PI * 2); ctx.stroke();
          if (etiqueta) {
            const texto = habitanteDe(i).nombre.split(" ")[0] ?? persona;
            ctx.font = `600 ${11 * px}px system-ui`;
            ctx.textAlign = "center";
            ctx.lineWidth = 3 * px;
            ctx.strokeStyle = pal.halo;
            ctx.strokeText(texto, x, y - rg * 1.7 - 10 * px);
            ctx.fillStyle = pal.texto;
            ctx.fillText(texto, x, y - rg * 1.7 - 10 * px);
          }
        };
        marcarGente = marcar;
      }
      // Coches (a escala real, con un mínimo visible) con su conductor dentro; luego personas a pie.
      const agentes = mundo.current?.agentes ?? SIN_AGENTES;
      for (const a of agentes) {
        if (a.tipo !== "coche") continue;
        const conductor = a.conductor ? VECINO_POR_ID.get(a.conductor) : undefined;
        const aparcado = a.estado === "aparcado";
        const furgo = Boolean(a.furgoneta);
        const largo = Math.max((furgo ? 5.6 : 4.4) / METROS_POR_UNIDAD, 7 * px);
        const ancho = Math.max((furgo ? 2.1 : 1.85) / METROS_POR_UNIDAD, 3.4 * px);
        const { p, rumbo } = posicionAgente(a, grafo());
        const [x, y] = proyectar(p);
        const hov = enc?.tipo === "coche" && enc.id === a.id;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-rumbo); // el lienzo tiene la y hacia abajo
        ctx.globalAlpha = aparcado ? 0.55 : 1;
        ctx.fillStyle = conductor ? COLOR_CONSELL[conductor.zona_casa] : "#5d6470";
        ctx.strokeStyle = hov ? pal.texto : "rgba(0,0,0,.45)";
        ctx.lineWidth = (hov ? 2 : 0.8) * px;
        ctx.beginPath();
        ctx.roundRect(-largo / 2, -ancho / 2, largo, ancho, Math.min(largo, ancho) * 0.25);
        ctx.fill();
        ctx.stroke();
        // Parabrisas y, si va en marcha, la cabeza del conductor (color = su ánimo).
        ctx.fillStyle = "rgba(20,30,45,.55)";
        ctx.fillRect(largo * 0.12, -ancho * 0.38, largo * 0.16, ancho * 0.76);
        if (!aparcado && conductor) {
          ctx.fillStyle = colorAnimo(estado.vecinos[conductor.id]?.animo ?? 50, tema.estados);
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 0.8 * px;
          ctx.beginPath();
          ctx.arc(-largo * 0.05, ancho * 0.18, ancho * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (noche && !aparcado) {
          ctx.fillStyle = "rgba(255,240,180,.35)";
          ctx.beginPath();
          ctx.moveTo(largo / 2, -ancho / 2);
          ctx.lineTo(largo * 1.5, -ancho);
          ctx.lineTo(largo * 1.5, ancho);
          ctx.lineTo(largo / 2, ancho / 2);
          ctx.fill();
        }
        ctx.restore();
      }
      const nombres: (string | number)[] = []; // nombre, x, y de los vecinos rotulados (se escriben al final)
      for (const a of agentes) {
        if (a.tipo !== "persona") continue;
        const pos = posicionAgente(a, grafo());
        if (pos.enCoche) continue; // va dentro de su coche
        const [x, y] = proyectar(pos.p);
        const hov = enc?.tipo === "vecino" && enc.id === a.id;
        const color = colorAnimo(estado.vecinos[a.id]?.animo ?? 50, tema.estados);
        const rad = (hov ? 6 : pos.parado ? 3.4 : 4) * Math.min(1.8, 0.8 + k / 5) * px;
        ctx.fillStyle = color;
        ctx.strokeStyle = pal.bordePersona;
        ctx.lineWidth = 0.8 * px;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (k > 5 || hov) {
          const pila = PILA_POR_ID.get(a.id);
          if (pila) nombres.push(pila, x, y);
        }
      }

      // 3) Encima de la gente, lo importante: rótulos del mapa, avisos de situación, flechas, foco,
      //    nombres de los vecinos y la persona señalada o seguida.
      ctx.save();
      ctx.setTransform(bEsc, 0, 0, bEsc, bX, bY);
      ctx.drawImage(rotulos, 0, 0);
      ctx.restore();
      // Situación abierta: círculo rojo que late.
      const zs = estado.situacion?.zona;
      const ps = zs ? PIEZA_POR_ZONA.get(zs) : undefined;
      if (ps) {
        const latido = quieto ? 1 : 1 + 0.25 * Math.sin(ahora / 250);
        ctx.fillStyle = "rgba(200,40,40,.25)";
        ctx.beginPath(); ctx.arc(ps.centro[0], ps.centro[1] - 22 * px, 13 * latido * px, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c62828";
        ctx.beginPath(); ctx.arc(ps.centro[0], ps.centro[1] - 22 * px, 8 * px, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `800 ${11 * px}px system-ui`;
        ctx.fillText("!", ps.centro[0], ps.centro[1] - 22 * px);
      }
      // Flechas de desplazamiento: el problema se ha ido de un consell a otro.
      for (const fl of flechas) {
        ctx.strokeStyle = "rgba(200,40,40,.85)";
        ctx.lineWidth = 3 * px;
        guion[0] = 8 * px;
        guion[1] = 6 * px;
        ctx.setLineDash(guion);
        ctx.lineDashOffset = quieto ? 0 : -ahora / 40 * px;
        ctx.beginPath(); ctx.moveTo(fl.ax, fl.ay); ctx.quadraticCurveTo(fl.mx, fl.my, fl.bx, fl.by); ctx.stroke();
        ctx.setLineDash(SIN_GUION);
        ctx.fillStyle = "rgba(200,40,40,.9)";
        ctx.beginPath();
        ctx.moveTo(fl.bx, fl.by);
        ctx.lineTo(fl.bx - 12 * px * Math.cos(fl.ang - 0.45), fl.by - 12 * px * Math.sin(fl.ang - 0.45));
        ctx.lineTo(fl.bx - 12 * px * Math.cos(fl.ang + 0.45), fl.by - 12 * px * Math.sin(fl.ang + 0.45));
        ctx.fill();
      }
      // Foco de la situación: donde se junta la gente.
      if (focoPos) {
        const fx = focoPos[0], fy = focoPos[1];
        const r0 = 14 * px * (quieto ? 1 : 1 + 0.3 * Math.sin(ahora / 300));
        ctx.fillStyle = reaccion ? "rgba(79,154,58,.18)" : "rgba(200,40,40,.16)";
        ctx.strokeStyle = reaccion ? "rgba(79,154,58,.9)" : "rgba(200,40,40,.9)";
        ctx.lineWidth = 2 * px;
        ctx.beginPath(); ctx.arc(fx, fy, Math.max(r0, 18 / METROS_POR_UNIDAD), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (k > 1.5 && focoCtx) {
          ctx.font = `700 ${11 * px}px system-ui`;
          ctx.textAlign = "center";
          ctx.lineWidth = 3 * px;
          ctx.strokeStyle = pal.halo;
          ctx.strokeText(focoTexto, fx, fy - 22 * px);
          ctx.fillStyle = reaccion ? pal.focoBien : pal.focoMal;
          ctx.fillText(focoTexto, fx, fy - 22 * px);
        }
      }
      ctx.font = `600 ${10 * px}px system-ui`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3 * px;
      for (let n = 0; n < nombres.length; n += 3) {
        const pila = nombres[n] as string, nx = nombres[n + 1] as number, ny = nombres[n + 2] as number;
        ctx.strokeStyle = pal.halo;
        ctx.strokeText(pila, nx, ny - 12 * px);
        ctx.fillStyle = pal.texto;
        ctx.fillText(pila, nx, ny - 12 * px);
      }
      if (marcarGente) {
        if (enc?.tipo === "transeunte") marcarGente(enc.i, false);
        if (seguido.current !== null) marcarGente(seguido.current, true);
      }

      if (medir) {
        acumMs += performance.now() - tIni;
        if (++nMedidas === 60) {
          (window as unknown as { __mapaMs?: number }).__mapaMs = acumMs / 60;
          acumMs = 0;
          nMedidas = 0;
        }
      }
      if (activo()) frame = requestAnimationFrame(dibujar);
      else corriendo = false;
    };

    const arrancar = () => {
      if (corriendo || !activo()) return;
      corriendo = true;
      ultimo = performance.now(); // sin salto grande tras una pausa (y dt se limita igualmente)
      frame = requestAnimationFrame(dibujar);
    };
    const parar = () => { cancelAnimationFrame(frame); corriendo = false; };
    const alVisibilidad = () => (activo() ? arrancar() : parar());
    // Solo se dibuja con la pestaña visible y el mapa en pantalla.
    const observador = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      if (enPantalla) arrancar();
      else parar();
    });
    observador?.observe(c);
    document.addEventListener("visibilitychange", alVisibilidad);
    arrancar();

    return () => {
      parar();
      if (idOcioso) (window.cancelIdleCallback ?? window.clearTimeout)(idOcioso);
      observador?.disconnect();
      document.removeEventListener("visibilitychange", alVisibilidad);
      window.removeEventListener(EVENTO_AJUSTES, leerTema);
    };
  }, []);

  // Qué hay bajo el puntero. `mx`, `my`: offsetX/offsetY del canvas (px CSS). Sin getBoundingClientRect: fuerza el layout en cada movimiento.
  const buscar = (mx: number, my: number): Encima => {
    const ancho = tam.current.w;
    const t = transformacion.current, s = ancho / W;
    const bx = (mx - t.x) / t.k / s, by = (my - t.y) / t.k / s;
    // El globo se centra en el puntero, pero sin salirse por los lados del mapa.
    const gx = Math.min(Math.max(mx, 120), ancho - 120);
    const radio = 9 / (t.k * s);
    for (const a of mundo.current?.agentes ?? []) {
      if (a.tipo !== "persona") continue;
      const pos = posicionAgente(a, grafo());
      if (pos.enCoche) continue;
      const [x, y] = proyectar(pos.p);
      if ((x - bx) ** 2 + (y - by) ** 2 < radio * radio) return { tipo: "vecino", id: a.id, motivo: a.motivo, x: gx, y: my };
    }
    for (const a of mundo.current?.agentes ?? []) {
      if (a.tipo !== "coche" || !a.conductor) continue;
      const [x, y] = proyectar(posicionAgente(a, grafo()).p);
      if ((x - bx) ** 2 + (y - by) ** 2 < radio * radio) return { tipo: "coche", id: a.id, conductor: a.conductor, aparcado: a.estado === "aparcado", x: gx, y: my };
    }
    const nb = NODOS_BASE;
    // Con la ciudad entera a la vista, un clic elige consell (si no, la multitud lo taparía); al acercarse, se puede
    // elegir a cualquier persona. Los 40 vecinos protagonistas se pueden elegir siempre (arriba).
    if (gente.current && nb && t.k >= ZOOM_GENTE) {
      let mejor = -1, mejorD = radio * radio;
      gente.current.lista.forEach((p, i) => {
        const pt = baseTranseunte(p, nb); const x = pt[0], y = pt[1];
        const d = (x - bx) ** 2 + (y - by) ** 2;
        if (d < mejorD) { mejorD = d; mejor = i; }
      });
      if (mejor >= 0) {
        const p = gente.current.lista[mejor];
        const h = habitanteDe(mejor);
        return {
          tipo: "transeunte", id: `T${mejor}`, i: mejor, nombre: `${h.nombre}, ${h.edad}`, perfil: nombrePerfil.get(p.perfil) ?? tm.persona,
          zona: nombreZona(h.zona_casa, idioma), actividad: actividadTranseunte(p, tm.actividad),
          animo: Math.round(animoDe(mejor, animosResidentes())), x: gx, y: my,
        };
      }
    }
    // Consell bajo el puntero: se prueba su trazo (Path2D ya hecho, en coordenadas base). Primero los urbanos.
    const prueba = contextoPrueba();
    const pieza = CONSELLS_XY.find((p) => p.zona !== "Z13" && prueba.isPointInPath(p.path, bx, by))
      ?? CONSELLS_XY.find((p) => prueba.isPointInPath(p.path, bx, by));
    return pieza ? { tipo: "consell", zona: pieza.zona, x: gx, y: my } : null;
  };

  /** Procesa el último movimiento del puntero: qué hay bajo él y el globo. Se llama como mucho una vez por fotograma. */
  const procesarPuntero = () => {
    turnoPuntero.current = 0;
    const p = puntero.current;
    if (!p) return;
    const e = buscar(p.x, p.y);
    const antes = encimaRef.current;
    encimaRef.current = e;
    const mismo = !!antes && !!e && antes.tipo === e.tipo
      && (e.tipo === "consell" ? (antes as { zona: string }).zona === e.zona : (antes as { id: string }).id === (e as { id: string }).id);
    if (mismo && globoRef.current) {
      // Lo mismo bajo el puntero: solo se mueve el globo, sin re-render.
      globoRef.current.style.left = `${e!.x}px`;
      globoRef.current.style.top = `${e!.y - 12}px`;
      return;
    }
    if (antes !== null || e !== null) setEncima(e);
  };
  const enMovimiento = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    // Los movimientos se guardan y se procesan en el siguiente fotograma: aunque lleguen más, se mira una vez por pintado.
    puntero.current = { x: ev.nativeEvent.offsetX, y: ev.nativeEvent.offsetY };
    if (!turnoPuntero.current) turnoPuntero.current = requestAnimationFrame(procesarPuntero);
  };
  const alPulsar = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    if (ev.defaultPrevented) return;
    // Si hay un movimiento pendiente en este fotograma, se mira antes de elegir.
    if (turnoPuntero.current) { cancelAnimationFrame(turnoPuntero.current); procesarPuntero(); }
    const e = encimaRef.current;
    if (!e) return;
    if (e.tipo === "vecino") elegirVecino(e.id);
    else if (e.tipo === "coche") elegirVecino(e.conductor);
    else if (e.tipo === "transeunte") {
      // Abre su ficha y el mapa la sigue mientras camina.
      seguido.current = e.i;
      elegirHabitante(habitanteDe(e.i));
    }
    else elegirZona(zona === e.zona ? null : e.zona);
  };
  const acercar = (factor: number) => {
    const c = lienzo.current, z = comportamiento.current;
    if (c && z) select(c).call(z.scaleBy, factor);
  };
  /** Desplaza la vista un cuarto del lado menor del mapa (en píxeles de pantalla): los cuatro botones de flecha. */
  const desplazar = (dx: number, dy: number) => {
    const c = lienzo.current, z = comportamiento.current;
    if (!c || !z) return;
    const paso = Math.round(Math.min(tam.current.w, tam.current.h) / 4);
    select(c).call(z.translateBy, dx * paso, dy * paso);
  };

  const vecinoEncima = encima?.tipo === "vecino" ? datos.vecinos.find((v) => v.id === encima.id) : null;
  const consellEncima = encima?.tipo === "consell" ? encima.zona : null;
  const motivoEncima = encima?.tipo === "vecino" && encima.motivo ? traducirMotivo(encima.motivo, idioma) : undefined;
  const cocheEncima = encima?.tipo === "coche" ? encima : null;
  const transeunteEncima = encima?.tipo === "transeunte" ? encima : null;
  const conductorEncima = cocheEncima ? datos.vecinos.find((v) => v.id === cocheEncima.conductor) : null;

  const contenido = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {/* En móvil, las cuatro franjas en una rejilla de ancho completo (todas a la vista); desde sm, en fila. */}
        <div className="grid w-full min-w-0 grid-cols-4 gap-1 sm:flex sm:w-auto sm:flex-1" role="group" aria-label={tm.franja}>
          {FRANJAS.map((f) => {
            const I = ICONO_FRANJA[f];
            const activa = franja === f;
            return (
              // El botón da la altura táctil (36 px en móvil); la pastilla se ve como siempre desde sm (en móvil, icono encima).
              <button key={f} type="button" onClick={() => setFranja(f)} aria-pressed={activa}
                className="inline-flex min-h-9 min-w-0 items-center justify-center whitespace-nowrap rounded-full sm:min-h-0 sm:w-auto">
                <span className={`inline-flex min-h-6 w-full flex-col items-center justify-center gap-0.5 rounded-full border px-1 py-0.5 text-xs font-medium leading-4 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-2.5 sm:leading-5 ${activa ? "border-tinta bg-tinta text-papel" : "border-borde bg-papel text-tinta hover:bg-hundido"}`}>
                  <I aria-hidden className="size-3.5" />{tc.franjas[f]}
                </span>
              </button>
            );
          })}
        </div>
        {/* En móvil, el reloj y la pausa van en su propia fila, a la derecha. */}
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums" title={tm.reloj}><Clock aria-hidden className="size-3.5" /><span ref={relojRef} /></span>
          <button type="button" onClick={() => setPausa((p) => !p)} aria-label={pausa ? tm.reanudar : tm.pausar} title={pausa ? tm.reanudar : tm.pausar}
            className="boton boton-secundario size-9 p-0 sm:size-7">
            {pausa ? <Play aria-hidden className="size-3.5" /> : <Pause aria-hidden className="size-3.5" />}
          </button>
        </div>
      </div>
      <div ref={caja} className="relative rounded-xl overflow-hidden border border-borde" style={{ aspectRatio: `${W}/${H}` }}>
        <canvas ref={lienzo} className={`block w-full h-full touch-none ${encima ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
          onPointerMove={enMovimiento}
          onPointerLeave={() => { cancelAnimationFrame(turnoPuntero.current); turnoPuntero.current = 0; puntero.current = null; encimaRef.current = null; setEncima(null); }}
          onClick={alPulsar}
          role="img" aria-label={`${tm.mapaAria(datos.zonas.length, nombreIndicador(capa, idioma), datos.vecinos.length)} ${zona ? tm.verZona(nombreZona(zona, idioma)) : tm.verCiudad} ${tm.ayudaTeclado}`} />
        {/* Tooltip */}
        {encima && (
          <div ref={globoRef} className="pointer-events-none absolute z-10 tarjeta px-2.5 py-1.5 text-xs shadow-tarjeta -translate-x-1/2 -translate-y-full" style={{ left: encima.x, top: encima.y - 12 }}>
            {vecinoEncima ? (
              <><strong>{vecinoEncima.nombre}</strong><br />{datos.perfiles.find((p) => p.id === vecinoEncima.perfil)?.nombre} · {tm.animo(estado.vecinos[vecinoEncima.id].animo)}
                {motivoEncima && <><br /><span className="font-semibold">{motivoEncima}</span></>}<br /><span className="text-suave">{tm.verFicha}</span></>
            ) : cocheEncima && conductorEncima ? (
              <><strong>{tm.cocheDe(conductorEncima.nombre)}</strong><br />{cocheEncima.aparcado ? tm.aparcado : tm.conduciendo}<br /><span className="text-suave">{tm.verFicha}</span></>
            ) : transeunteEncima ? (
              <><strong>{transeunteEncima.nombre}</strong><br />{transeunteEncima.perfil} · {tm.animo(transeunteEncima.animo)}<br />
                {transeunteEncima.zona} · {transeunteEncima.actividad}<br />
                <span className="text-suave">{tm.verFicha}</span></>
            ) : consellEncima ? (
              <><strong>{nombreZona(consellEncima, idioma)}</strong><br />{nombreIndicador(capa, idioma)}: {Math.round(estado.zonas[consellEncima][capa])}{estado.situacion?.zona === consellEncima ? <><br /><span className="text-acento font-semibold">{tm.situacionAbierta}</span></> : null}</>
            ) : null}
          </div>
        )}
        {/* Zoom arriba a la derecha; desplazamiento abajo a la derecha. Todo con botón: no depende del ratón ni de arrastrar. */}
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          <button type="button" onClick={() => acercar(1.6)} className="boton boton-secundario size-10 p-0 sm:size-8" aria-label={tm.acercar}><Plus aria-hidden className="size-4" /></button>
          <button type="button" onClick={() => acercar(1 / 1.6)} className="boton boton-secundario size-10 p-0 sm:size-8" aria-label={tm.alejar}><Minus aria-hidden className="size-4" /></button>
        </div>
        <div className="absolute right-2 bottom-2 grid grid-cols-3 gap-1">
          <span aria-hidden />
          <button type="button" onClick={() => desplazar(0, 1)} className="boton boton-secundario size-8 p-0" aria-label={tm.arriba}><ArrowUp aria-hidden className="size-4" /></button>
          <span aria-hidden />
          <button type="button" onClick={() => desplazar(1, 0)} className="boton boton-secundario size-8 p-0" aria-label={tm.izquierda}><ArrowLeft aria-hidden className="size-4" /></button>
          <span aria-hidden />
          <button type="button" onClick={() => desplazar(-1, 0)} className="boton boton-secundario size-8 p-0" aria-label={tm.derecha}><ArrowRight aria-hidden className="size-4" /></button>
          <span aria-hidden />
          <button type="button" onClick={() => desplazar(0, -1)} className="boton boton-secundario size-8 p-0" aria-label={tm.abajo}><ArrowDown aria-hidden className="size-4" /></button>
          <span aria-hidden />
        </div>
        <div className="absolute left-2 bottom-2 tarjeta px-2 py-1 text-xs flex flex-wrap gap-x-3 gap-y-0.5 items-center">
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-bien inline-block" /> {tm.leyenda.bien}</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-regular inline-block" /> {tm.leyenda.regular}</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-mal inline-block" /> {tm.leyenda.mal}</span>
        </div>
        {/* Los 15 consells, cada uno como botón que lo elige. Para teclado y lectores de pantalla: va recortada hasta que un botón tiene el foco; entonces se ve encima del mapa, arriba a la izquierda. */}
        <div className="absolute left-2 top-2 bottom-2 z-10 max-w-[calc(100%-1rem)] overflow-y-auto overscroll-contain">
          <ul className="sr-only focus-within:not-sr-only focus-within:border rounded-2xl border-borde bg-papel shadow-tarjeta" aria-label={tm.listaConsells}>
            {datos.zonas.map((z) => (
              <li key={z.id} className="p-1.5">
                <button type="button" aria-pressed={zona === z.id} onClick={() => elegirZona(z.id)}
                  className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-tinta hover:bg-hundido aria-pressed:bg-tinta aria-pressed:text-papel">
                  {tm.consell(z.consell, z.nombre, nombreIndicador(capa, idioma), Math.round(estado.zonas[z.id][capa]))}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {resumen.length > 0 && (
        <div className="rounded-xl bg-hundido p-3" data-demo="calle">
          {resumen.length > 1 && <h3 className="text-xs font-semibold text-suave mb-1">{tm.calleAhora}</h3>}
          <ul className="space-y-1 text-sm">
            {resumen.slice(0, 3).map((r, i) => (
              <li key={i} className="flex gap-2">
                {(() => { const I = ICONO_FRASE[r.tipo] ?? Smile; return <I aria-hidden className="mt-0.5 size-4 shrink-0 text-suave" />; })()}
                <button type="button" className="min-h-6 text-left hover:underline" onClick={() => elegirZona(r.zona)}>{r.texto}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-2xs text-suave">© OpenStreetMap contributors · {tm.limites}</p>
    </div>
  );

  if (compacto) return contenido;
  return (
    <Tarjeta titulo={tm.titulo}
      acciones={
        <select className="border border-borde rounded-lg px-2 py-1 text-base sm:text-sm bg-papel" value={capa} onChange={(e) => elegirCapa(e.target.value as Capa)} aria-label={tm.indicador}>
          {CAPAS.map((c) => <option key={c} value={c}>{nombreIndicador(c, idioma)}</option>)}
        </select>
      }>
      {contenido}
    </Tarjeta>
  );
}
