// Tipos y modelos de las llamadas a la IA. Sin servidor ni SDK: los usan cliente.ts (servidor, con Claude),
// tareas.ts y local.ts (solo sin conexión, para la versión estática de GitHub Pages).

import type { z } from "zod";

export const MODELOS = {
  largo: "claude-opus-5-5",
  corto: "claude-haiku-5-5",
} as const;

export interface Traza {
  tarea: string;
  modelo: string;
  ms: number;
  tokens_entrada?: number;
  tokens_salida?: number;
  /** Tokens leídos de la caché del prompt de sistema. */
  cache_leida?: number;
  /** Tokens escritos en la caché del prompt de sistema. */
  cache_escrita?: number;
  sin_conexion: boolean;
  error?: string;
}

/** Una tarea a la IA: el prompt, el esquema de salida y el texto sin conexión que se usa si falla. */
export interface Peticion<T extends z.ZodType> {
  tarea: string;
  tipo: keyof typeof MODELOS;
  sistema: string;
  contexto: unknown;
  esquema: T;
  respaldo: () => z.infer<T>;
  maxTokens?: number;
}

/** Cómo se resuelve una petición: con la IA (pedir, en el servidor) o solo con el texto sin conexión (local.ts). */
export type Pedir = <T extends z.ZodType>(p: Peticion<T>) => Promise<{ datos: z.infer<T>; traza: Traza }>;
