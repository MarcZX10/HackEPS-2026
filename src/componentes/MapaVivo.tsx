"use client";
// Mapa vivo de Lleida: calles, parques y río reales (OpenStreetMap, guardados en docs/datos/mapa),
// los 15 consells coloreados por el indicador elegido y los vecinos caminando por las calles según
// su rutina y la franja del día. Todo en un <canvas> con zoom y arrastre (d3-zoom).
// Pasar el ratón: nombre del consell o del vecino. Clic: elige el consell o abre la ficha del vecino.

import { useEffect, useMemo, useRef, useState } from "react";
import { geoContains, geoMercator, geoPath, geoArea, type GeoPermissibleObjects } from "d3-geo";
import { select } from "d3-selection";
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3-zoom";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import consellsJson from "../../docs/datos/mapa/consells.json";
import segreJson from "../../docs/datos/mapa/segre.json";
import callesJson from "../../docs/datos/mapa/calles.json";
import { DATOS, buscarSituacion, type Estado, type Franja } from "@/motor";
import { usePartida, type Capa } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR, calidad, nombreZona } from "@/lib/consells";
import type { Calle, Punto } from "@/lib/caminantes";
import { crearGrafo } from "@/lib/red-calles";
import { ANCHO_CALLE, actualizarContexto, crearMundo, pasoMundo, posicionAgente, puntoFoco, resumenCalle, type ContextoCalle, type Mundo } from "@/lib/peatones";
import vecindadJson from "../../docs/datos/mapa/vecindad.json";
import { Tarjeta } from "./ui";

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
const GRAFO = crearGrafo(CALLES.calles);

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
  centro: (f.properties.zona === "Z13" ? [W * 0.06, H * 0.07] : RUTA_CANVAS.centroid(f as GeoPermissibleObjects)) as [number, number],
  caja: RUTA_CANVAS.bounds(f as GeoPermissibleObjects),
}));

// Grosor de calle por tipo (en píxeles de pantalla a zoom 1).
const GROSOR: Record<string, number> = { trunk: 3.2, primary: 2.8, secondary: 2.2, tertiary: 1.8, unclassified: 1.2, residential: 1.1, living_street: 1.1, pedestrian: 1.4 };

const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];
const NOMBRE_FRANJA: Record<Franja, string> = { manana: "🌅 Mañana", tarde: "🌇 Tarde", noche: "🌙 Noche", madrugada: "🌌 Madrugada" };
const CAPAS: Capa[] = ["convivencia", "ruido", "seguridad_noche", "inclusion", "limpieza", "confianza", "actividad"];
/** Velocidades del reloj de simulación (1 = tiempo real). */
const VELOCIDADES = [1, 5, 20] as const;
/** Hora a la que empieza cada franja (para el reloj). */
const HORA_FRANJA: Record<Franja, number> = { manana: 9, tarde: 17, noche: 22, madrugada: 3 };
/** Metros que mide una unidad del dibujo base (para dibujar coches a escala). */
const METROS_POR_UNIDAD = (() => {
  const o = GRAFO.origen;
  const a = PROY(o) as [number, number];
  const b = PROY([o[0] + 100 / (111320 * Math.cos((o[1] * Math.PI) / 180)), o[1]]) as [number, number];
  return 100 / Math.hypot(b[0] - a[0], b[1] - a[1]);
})();

const colorAnimo = (a: number) => (a < 35 ? "#c8463d" : a < 55 ? "#d29a22" : "#4f9a3a");
function colorIndicador(q: number, alfa: number) {
  return `hsl(${Math.round((q / 100) * 120)} 65% 48% / ${alfa})`;
}

type Encima =
  | { tipo: "vecino"; id: string; motivo?: string; x: number; y: number }
  | { tipo: "coche"; id: string; conductor: string; aparcado: boolean; x: number; y: number }
  | { tipo: "consell"; zona: string; x: number; y: number }
  | null;

export function MapaVivo({ compacto = false }: { compacto?: boolean }) {
  const { estado, zona, capa, elegirZona, elegirCapa, elegirVecino, resultado } = usePartida();
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const transformacion = useRef<ZoomTransform>(zoomIdentity);
  const comportamiento = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const mundo = useRef<Mundo | null>(null);
  const minutoMostrado = useRef(-1);
  const encimaRef = useRef<Encima>(null);
  const [franja, setFranja] = useState<Franja>("tarde");
  const [encima, setEncima] = useState<Encima>(null);
  const [verGente, setVerGente] = useState(true);
  const [verCoches, setVerCoches] = useState(true);
  const [velocidad, setVelocidad] = useState<(typeof VELOCIDADES)[number]>(1);
  const [reloj, setReloj] = useState(0);
  const [cuantos, setCuantos] = useState(0);
  const [resumen, setResumen] = useState<ReturnType<typeof resumenCalle>>([]);
  const reaccionDesde = useRef<{ clave: string; reloj: number } | null>(null);

  // Contexto de la calle: indicadores, situación abierta (foco), reacción a la última decisión y desplazamientos.
  const contexto = useMemo<ContextoCalle>(() => {
    const sit = buscarSituacion(DATOS, estado.situacion?.id);
    const ctx: ContextoCalle = {
      zonas: estado.zonas,
      vecindad: VECINDAD,
      desplazamientos: ((estado as Estado & { desplazamientos?: { turno: number; desde: string; a: string }[] }).desplazamientos ?? [])
        .filter((d) => estado.turno - d.turno <= 6) // las flechas se ven 6 semanas
        .map((d) => ({ desde: d.desde, a: d.a })),
    };
    if (sit && estado.situacion) ctx.foco = { zona: estado.situacion.zona, titulo: sit.titulo, perfiles: sit.perfiles };
    if (resultado) {
      const sr = buscarSituacion(DATOS, resultado.situacionId);
      const op = sr?.opciones.find((o) => o.id === resultado.opcionId);
      if (op) {
        // «desde» se fija en el efecto (no se pueden leer refs durante el render).
        ctx.reaccion = { zona: resultado.zona, tipo: op.tipo ?? "mixta", efectos: op.efectos, desde: 0 };
        ctx.foco = { zona: resultado.zona, titulo: sr!.titulo, perfiles: sr!.perfiles };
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
  const foco = useMemo(() => (contexto.foco ? puntoFoco(GRAFO, CALLES.plazas, contexto.foco.zona) : null), [contexto.foco]);

  const animos = useMemo(() => Object.fromEntries(Object.entries(estado.vecinos).map(([id, v]) => [id, v.animo])), [estado.vecinos]);

  // Crea el mundo (personas y coches) al cambiar la franja, el ánimo o la semana.
  useEffect(() => {
    mundo.current = crearMundo({
      grafo: GRAFO, vecinos: DATOS.vecinos, animos, franja, semilla: estado.turno * 7 + 3,
      plazas: CALLES.plazas, parques: CALLES.parques, coches: 14, contexto: conDesde(contexto),
    });
    setCuantos(mundo.current.agentes.filter((a) => a.tipo === "persona").length);
  }, [franja, animos, estado.turno]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al decidir o cambiar la situación, la gente cambia de plan desde donde está (sin teletransportarse).
  useEffect(() => {
    if (mundo.current) mundo.current = actualizarContexto(mundo.current, GRAFO, conDesde(contexto), CALLES.plazas, CALLES.parques);
  }, [contexto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resumen de lo que pasa en la calle, cada 2 s.
  useEffect(() => {
    const id = setInterval(() => { if (mundo.current) setResumen(resumenCalle(mundo.current, contexto)); }, 2000);
    return () => clearInterval(id);
  }, [contexto]);

  // Zoom y arrastre.
  useEffect(() => {
    const c = lienzo.current!;
    const z = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, 14])
      .on("zoom", (e) => { transformacion.current = e.transform; });
    comportamiento.current = z;
    const sel = select(c);
    sel.call(z).on("dblclick.zoom", null);
    const ajustarLimites = () => {
      const r = c.getBoundingClientRect();
      z.extent([[0, 0], [r.width, r.height]]).translateExtent([[0, 0], [r.width, r.height]]);
    };
    ajustarLimites();
    const ro = new ResizeObserver(ajustarLimites);
    ro.observe(c);
    return () => { ro.disconnect(); sel.on(".zoom", null); };
  }, []);

  // Al elegir un consell, el mapa se acerca a él (y se aleja al volver a la media).
  useEffect(() => {
    const c = lienzo.current, z = comportamiento.current;
    if (!c || !z) return;
    const r = c.getBoundingClientRect();
    const s = r.width / W;
    let destino = zoomIdentity;
    const pieza = CONSELLS_XY.find((p) => p.zona === zona);
    if (pieza && zona !== "Z13") {
      const [[x0, y0], [x1, y1]] = pieza.caja;
      const k = Math.min(8, 0.8 / Math.max((x1 - x0) / W, (y1 - y0) / H));
      const cx = ((x0 + x1) / 2) * s, cy = ((y0 + y1) / 2) * s;
      destino = zoomIdentity.translate(r.width / 2 - k * cx, r.height / 2 - k * cy).scale(k);
    }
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
  }, [zona]);

  // Bucle de dibujo y animación.
  useEffect(() => {
    const c = lienzo.current!;
    const ctx = c.getContext("2d")!;
    let id = 0;
    let ultimo = performance.now();
    const css = getComputedStyle(document.documentElement);
    const oscuro = css.getPropertyValue("color-scheme").includes("dark");
    const noche = franja === "noche" || franja === "madrugada";
    const tinta = css.getPropertyValue("--tinta").trim() || "#26211d";

    const dibujar = (ahora: number) => {
      const dt = Math.min(0.1, (ahora - ultimo) / 1000);
      ultimo = ahora;
      if (mundo.current) {
        mundo.current = pasoMundo(mundo.current, GRAFO, dt * velocidad);
        const minuto = Math.floor(mundo.current.reloj / 60);
        if (minuto !== minutoMostrado.current) { minutoMostrado.current = minuto; setReloj(mundo.current.reloj); }
      }

      const dpr = window.devicePixelRatio || 1;
      const r = c.getBoundingClientRect();
      if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) {
        c.width = Math.round(r.width * dpr);
        c.height = Math.round(r.height * dpr);
      }
      const s = r.width / W;
      const t = transformacion.current;
      const k = t.k;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      ctx.fillStyle = noche ? "#1d2333" : oscuro ? "#24211e" : "#efe6d6";
      ctx.fillRect(0, 0, r.width, r.height);
      ctx.translate(t.x, t.y);
      ctx.scale(k * s, k * s);
      const px = 1 / (k * s); // 1 píxel de pantalla en coordenadas base

      // Consells coloreados por el indicador.
      for (const p of CONSELLS_XY) {
        const v = estado.zonas[p.zona]?.[capa] ?? 50;
        const atenuado = zona !== null && zona !== p.zona;
        ctx.fillStyle = colorIndicador(calidad(capa, v), atenuado ? 0.08 : p.zona === zona ? 0.32 : 0.22);
        ctx.fill(p.path);
      }
      // Parques.
      ctx.fillStyle = noche ? "rgba(70,120,70,.45)" : "rgba(108,160,90,.55)";
      for (const pq of PARQUES_XY) {
        ctx.beginPath();
        pq.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
      }
      // Calles: borde y relleno.
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const pasada of [0, 1]) {
        for (const cl of CALLES_XY) {
          // Anchura real de la calle en metros, con un mínimo visible cuando se ve la ciudad entera.
          const real = (ANCHO_CALLE[cl.t] ?? 9) / METROS_POR_UNIDAD;
          const g = Math.max((GROSOR[cl.t] ?? 1) * px, real);
          ctx.strokeStyle = pasada === 0 ? (noche ? "#0f131d" : "rgba(120,104,84,.55)") : noche ? "#566078" : "#fffdf8";
          ctx.lineWidth = pasada === 0 ? g + 1.2 * px : g;
          ctx.beginPath();
          cl.xy.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
      }
      // Río Segre.
      ctx.strokeStyle = "#3b8fd0";
      ctx.lineWidth = 5 * Math.min(3, Math.sqrt(k)) * px;
      for (const l of SEGRE_XY) {
        ctx.beginPath();
        l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      // Bordes de consell.
      const enc = encimaRef.current;
      for (const p of CONSELLS_XY) {
        const sel = p.zona === zona;
        const hov = enc?.tipo === "consell" && enc.zona === p.zona;
        ctx.strokeStyle = COLOR_CONSELL[p.zona];
        ctx.globalAlpha = zona !== null && !sel ? 0.35 : 1;
        ctx.lineWidth = (sel ? 4 : hov ? 3.2 : 1.8) * px;
        ctx.stroke(p.path);
        ctx.globalAlpha = 1;
      }
      // Nombres de plazas al acercarse.
      if (k > 4.5) {
        // Solo las plazas que no se pisan con otra ya escrita (en píxeles de pantalla).
        ctx.font = `600 ${10 * px}px system-ui`;
        ctx.fillStyle = noche ? "#e9e2d6" : "#5b4f43";
        ctx.textAlign = "center";
        const escritas: [number, number][] = [];
        for (const pl of PLAZAS_XY) {
          const sx = pl.xy[0] / px, sy = pl.xy[1] / px;
          if (escritas.some(([x, y]) => Math.abs(x - sx) < 90 && Math.abs(y - sy) < 16)) continue;
          escritas.push([sx, sy]);
          ctx.fillText(pl.n, pl.xy[0], pl.xy[1]);
        }
      }
      // Nombres de calle al acercarse mucho: cada nombre una sola vez y sin pisarse (en píxeles de pantalla).
      if (k > 6) {
        ctx.font = `${10 * px}px system-ui`;
        ctx.fillStyle = noche ? "#c9c2b6" : "#7a6c5d";
        ctx.textAlign = "center";
        const vistos = new Set<string>();
        const ocupados: [number, number][] = [];
        for (const cl of CALLES_XY) {
          if (!cl.n || vistos.has(cl.n) || cl.xy.length < 2) continue;
          const m = cl.xy[Math.floor(cl.xy.length / 2)];
          const sx = m[0] * k * s + t.x, sy = m[1] * k * s + t.y;
          if (sx < 0 || sy < 0 || sx > r.width || sy > r.height) continue;
          if (ocupados.some(([x, y]) => Math.abs(x - sx) < 110 && Math.abs(y - sy) < 14)) continue;
          vistos.add(cl.n);
          ocupados.push([sx, sy]);
          ctx.fillText(cl.n, m[0], m[1] - 3 * px);
        }
      }
      // Número de cada consell.
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const p of CONSELLS_XY) {
        if (zona !== null && p.zona !== zona && k > 2) continue;
        ctx.font = `800 ${16 * px}px system-ui`;
        ctx.lineWidth = 4 * px;
        ctx.strokeStyle = noche ? "#1d2333" : "#fffdf8";
        ctx.strokeText(String(p.consell), p.centro[0], p.centro[1]);
        ctx.fillStyle = noche ? "#f1ebe3" : tinta;
        ctx.fillText(String(p.consell), p.centro[0], p.centro[1]);
      }
      // Situación abierta: círculo rojo que late.
      const zs = estado.situacion?.zona;
      const ps = CONSELLS_XY.find((p) => p.zona === zs);
      if (ps) {
        const latido = 1 + 0.25 * Math.sin(ahora / 250);
        ctx.fillStyle = "rgba(200,40,40,.25)";
        ctx.beginPath(); ctx.arc(ps.centro[0], ps.centro[1] - 22 * px, 13 * latido * px, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c62828";
        ctx.beginPath(); ctx.arc(ps.centro[0], ps.centro[1] - 22 * px, 8 * px, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `800 ${11 * px}px system-ui`;
        ctx.fillText("!", ps.centro[0], ps.centro[1] - 22 * px);
      }
      // Flechas de desplazamiento: el problema se ha ido de un consell a otro.
      for (const d of contexto.desplazamientos ?? []) {
        const a0 = CENTROIDES[d.desde], b0 = CENTROIDES[d.a];
        if (!a0 || !b0) continue;
        const [ax, ay] = proyectar(a0), [bx, by] = proyectar(b0);
        const mx = (ax + bx) / 2 - (by - ay) * 0.2, my = (ay + by) / 2 + (bx - ax) * 0.2;
        ctx.strokeStyle = "rgba(200,40,40,.85)";
        ctx.lineWidth = 3 * px;
        ctx.setLineDash([8 * px, 6 * px]);
        ctx.lineDashOffset = -ahora / 40 * px;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
        ctx.setLineDash([]);
        const ang = Math.atan2(by - my, bx - mx);
        ctx.fillStyle = "rgba(200,40,40,.9)";
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 12 * px * Math.cos(ang - 0.45), by - 12 * px * Math.sin(ang - 0.45));
        ctx.lineTo(bx - 12 * px * Math.cos(ang + 0.45), by - 12 * px * Math.sin(ang + 0.45));
        ctx.fill();
      }
      // Foco de la situación: donde se junta la gente.
      if (foco) {
        const [fx, fy] = proyectar(foco.punto);
        const r0 = 14 * px * (1 + 0.3 * Math.sin(ahora / 300));
        ctx.fillStyle = contexto.reaccion ? "rgba(79,154,58,.18)" : "rgba(200,40,40,.16)";
        ctx.strokeStyle = contexto.reaccion ? "rgba(79,154,58,.9)" : "rgba(200,40,40,.9)";
        ctx.lineWidth = 2 * px;
        ctx.beginPath(); ctx.arc(fx, fy, Math.max(r0, 18 / METROS_POR_UNIDAD), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (k > 1.5 && contexto.foco) {
          ctx.font = `700 ${11 * px}px system-ui`;
          ctx.textAlign = "center";
          ctx.lineWidth = 3 * px;
          ctx.strokeStyle = noche ? "#1d2333" : "#fffdf8";
          const texto = `${contexto.reaccion ? "✔" : "!"} ${contexto.foco.titulo} · ${foco.nombre}`;
          ctx.strokeText(texto, fx, fy - 22 * px);
          ctx.fillStyle = contexto.reaccion ? "#2f6b20" : "#a52a22";
          ctx.fillText(texto, fx, fy - 22 * px);
        }
      }
      // Coches (a escala real, con un mínimo visible) con su conductor dentro; luego personas a pie.
      const agentes = mundo.current?.agentes ?? [];
      if (verCoches) {
        for (const a of agentes) {
          if (a.tipo !== "coche") continue;
          const conductor = DATOS.vecinos.find((v) => v.id === a.conductor);
          const aparcado = a.estado === "aparcado";
          const furgo = Boolean(a.furgoneta);
          const largo = Math.max((furgo ? 5.6 : 4.4) / METROS_POR_UNIDAD, 7 * px);
          const ancho = Math.max((furgo ? 2.1 : 1.85) / METROS_POR_UNIDAD, 3.4 * px);
          const { p, rumbo } = posicionAgente(a, GRAFO);
          const [x, y] = proyectar(p);
          const hov = enc?.tipo === "coche" && enc.id === a.id;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(-rumbo); // el lienzo tiene la y hacia abajo
          ctx.globalAlpha = aparcado ? 0.55 : 1;
          ctx.fillStyle = conductor ? COLOR_CONSELL[conductor.zona_casa] : "#5d6470";
          ctx.strokeStyle = hov ? (noche ? "#fff" : tinta) : "rgba(0,0,0,.45)";
          ctx.lineWidth = (hov ? 2 : 0.8) * px;
          ctx.beginPath();
          ctx.roundRect(-largo / 2, -ancho / 2, largo, ancho, Math.min(largo, ancho) * 0.25);
          ctx.fill();
          ctx.stroke();
          // Parabrisas y, si va en marcha, la cabeza del conductor (color = su ánimo).
          ctx.fillStyle = "rgba(20,30,45,.55)";
          ctx.fillRect(largo * 0.12, -ancho * 0.38, largo * 0.16, ancho * 0.76);
          if (!aparcado && conductor) {
            ctx.fillStyle = colorAnimo(estado.vecinos[conductor.id]?.animo ?? 50);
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
      }
      if (verGente) {
        for (const a of agentes) {
          if (a.tipo !== "persona") continue;
          const pos = posicionAgente(a, GRAFO);
          if (pos.enCoche) continue; // va dentro de su coche
          const [x, y] = proyectar(pos.p);
          const hov = enc?.tipo === "vecino" && enc.id === a.id;
          const color = colorAnimo(estado.vecinos[a.id]?.animo ?? 50);
          {
            const rad = (hov ? 6 : pos.parado ? 3.4 : 4) * Math.min(1.8, 0.8 + k / 5) * px;
            ctx.fillStyle = color;
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 1.2 * px;
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (k > 5 || hov) {
            const v = DATOS.vecinos.find((q) => q.id === a.id);
            if (v) {
              ctx.font = `600 ${10 * px}px system-ui`;
              ctx.fillStyle = noche ? "#f1ebe3" : tinta;
              ctx.fillText(v.nombre.split(" ")[0], x, y - 12 * px);
            }
          }
        }
      }
      id = requestAnimationFrame(dibujar);
    };
    id = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(id);
  }, [estado, zona, capa, franja, verGente, verCoches, velocidad, contexto, foco]);

  // Qué hay bajo el puntero (en coordenadas base).
  const buscar = (ev: React.PointerEvent<HTMLCanvasElement>): Encima => {
    const r = ev.currentTarget.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    const t = transformacion.current, s = r.width / W;
    const bx = (mx - t.x) / t.k / s, by = (my - t.y) / t.k / s;
    const radio = 9 / (t.k * s);
    if (verGente) {
      for (const a of mundo.current?.agentes ?? []) {
        if (a.tipo !== "persona") continue;
        const pos = posicionAgente(a, GRAFO);
        if (pos.enCoche) continue;
        const [x, y] = proyectar(pos.p);
        if ((x - bx) ** 2 + (y - by) ** 2 < radio * radio) return { tipo: "vecino", id: a.id, motivo: a.motivo, x: mx, y: my };
      }
    }
    if (verCoches) {
      for (const a of mundo.current?.agentes ?? []) {
        if (a.tipo !== "coche" || !a.conductor) continue;
        const [x, y] = proyectar(posicionAgente(a, GRAFO).p);
        if ((x - bx) ** 2 + (y - by) ** 2 < radio * radio) return { tipo: "coche", id: a.id, conductor: a.conductor, aparcado: a.estado === "aparcado", x: mx, y: my };
      }
    }
    const lonlat = PROY.invert?.([bx, by]);
    if (!lonlat) return null;
    const urbano = CONSELLS_XY.find((p) => p.zona !== "Z13" && geoContains(p.feature as GeoPermissibleObjects, lonlat));
    const pieza = urbano ?? CONSELLS_XY.find((p) => geoContains(p.feature as GeoPermissibleObjects, lonlat));
    return pieza ? { tipo: "consell", zona: pieza.zona, x: mx, y: my } : null;
  };

  const enMovimiento = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const e = buscar(ev);
    encimaRef.current = e;
    setEncima(e);
  };
  const alPulsar = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const e = encimaRef.current;
    if (ev.defaultPrevented || !e) return;
    if (e.tipo === "vecino") elegirVecino(e.id);
    else if (e.tipo === "coche") elegirVecino(e.conductor);
    else elegirZona(zona === e.zona ? null : e.zona);
  };
  const acercar = (factor: number) => {
    const c = lienzo.current, z = comportamiento.current;
    if (c && z) select(c).call(z.scaleBy, factor);
  };

  const vecinoEncima = encima?.tipo === "vecino" ? DATOS.vecinos.find((v) => v.id === encima.id) : null;
  const consellEncima = encima?.tipo === "consell" ? encima.zona : null;
  const motivoEncima = encima?.tipo === "vecino" ? encima.motivo : undefined;
  const cocheEncima = encima?.tipo === "coche" ? encima : null;
  const conductorEncima = cocheEncima ? DATOS.vecinos.find((v) => v.id === cocheEncima.conductor) : null;

  const contenido = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex gap-1 overflow-x-auto sin-barra" role="group" aria-label="Franja del día">
          {FRANJAS.map((f) => (
            <button key={f} onClick={() => setFranja(f)} aria-pressed={franja === f}
              className={`text-xs rounded-full px-2.5 py-1 border whitespace-nowrap ${franja === f ? "bg-tinta text-[var(--papel)] border-tinta" : "border-borde hover:bg-[var(--hundido)]"}`}>{NOMBRE_FRANJA[f]}</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className="font-mono tabular-nums" title="Hora simulada">🕒 {String(Math.floor((HORA_FRANJA[franja] + reloj / 3600) % 24)).padStart(2, "0")}:{String(Math.floor((reloj / 60) % 60)).padStart(2, "0")}</span>
          <div className="flex rounded-full border border-borde overflow-hidden" role="group" aria-label="Velocidad del tiempo">
            {VELOCIDADES.map((v) => (
              <button key={v} onClick={() => setVelocidad(v)} aria-pressed={velocidad === v}
                className={`px-2 py-0.5 ${velocidad === v ? "bg-tinta text-[var(--papel)]" : "hover:bg-[var(--hundido)]"}`} title={v === 1 ? "Tiempo real" : `${v} veces más rápido`}>{v}×</button>
            ))}
          </div>
          <label className="flex items-center gap-1"><input type="checkbox" checked={verGente} onChange={(e) => setVerGente(e.target.checked)} /> Gente</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={verCoches} onChange={(e) => setVerCoches(e.target.checked)} /> Coches</label>
        </div>
      </div>
      <div ref={caja} className="relative rounded-xl overflow-hidden border border-borde" style={{ aspectRatio: `${W}/${H}` }}>
        <canvas ref={lienzo} className={`block w-full h-full touch-none ${encima ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
          onPointerMove={enMovimiento} onPointerLeave={() => { encimaRef.current = null; setEncima(null); }} onClick={alPulsar}
          role="img" aria-label={`Mapa de Lleida con calles y ${cuantos} vecinos caminando. Indicador: ${NOMBRE_INDICADOR[capa]}. Usa las pestañas de consell para elegir con el teclado.`} />
        {/* Tooltip */}
        {encima && (
          <div className="pointer-events-none absolute z-10 tarjeta px-2.5 py-1.5 text-xs shadow-lg -translate-x-1/2 -translate-y-full" style={{ left: encima.x, top: encima.y - 12 }}>
            {vecinoEncima ? (
              <><strong>{vecinoEncima.nombre}</strong><br />{DATOS.perfiles.find((p) => p.id === vecinoEncima.perfil)?.nombre} · ánimo {estado.vecinos[vecinoEncima.id].animo}
                {motivoEncima && <><br /><span className="font-semibold">{motivoEncima}</span></>}<br /><span className="text-suave">Pulsa para ver su ficha</span></>
            ) : cocheEncima && conductorEncima ? (
              <><strong>Coche de {conductorEncima.nombre}</strong><br />{cocheEncima.aparcado ? "Aparcado: ha seguido a pie" : "Conduciendo"}<br /><span className="text-suave">Pulsa para ver su ficha</span></>
            ) : consellEncima ? (
              <><strong>{nombreZona(consellEncima)}</strong><br />{NOMBRE_INDICADOR[capa]}: {Math.round(estado.zonas[consellEncima][capa])}{estado.situacion?.zona === consellEncima ? <><br /><span className="text-acento font-semibold">Hay una situación abierta</span></> : null}</>
            ) : null}
          </div>
        )}
        {/* Controles de zoom */}
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          <button onClick={() => acercar(1.6)} className="boton boton-secundario size-8 p-0 text-lg" aria-label="Acercar">+</button>
          <button onClick={() => acercar(1 / 1.6)} className="boton boton-secundario size-8 p-0 text-lg" aria-label="Alejar">−</button>
          <button onClick={() => elegirZona(null)} className="boton boton-secundario size-8 p-0 text-sm" aria-label="Ver toda la ciudad" title="Ver toda la ciudad">⤢</button>
        </div>
        <div className="absolute left-2 bottom-2 tarjeta px-2 py-1 text-[11px] flex flex-wrap gap-x-3 gap-y-0.5 items-center">
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#4f9a3a] inline-block" /> a gusto</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#d29a22] inline-block" /> regular</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-[#c8463d] inline-block" /> mal</span>
          <span className="text-suave">{cuantos} vecinos en la calle · cada coche lleva a un vecino</span>
        </div>
      </div>
      {resumen.length > 0 && (
        <div className="rounded-xl bg-[var(--hundido)] p-3" aria-live="polite" data-demo="calle">
          <h3 className="text-xs font-semibold text-suave mb-1">Qué pasa en la calle ahora</h3>
          <ul className="space-y-1 text-sm">
            {resumen.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden>{r.tipo === "reune" ? "👥" : r.tipo === "dispersa" ? "↗️" : r.tipo === "evita" ? "🚫" : r.tipo === "usa" ? "✨" : "🙂"}</span>
                <button className="text-left hover:underline" onClick={() => elegirZona(r.zona)}>{r.texto}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[11px] text-suave">
        Rueda o pellizco para acercar, arrastra para moverte. La gente camina a velocidad real (1×) por las aceras, cruza y pasea por plazas y parques. Cada coche lleva a un vecino al volante. Calles y límites aproximados de los consells: © OpenStreetMap contributors (ODbL).
      </p>
    </div>
  );

  if (compacto) return contenido;
  return (
    <Tarjeta titulo="Lleida, en vivo" icono="🗺️"
      acciones={
        <select className="border border-borde rounded-lg px-2 py-1 text-sm bg-papel" value={capa} onChange={(e) => elegirCapa(e.target.value as Capa)} aria-label="Indicador que colorea los barrios">
          {CAPAS.map((c) => <option key={c} value={c}>{NOMBRE_INDICADOR[c]}</option>)}
        </select>
      }>
      {contenido}
    </Tarjeta>
  );
}
