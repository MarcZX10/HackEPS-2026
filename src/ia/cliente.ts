// Llamadas a Claude. Solo se ejecuta en el servidor (la clave nunca llega al navegador).
// Si no hay clave o la llamada falla, se devuelve el texto sin conexión de offline.ts.

import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/** Modelos por tarea: Opus para textos largos con criterio, Haiku para muchos textos cortos. */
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
  cache_leida?: number;
  sin_conexion: boolean;
  error?: string;
}

let cliente: Anthropic | null = null;
function obtenerCliente(): Anthropic | null {
  if (process.env.LLEIDA_VIVA_SIN_IA === "1") return null;
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  cliente ??= new Anthropic();
  return cliente;
}

interface Peticion<T extends z.ZodType> {
  tarea: string;
  tipo: keyof typeof MODELOS;
  sistema: string;
  contexto: unknown;
  esquema: T;
  respaldo: () => z.infer<T>;
  maxTokens?: number;
}

/**
 * Pide a Claude una salida estructurada validada con Zod.
 * - Opus: con fallbacks de servidor ("default") por si el modelo rechaza la petición.
 * - El prompt de sistema lleva cache_control: es fijo y se reutiliza en toda la partida.
 */
export async function pedir<T extends z.ZodType>(p: Peticion<T>): Promise<{ datos: z.infer<T>; traza: Traza }> {
  const modelo = MODELOS[p.tipo];
  const inicio = Date.now();
  const c = obtenerCliente();
  if (!c) return { datos: p.respaldo(), traza: { tarea: p.tarea, modelo, ms: 0, sin_conexion: true } };

  const system = [{ type: "text" as const, text: p.sistema, cache_control: { type: "ephemeral" as const } }];
  const messages = [{ role: "user" as const, content: `Contexto del juego (JSON):\n${JSON.stringify(p.contexto)}` }];

  try {
    let datos: z.infer<T> | null;
    let usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null };
    let stop: string | null;
    if (p.tipo === "largo") {
      const r = await c.beta.messages.parse({
        model: modelo,
        max_tokens: p.maxTokens ?? 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(p.esquema) },
        system,
        messages,
      });
      datos = r.parsed_output as z.infer<T> | null;
      usage = r.usage;
      stop = r.stop_reason;
    } else {
      const r = await c.messages.parse({
        model: modelo,
        max_tokens: p.maxTokens ?? 2000,
        output_config: { effort: "low", format: zodOutputFormat(p.esquema) },
        system,
        messages,
      });
      datos = r.parsed_output as z.infer<T> | null;
      usage = r.usage;
      stop = r.stop_reason;
    }
    if (stop === "refusal" || !datos) throw new Error(stop === "refusal" ? "La IA ha rechazado la petición" : "Salida no válida");
    return {
      datos,
      traza: {
        tarea: p.tarea, modelo, ms: Date.now() - inicio, sin_conexion: false,
        tokens_entrada: usage.input_tokens, tokens_salida: usage.output_tokens,
        cache_leida: usage.cache_read_input_tokens ?? 0,
      },
    };
  } catch (e) {
    const error =
      e instanceof Anthropic.RateLimitError ? "Límite de peticiones" :
      e instanceof Anthropic.APIConnectionError ? "Sin conexión con la API" :
      e instanceof Anthropic.APIError ? `Error de la API (${e.status})` :
      e instanceof Error ? e.message : String(e);
    return { datos: p.respaldo(), traza: { tarea: p.tarea, modelo, ms: Date.now() - inicio, sin_conexion: true, error } };
  }
}
