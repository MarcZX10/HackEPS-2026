"use client";
// Estado de la interfaz (Zustand). El motor es puro: aquí solo se guarda el Estado que devuelve,
// el historial para los gráficos y lo que la IA ha narrado. Las llamadas a la IA pasan por /api/ia.

import { create } from "zustand";
import {
  DATOS, activarAccion, avanzarTurno, buscarSituacion, crearPartida, decidir, desactivarAccion,
  elegirSituacion, indicadoresGlobales, partidaTerminada, type Estado, type Modo, type Valores, type Vecino,
} from "@/motor";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "@/ia/esquemas";
import type { Traza } from "@/ia/cliente";
import { nombreCorto } from "@/lib/consells";
import { datosEn } from "@/i18n/datos";
import { idiomaActual } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { estado as textosEstado } from "@/i18n/textos/estado";

/** Textos de este módulo en el idioma actual. */
const txE = () => tx(textosEstado);

export type Capa = "convivencia" | "ruido" | "seguridad_noche" | "seguridad_dia" | "inclusion" | "limpieza" | "confianza" | "actividad" | "uso_espacio";
/** Pestañas de la sección «Explora» (una visible cada vez para que la página sea sencilla). */
export type Pestana = "barrio" | "vecinos" | "politicas" | "evolucion" | "cronica";

export interface Instantanea {
  semana: number;
  global: Valores;
  zonas: Record<string, Valores>;
  animo: Record<string, number>; // ánimo de cada vecino
}

export interface Resultado {
  situacionId: string;
  opcionId: string;
  titulo: string;
  opcion: string;
  zona: string;
  antes: Valores;
  despues: Valores;
  retardados: { clave: string; delta: number; semanas: number }[];
  cambios: Record<string, number>; // vecino -> cambio de memoria por la decisión (redondeado)
}

export interface Aviso {
  id: number;
  texto: string;
  tipo: "evento" | "regla" | "info" | "error";
}

/** Una pregunta a un vecino y su respuesta; `animo_percibido` lo muestra la ficha del vecino. */
export interface Intercambio {
  pregunta: string;
  respuesta: string;
  animo_percibido: Respuesta["animo_percibido"];
}

/** Tareas de la IA que pueden estar en curso a la vez. */
export type Tarea = "cronica" | "informe" | "reacciones" | "conversacion";
/** Prioridad para `cargando`: la crónica manda sobre el informe, y así sucesivamente. */
const PRIORIDAD: readonly Tarea[] = ["cronica", "informe", "reacciones", "conversacion"];

/** Tarea que muestra `cargando` entre las que siguen en curso (null si ninguna). */
export function cargandoDe(enCurso: Iterable<Tarea>): Tarea | null {
  const conjunto = new Set(enCurso);
  return PRIORIDAD.find((t) => conjunto.has(t)) ?? null;
}

interface Partida {
  /** Paso de la visita guiada (null = no hay visita). */
  demo: number | null;
  irDemo: (paso: number | null) => void;
  modo: Modo;
  estado: Estado;
  historia: Instantanea[];
  zona: string | null; // null = overview (media de la ciudad)
  vecino: string | null;
  /** Persona anónima del mapa cuya ficha está abierta (generada: no está en DATOS.vecinos). */
  habitante: Vecino | null;
  capa: Capa;
  pestana: Pestana;
  pensamientos: Record<string, { texto: string }>;
  reacciones: Reacciones["reacciones"];
  resultado: Resultado | null;
  cronica: Cronica | null;
  informe: Informe | null;
  conversaciones: Record<string, Intercambio[]>;
  trazas: Traza[];
  /** Tarea de la IA que la interfaz debe mostrar como «escribiendo» (ver `cargandoDe`). */
  cargando: string | null;
  avisos: Aviso[];
  /** Frase para la región aria-live de la página: la situación abierta, la decisión aplicada, la crónica publicada. */
  anuncio: string;
  /** Atajos de teclado 1-9 y N (on por defecto; el interruptor está en el panel de Ajustes). */
  atajos: boolean;
  /** false hasta que `restaurarModo` ha leído el modo guardado: la página no muestra el contenido hasta entonces (sin parpadeo). */
  modoListo: boolean;
  /** true tras un cambio de modo hecho por la persona. La restauración al cargar no anima la vista. */
  animarModo: boolean;

  nueva: (semilla?: number) => void;
  elegirZona: (z: string | null) => void;
  elegirVecino: (v: string | null) => void;
  elegirHabitante: (h: Vecino | null) => void;
  elegirCapa: (c: Capa) => void;
  elegirPestana: (p: Pestana) => void;
  elegirAtajos: (on: boolean) => void;
  cambiarModo: (m: Modo) => void;
  decidir: (opcion: string) => Promise<void>;
  avanzar: () => Promise<void>;
  activar: (accion: string) => void;
  desactivar: (accion: string) => void;
  preguntar: (pregunta: string) => Promise<void>;
  pedirInforme: () => Promise<void>;
  avisar: (texto: string, tipo?: Aviso["tipo"]) => void;
  quitarAviso: (id: number) => void;
  /** Pausa el cierre automático de todos los avisos mientras haya alguna pausa activa (hover o foco en `id`). */
  pausarAviso: (id: number) => void;
  reanudarAviso: (id: number) => void;
}

const CLAVE_MODO = "lleida-viva-modo";
const CLAVE_ATAJOS = "lleida-viva-atajos";
const CIERRE_MS = 5000;
const MAX_AVISOS = 3;

let siguienteAviso = 1;

/**
 * Generación de la partida: sube al empezar una partida nueva, al cambiar de modo y al abrir una semana.
 * Una respuesta de la IA que llega con otra generación pertenece a una semana o partida ya pasada: se descarta.
 */
let generacion = 0;
/** Tareas de la IA en curso de la generación actual. */
const EN_CURSO = new Set<Tarea>();

function nuevaGeneracion(): number {
  generacion += 1;
  EN_CURSO.clear();
  return generacion;
}

/** Cierre automático de los avisos: tiempo que le queda a cada uno y su temporizador (null = pausado). */
const CIERRES = new Map<number, { t: ReturnType<typeof setTimeout> | null; restante: number; inicio: number }>();
/** Avisos con una pausa activa (el ratón o el foco están encima). */
const PAUSAS = new Set<number>();

function arrancarCierre(id: number) {
  const c = CIERRES.get(id);
  if (!c || c.t !== null) return;
  c.inicio = Date.now();
  c.t = setTimeout(() => usePartida.getState().quitarAviso(id), c.restante);
}

function pararCierres() {
  for (const c of CIERRES.values()) {
    if (c.t === null) continue;
    clearTimeout(c.t);
    c.t = null;
    c.restante = Math.max(0, c.restante - (Date.now() - c.inicio));
  }
}

function reanudarCierres() {
  if (PAUSAS.size > 0) return;
  for (const id of CIERRES.keys()) arrancarCierre(id);
}

function programarCierre(id: number) {
  CIERRES.set(id, { t: null, restante: CIERRE_MS, inicio: 0 });
  if (PAUSAS.size === 0) arrancarCierre(id);
}

function soltarCierre(id: number) {
  const c = CIERRES.get(id);
  if (c?.t) clearTimeout(c.t);
  CIERRES.delete(id);
  PAUSAS.delete(id);
}

function limpiarCierres() {
  for (const id of [...CIERRES.keys()]) soltarCierre(id);
  PAUSAS.clear();
}

const instantanea = (s: Estado): Instantanea => ({
  semana: s.turno + 1,
  global: indicadoresGlobales(s),
  zonas: Object.fromEntries(Object.entries(s.zonas).map(([z, v]) => [z, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(x)]))])),
  animo: Object.fromEntries(Object.entries(s.vecinos).map(([id, v]) => [id, v.animo])),
});

/** «Semana N: título en consell» para la situación abierta; vacío si no hay ninguna. */
function anuncioSituacion(s: Estado): string {
  if (!s.situacion) return "";
  const sit = buscarSituacion(datosEn(), s.situacion.id);
  return sit ? txE().anuncio.situacion(s.turno + 1, sit.titulo, nombreCorto(s.situacion.zona)) : "";
}

/** Rehace el anuncio accesible con el idioma actual al restaurar o cambiar el idioma. */
export function actualizarAnuncioIdioma() {
  const p = usePartida.getState();
  const anuncio = p.estado.situacion
    ? anuncioSituacion(p.estado)
    : p.resultado
      ? txE().anuncio.decision
      : p.cronica
        ? txE().anuncio.cronica
        : p.anuncio;
  usePartida.setState({ anuncio });
}

/** Respuesta local de la IA (src/ia/local.ts): sin servidor (GitHub Pages) o si el servidor no responde. */
async function respuestaLocal<T>(cuerpo: Record<string, unknown>): Promise<{ datos: T; traza: Traza }> {
  const { responderLocal } = await import("@/ia/local");
  return (await responderLocal(cuerpo)) as { datos: T; traza: Traza };
}

/**
 * Llamada a la IA. El cuerpo lleva siempre el idioma actual. Con `NEXT_PUBLIC_SIN_SERVIDOR=1` (GitHub Pages, sin
 * servidor) no hay fetch: responde la IA local. Con servidor, si la red falla o el servidor responde 404/405
 * (ruta que no existe aquí), también se usa la IA local como respaldo.
 */
async function ia<T>(cuerpo: Record<string, unknown>): Promise<{ datos: T; traza: Traza }> {
  const completo = { ...cuerpo, idioma: idiomaActual() };
  if (process.env.NEXT_PUBLIC_SIN_SERVIDOR === "1") return respuestaLocal<T>(completo);
  let r: Response;
  try {
    r = await fetch("/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(completo) });
  } catch {
    return respuestaLocal<T>(completo);
  }
  if (r.status === 404 || r.status === 405) return respuestaLocal<T>(completo);
  if (!r.ok) throw new Error(txE().errores.ia(r.status));
  return r.json();
}

function inicial(semilla = 2026, modo: Modo = "adulto"): Estado {
  return elegirSituacion(crearPartida(DATOS, semilla, modo), DATOS);
}

const ESTADO_INICIAL = inicial();

/** Estado de una partida recién empezada (sin tocar modo, capa ni pestaña). */
function partidaNueva(semilla: number, modo: Modo) {
  const s = inicial(semilla, modo);
  return {
    estado: s, historia: [instantanea(s)], zona: null, vecino: null, pensamientos: {}, reacciones: [],
    resultado: null, cronica: null, informe: null, conversaciones: {}, trazas: [], avisos: [],
    cargando: null, anuncio: anuncioSituacion(s),
  };
}

/**
 * Empieza una partida nueva en `modo`, en un solo cambio (un solo render).
 * `animar`: si la vista debe hacer la transición entre modos (solo cuando la persona cambia de modo).
 */
function empezarEnModo(modo: Modo, animar: boolean, extra: Partial<Partida> = {}) {
  nuevaGeneracion();
  limpiarCierres();
  usePartida.setState({ modo, animarModo: animar, ...partidaNueva(2026, modo), ...extra });
}

export const usePartida = create<Partida>((set, get) => ({
  demo: null,
  irDemo: (demo) => set({ demo }),
  modo: "adulto",
  estado: ESTADO_INICIAL,
  historia: [instantanea(ESTADO_INICIAL)],
  zona: null,
  vecino: null,
  habitante: null,
  capa: "convivencia",
  pestana: "barrio",
  pensamientos: {},
  reacciones: [],
  resultado: null,
  cronica: null,
  informe: null,
  conversaciones: {},
  trazas: [],
  cargando: null,
  avisos: [],
  anuncio: "",
  atajos: true,
  modoListo: false,
  animarModo: false,

  nueva: (semilla) => {
    nuevaGeneracion();
    limpiarCierres();
    set(partidaNueva(semilla ?? Math.floor(Math.random() * 1e6), get().modo));
  },
  elegirZona: (zona) => set({ zona }),
  elegirVecino: (vecino) => set({ vecino, habitante: null }),
  elegirHabitante: (habitante) => set({ habitante, vecino: null }),
  elegirCapa: (capa) => set({ capa }),
  elegirPestana: (pestana) => set({ pestana }),
  elegirAtajos: (atajos) => {
    try { localStorage.setItem(CLAVE_ATAJOS, atajos ? "1" : "0"); } catch {}
    set({ atajos });
  },
  cambiarModo: (modo) => {
    if (modo === get().modo) return;
    try { localStorage.setItem(CLAVE_MODO, modo); } catch {}
    empezarEnModo(modo, true);
  },

  avisar: (texto, tipo = "info") => {
    const id = siguienteAviso++;
    const todos = [...get().avisos, { id, texto, tipo }];
    // Máximo 3 a la vez: los que se van pierden su temporizador.
    for (const viejo of todos.slice(0, -MAX_AVISOS)) soltarCierre(viejo.id);
    reanudarCierres();
    set({ avisos: todos.slice(-MAX_AVISOS) });
    // Los errores no se cierran solos: se quitan con su botón.
    if (tipo !== "error") programarCierre(id);
  },
  quitarAviso: (id) => {
    soltarCierre(id);
    reanudarCierres();
    set((p) => ({ avisos: p.avisos.filter((a) => a.id !== id) }));
  },
  pausarAviso: (id) => {
    PAUSAS.add(id);
    pararCierres();
  },
  reanudarAviso: (id) => {
    PAUSAS.delete(id);
    reanudarCierres();
  },

  decidir: async (opcionId) => {
    const antes = get().estado;
    const sit = buscarSituacion(DATOS, antes.situacion?.id);
    const op = sit?.opciones.find((o) => o.id === opcionId);
    if (!sit || !op || !antes.situacion) return;
    const zona = antes.situacion.zona;
    // Títulos y textos para mostrar, en el idioma actual (la lógica sigue con los datos en castellano).
    const sitT = buscarSituacion(datosEn(), sit.id);
    const opT = sitT?.opciones.find((o) => o.id === op.id);
    let despues: Estado;
    try {
      despues = decidir(antes, DATOS, opcionId);
    } catch (e) {
      get().avisar(e instanceof Error ? e.message : String(e), "error");
      return;
    }
    const cambios: Record<string, number> = {};
    for (const v of DATOS.vecinos) {
      const d = despues.vecinos[v.id].memoria - antes.vecinos[v.id].memoria;
      if (Math.abs(d) >= 0.5) cambios[v.id] = Math.round(d);
    }
    const resultado: Resultado = {
      situacionId: sit.id,
      opcionId: op.id,
      titulo: sitT?.titulo ?? sit.titulo,
      opcion: opT?.texto ?? op.texto,
      zona,
      antes: { ...antes.zonas[zona] },
      despues: { ...despues.zonas[zona] },
      retardados: Object.entries(op.retardo ?? {}).map(([clave, semanas]) => ({ clave, delta: op.efectos[clave], semanas })),
      cambios,
    };
    const ids = Object.entries(cambios).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([id]) => id);
    // En modo infantil la pantalla usa las frases de la opción (datos): no se pide reacción a la IA.
    if (antes.modo === "infantil" || !ids.length) return set({ estado: despues, resultado, reacciones: [], anuncio: txE().anuncio.decision });
    const g = generacion;
    EN_CURSO.add("reacciones");
    set({ estado: despues, resultado, reacciones: [], anuncio: txE().anuncio.decision, cargando: cargandoDe(EN_CURSO) });
    try {
      const r = await ia<Reacciones>({ tarea: "reacciones", estado: despues, ids, decision: `${resultado.titulo}: ${resultado.opcion}`, cambios });
      if (g !== generacion) return; // llegó tarde: otra semana o partida
      const pedidos = new Set(ids);
      EN_CURSO.delete("reacciones");
      set((p) => ({
        reacciones: r.datos.reacciones.filter((x) => pedidos.has(x.id)),
        trazas: [r.traza, ...p.trazas].slice(0, 40),
        cargando: cargandoDe(EN_CURSO),
      }));
    } catch (e) {
      if (g !== generacion) return;
      EN_CURSO.delete("reacciones");
      set({ cargando: cargandoDe(EN_CURSO) });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },

  avanzar: async () => {
    if (get().estado.situacion || partidaTerminada(get().estado)) return;
    const g = nuevaGeneracion();
    const s = avanzarTurno(get().estado, DATOS);
    EN_CURSO.add("cronica");
    set((p) => ({
      estado: s, historia: [...p.historia, instantanea(s)], reacciones: [], resultado: null,
      anuncio: anuncioSituacion(s), cargando: cargandoDe(EN_CURSO),
    }));
    // El saldo en negativo va siempre el primero y no se pierde entre los demás mensajes del registro.
    // Se decide por la clase del mensaje, no por su texto (que cambia con el idioma).
    const saldo = s.mensajes.find((m) => m.clase === "saldo");
    if (saldo) get().avisar(saldo.texto, "error");
    for (const m of s.mensajes.filter((x) => x.clase !== "saldo").slice(0, 4)) {
      const tipo = m.clase === "evento" ? "evento" : m.clase === "termina" ? "info" : "regla";
      get().avisar(m.clase === "evento" ? m.nombre ?? m.texto : m.texto, tipo);
    }
    try {
      const z = get().zona;
      const visibles = DATOS.vecinos
        .filter((v) => (z ? v.zona_casa === z || v.rutina.some((r) => r.zona === z) : v.demo))
        .slice(0, 10)
        .map((v) => v.id);
      const [c, pz] = await Promise.all([
        ia<Cronica>({ tarea: "cronica", estado: s }),
        ia<Pensamientos>({ tarea: "pensamientos", estado: s, ids: visibles }),
      ]);
      if (g !== generacion) return;
      const pensamientos = { ...get().pensamientos };
      const pedidos = new Set(visibles);
      for (const x of pz.datos.pensamientos) if (pedidos.has(x.id)) pensamientos[x.id] = { texto: x.pensamiento };
      EN_CURSO.delete("cronica");
      set((p) => ({
        cronica: c.datos, pensamientos, trazas: [c.traza, pz.traza, ...p.trazas].slice(0, 40),
        cargando: cargandoDe(EN_CURSO), anuncio: txE().anuncio.cronica,
      }));
      if (partidaTerminada(s)) await get().pedirInforme();
    } catch (e) {
      if (g !== generacion) return;
      EN_CURSO.delete("cronica");
      set({ cargando: cargandoDe(EN_CURSO) });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },

  activar: (accion) => {
    try {
      const s = activarAccion(get().estado, DATOS, accion, get().zona ?? undefined);
      set({ estado: s });
    } catch (e) {
      get().avisar(e instanceof Error ? e.message : String(e), "error");
    }
  },
  desactivar: (accion) => {
    const s = desactivarAccion(get().estado, DATOS, accion);
    set({ estado: s });
  },

  preguntar: async (pregunta) => {
    // En modo infantil no hay conversación libre con la IA (la interfaz no muestra el campo).
    if (get().estado.modo === "infantil") return;
    const id = get().vecino;
    if (!id) return;
    const g = generacion;
    EN_CURSO.add("conversacion");
    set({ cargando: cargandoDe(EN_CURSO) });
    try {
      const r = await ia<Respuesta>({ tarea: "conversacion", estado: get().estado, id, pregunta });
      if (g !== generacion) return;
      EN_CURSO.delete("conversacion");
      set((p) => ({
        conversaciones: {
          ...p.conversaciones,
          [id]: [...(p.conversaciones[id] ?? []), { pregunta, respuesta: r.datos.respuesta, animo_percibido: r.datos.animo_percibido }],
        },
        trazas: [r.traza, ...p.trazas].slice(0, 40),
        cargando: cargandoDe(EN_CURSO),
      }));
    } catch (e) {
      if (g !== generacion) return;
      EN_CURSO.delete("conversacion");
      set({ cargando: cargandoDe(EN_CURSO) });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },

  pedirInforme: async () => {
    const g = generacion;
    EN_CURSO.add("informe");
    set({ cargando: cargandoDe(EN_CURSO) });
    try {
      const r = await ia<Informe>({ tarea: "informe", estado: get().estado });
      if (g !== generacion) return;
      EN_CURSO.delete("informe");
      set((p) => ({ informe: r.datos, trazas: [r.traza, ...p.trazas].slice(0, 40), cargando: cargandoDe(EN_CURSO) }));
    } catch (e) {
      if (g !== generacion) return;
      EN_CURSO.delete("informe");
      set({ cargando: cargandoDe(EN_CURSO) });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },
}));

/**
 * Recupera el modo guardado en localStorage y lo aplica, sin animar la vista (no es un cambio de la persona).
 * Marca `modoListo` al acabar, con o sin modo guardado. Solo se ejecuta una vez por carga de la página
 * (aunque el efecto de React se llame dos veces en desarrollo): así no se repite ni pisa una elección posterior.
 */
let modoRestaurado = false;
export function restaurarModo() {
  if (modoRestaurado) return;
  modoRestaurado = true;
  let guardado: string | null = null;
  try { guardado = localStorage.getItem(CLAVE_MODO); } catch {}
  const modo: Modo | null = guardado === "infantil" || guardado === "adulto" ? guardado : null;
  if (modo && modo !== usePartida.getState().modo) empezarEnModo(modo, false, { modoListo: true });
  else usePartida.setState({ modoListo: true });
}

/** Recupera el interruptor de atajos (una sola vez, como `restaurarModo`). Por defecto, activados. */
let atajosRestaurados = false;
export function restaurarAtajos() {
  if (atajosRestaurados) return;
  atajosRestaurados = true;
  let guardado: string | null = null;
  try { guardado = localStorage.getItem(CLAVE_ATAJOS); } catch {}
  if (guardado === "0") usePartida.getState().elegirAtajos(false);
}

/** Indicadores de la selección actual: la media de la ciudad (overview) o los de un consell. */
export function valoresSeleccion(estado: Estado, zona: string | null): Valores {
  return zona ? estado.zonas[zona] : indicadoresGlobales(estado);
}

/** Caché de vecinosDeZona: DATOS.vecinos no cambia, así que cada zona se filtra una sola vez. */
const VECINOS_POR_ZONA = new Map<string | null, typeof DATOS.vecinos>();

/** Vecinos que viven o pasan por la zona (todos en overview). Devuelve siempre el mismo array para una zona. */
export function vecinosDeZona(zona: string | null) {
  let lista = VECINOS_POR_ZONA.get(zona);
  if (!lista) {
    lista = zona ? DATOS.vecinos.filter((v) => v.zona_casa === zona || v.rutina.some((r) => r.zona === zona)) : DATOS.vecinos;
    VECINOS_POR_ZONA.set(zona, lista);
  }
  return lista;
}
