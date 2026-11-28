"use client";
// Estado de la interfaz (Zustand). El motor es puro: aquí solo se guarda el Estado que devuelve
// y lo que la IA ha narrado. Las llamadas a la IA pasan por /api/ia.

import { create } from "zustand";
import {
  DATOS, activarAccion, avanzarTurno, crearPartida, decidir, desactivarAccion, elegirSituacion,
  indicadoresGlobales, partidaTerminada, type Estado,
} from "@/motor";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "@/ia/esquemas";
import type { Traza } from "@/ia/cliente";

export type Capa = "convivencia" | "ruido" | "seguridad_noche" | "inclusion" | "limpieza" | "confianza" | "actividad";

interface Punto { semana: number; [ind: string]: number }

interface Partida {
  estado: Estado;
  historia: Punto[];
  zona: string | null;
  vecino: string | null;
  capa: Capa;
  pensamientos: Record<string, { texto: string; emoji: string }>;
  reacciones: Reacciones["reacciones"];
  ultimaDecision: string | null;
  cronica: Cronica | null;
  informe: Informe | null;
  conversacion: { pregunta: string; respuesta: string }[];
  trazas: Traza[];
  cargando: string | null;
  error: string | null;

  nueva: (semilla?: number) => void;
  elegirZona: (z: string | null) => void;
  elegirVecino: (v: string | null) => void;
  elegirCapa: (c: Capa) => void;
  decidir: (opcion: string) => Promise<void>;
  avanzar: () => Promise<void>;
  activar: (accion: string) => void;
  desactivar: (accion: string) => void;
  preguntar: (pregunta: string) => Promise<void>;
  pedirInforme: () => Promise<void>;
}

const punto = (s: Estado): Punto => ({ semana: s.turno + 1, ...indicadoresGlobales(s) });

async function ia<T>(cuerpo: Record<string, unknown>): Promise<{ datos: T; traza: Traza }> {
  const r = await fetch("/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(`IA: ${r.status}`);
  return r.json();
}

function inicial(semilla = 2026): Estado {
  return elegirSituacion(crearPartida(DATOS, semilla), DATOS);
}

export const usePartida = create<Partida>((set, get) => ({
  estado: inicial(),
  historia: [punto(inicial())],
  zona: null,
  vecino: null,
  capa: "convivencia",
  pensamientos: {},
  reacciones: [],
  ultimaDecision: null,
  cronica: null,
  informe: null,
  conversacion: [],
  trazas: [],
  cargando: null,
  error: null,

  nueva: (semilla) => {
    const s = inicial(semilla ?? Math.floor(Math.random() * 1e6));
    set({ estado: s, historia: [punto(s)], zona: null, vecino: null, pensamientos: {}, reacciones: [], cronica: null, informe: null, conversacion: [], trazas: [], ultimaDecision: null });
  },
  elegirZona: (zona) => set({ zona }),
  elegirVecino: (vecino) => set({ vecino, conversacion: [] }),
  elegirCapa: (capa) => set({ capa }),

  decidir: async (opcionId) => {
    const antes = get().estado;
    const sit = DATOS.situaciones.find((x) => x.id === antes.situacion?.id);
    const op = sit?.opciones.find((o) => o.id === opcionId);
    if (!sit || !op) return;
    const despues = decidir(antes, DATOS, opcionId);
    // Cambio por vecino = variación de su memoria por esta decisión (puntos de ánimo).
    const cambios: Record<string, number> = {};
    for (const v of DATOS.vecinos) {
      const d = despues.vecinos[v.id].memoria - antes.vecinos[v.id].memoria;
      if (Math.abs(d) > 0.01) cambios[v.id] = Math.round(d);
    }
    const ids = Object.entries(cambios).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([id]) => id);
    set({ estado: despues, ultimaDecision: `${sit.titulo}: ${op.texto}`, reacciones: [], cargando: "reacciones" });
    if (!ids.length) return set({ cargando: null });
    try {
      const r = await ia<Reacciones>({ tarea: "reacciones", estado: despues, ids, decision: `${sit.titulo}: ${op.texto}`, cambios });
      set((p) => ({ reacciones: r.datos.reacciones, trazas: [r.traza, ...p.trazas].slice(0, 30), cargando: null }));
    } catch (e) {
      set({ error: String(e), cargando: null });
    }
  },

  avanzar: async () => {
    const s = avanzarTurno(get().estado, DATOS);
    set((p) => ({ estado: s, historia: [...p.historia, punto(s)], reacciones: [], cargando: "cronica" }));
    try {
      const visibles = DATOS.vecinos
        .filter((v) => (get().zona ? v.zona_casa === get().zona || v.rutina.some((r) => r.zona === get().zona) : v.demo))
        .slice(0, 10)
        .map((v) => v.id);
      const [c, pz] = await Promise.all([
        ia<Cronica>({ tarea: "cronica", estado: s }),
        ia<Pensamientos>({ tarea: "pensamientos", estado: s, ids: visibles }),
      ]);
      const pensamientos = { ...get().pensamientos };
      for (const x of pz.datos.pensamientos) pensamientos[x.id] = { texto: x.pensamiento, emoji: x.emoji };
      set((p) => ({ cronica: c.datos, pensamientos, trazas: [c.traza, pz.traza, ...p.trazas].slice(0, 30), cargando: null }));
      if (partidaTerminada(s)) await get().pedirInforme();
    } catch (e) {
      set({ error: String(e), cargando: null });
    }
  },

  activar: (accion) => {
    try { set({ estado: activarAccion(get().estado, DATOS, accion, get().zona ?? undefined) }); }
    catch (e) { set({ error: e instanceof Error ? e.message : String(e) }); }
  },
  desactivar: (accion) => set({ estado: desactivarAccion(get().estado, DATOS, accion) }),

  preguntar: async (pregunta) => {
    const id = get().vecino;
    if (!id) return;
    set({ cargando: "conversacion" });
    try {
      const r = await ia<Respuesta>({ tarea: "conversacion", estado: get().estado, id, pregunta });
      set((p) => ({ conversacion: [...p.conversacion, { pregunta, respuesta: r.datos.respuesta }], trazas: [r.traza, ...p.trazas].slice(0, 30), cargando: null }));
    } catch (e) {
      set({ error: String(e), cargando: null });
    }
  },

  pedirInforme: async () => {
    set({ cargando: "informe" });
    try {
      const r = await ia<Informe>({ tarea: "informe", estado: get().estado });
      set((p) => ({ informe: r.datos, trazas: [r.traza, ...p.trazas].slice(0, 30), cargando: null }));
    } catch (e) {
      set({ error: String(e), cargando: null });
    }
  },
}));
