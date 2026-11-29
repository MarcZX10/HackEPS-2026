"use client";
// Estado de la interfaz (Zustand). El motor es puro: aquí solo se guarda el Estado que devuelve,
// el historial para los gráficos y lo que la IA ha narrado. Las llamadas a la IA pasan por /api/ia.

import { create } from "zustand";
import {
  DATOS, activarAccion, avanzarTurno, buscarSituacion, crearPartida, decidir, desactivarAccion, elegirSituacion,
  indicadoresGlobales, partidaTerminada, type Estado, type Modo, type Valores, type Vecino,
} from "@/motor";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "@/ia/esquemas";
import type { Traza } from "@/ia/cliente";

export type Capa = "convivencia" | "ruido" | "seguridad_noche" | "inclusion" | "limpieza" | "confianza" | "actividad";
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
  conversaciones: Record<string, { pregunta: string; respuesta: string }[]>;
  trazas: Traza[];
  cargando: string | null;
  avisos: Aviso[];

  nueva: (semilla?: number) => void;
  elegirZona: (z: string | null) => void;
  elegirVecino: (v: string | null) => void;
  elegirHabitante: (h: Vecino | null) => void;
  elegirCapa: (c: Capa) => void;
  elegirPestana: (p: Pestana) => void;
  cambiarModo: (m: Modo) => void;
  decidir: (opcion: string) => Promise<void>;
  avanzar: () => Promise<void>;
  activar: (accion: string) => void;
  desactivar: (accion: string) => void;
  preguntar: (pregunta: string) => Promise<void>;
  pedirInforme: () => Promise<void>;
  avisar: (texto: string, tipo?: Aviso["tipo"]) => void;
  quitarAviso: (id: number) => void;
}

let siguienteAviso = 1;

const instantanea = (s: Estado): Instantanea => ({
  semana: s.turno + 1,
  global: indicadoresGlobales(s),
  zonas: Object.fromEntries(Object.entries(s.zonas).map(([z, v]) => [z, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(x)]))])),
  animo: Object.fromEntries(Object.entries(s.vecinos).map(([id, v]) => [id, v.animo])),
});

async function ia<T>(cuerpo: Record<string, unknown>): Promise<{ datos: T; traza: Traza }> {
  const r = await fetch("/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`La IA no ha respondido (${r.status})`);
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
  };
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

  nueva: (semilla) => set(partidaNueva(semilla ?? Math.floor(Math.random() * 1e6), get().modo)),
  elegirZona: (zona) => set({ zona }),
  elegirVecino: (vecino) => set({ vecino, habitante: null }),
  elegirHabitante: (habitante) => set({ habitante, vecino: null }),
  elegirCapa: (capa) => set({ capa }),
  elegirPestana: (pestana) => set({ pestana }),
  cambiarModo: (modo) => {
    if (modo === get().modo) return;
    try { localStorage.setItem("lleida-viva-modo", modo); } catch {}
    set({ modo, ...partidaNueva(2026, modo) }); // un solo cambio: un solo render
  },

  avisar: (texto, tipo = "info") => {
    const id = siguienteAviso++;
    set((p) => ({ avisos: [...p.avisos, { id, texto, tipo }].slice(-3) })); // máximo 3 a la vez
    setTimeout(() => get().quitarAviso(id), tipo === "error" ? 8000 : 5000);
  },
  quitarAviso: (id) => set((p) => ({ avisos: p.avisos.filter((a) => a.id !== id) })),

  decidir: async (opcionId) => {
    const antes = get().estado;
    const sit = buscarSituacion(DATOS, antes.situacion?.id);
    const op = sit?.opciones.find((o) => o.id === opcionId);
    if (!sit || !op || !antes.situacion) return;
    const zona = antes.situacion.zona;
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
      titulo: sit.titulo,
      opcion: op.texto,
      zona,
      antes: { ...antes.zonas[zona] },
      despues: { ...despues.zonas[zona] },
      retardados: Object.entries(op.retardo ?? {}).map(([clave, semanas]) => ({ clave, delta: op.efectos[clave], semanas })),
      cambios,
    };
    const ids = Object.entries(cambios).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([id]) => id);
    // En modo infantil la pantalla usa las frases de la opción (datos): no se pide reacción a la IA.
    if (antes.modo === "infantil" || !ids.length) return set({ estado: despues, resultado, reacciones: [], cargando: null });
    set({ estado: despues, resultado, reacciones: [], cargando: "reacciones" });
    try {
      const r = await ia<Reacciones>({ tarea: "reacciones", estado: despues, ids, decision: `${sit.titulo}: ${op.texto}`, cambios });
      const pedidos = new Set(ids);
      set((p) => ({
        reacciones: r.datos.reacciones.filter((x) => pedidos.has(x.id)),
        trazas: [r.traza, ...p.trazas].slice(0, 40),
        cargando: null,
      }));
    } catch (e) {
      set({ cargando: null });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },

  avanzar: async () => {
    if (get().estado.situacion || partidaTerminada(get().estado)) return;
    const s = avanzarTurno(get().estado, DATOS);
    set((p) => ({ estado: s, historia: [...p.historia, instantanea(s)], reacciones: [], resultado: null, cargando: "cronica" }));
    for (const r of s.registro.slice(0, 4)) {
      get().avisar(r.replace(/^Evento: /, ""), r.startsWith("Evento:") ? "evento" : r.startsWith("Termina:") ? "info" : "regla");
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
      const pensamientos = { ...get().pensamientos };
      const pedidos = new Set(visibles);
      for (const x of pz.datos.pensamientos) if (pedidos.has(x.id)) pensamientos[x.id] = { texto: x.pensamiento };
      set((p) => ({ cronica: c.datos, pensamientos, trazas: [c.traza, pz.traza, ...p.trazas].slice(0, 40), cargando: null }));
      if (partidaTerminada(s)) await get().pedirInforme();
    } catch (e) {
      set({ cargando: null });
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
    set({ cargando: "conversacion" });
    try {
      const r = await ia<Respuesta>({ tarea: "conversacion", estado: get().estado, id, pregunta });
      set((p) => ({
        conversaciones: { ...p.conversaciones, [id]: [...(p.conversaciones[id] ?? []), { pregunta, respuesta: r.datos.respuesta }] },
        trazas: [r.traza, ...p.trazas].slice(0, 40),
        cargando: null,
      }));
    } catch (e) {
      set({ cargando: null });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },

  pedirInforme: async () => {
    set({ cargando: "informe" });
    try {
      const r = await ia<Informe>({ tarea: "informe", estado: get().estado });
      set((p) => ({ informe: r.datos, trazas: [r.traza, ...p.trazas].slice(0, 40), cargando: null }));
    } catch (e) {
      set({ cargando: null });
      get().avisar(String(e instanceof Error ? e.message : e), "error");
    }
  },
}));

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
