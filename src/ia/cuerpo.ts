// Validación del cuerpo de POST /api/ia. Pura (sin red ni IA): la usan la ruta, local.ts y los tests.
// El estado de la partida se valida en su forma mínima; el resto de sus campos se acepta tal cual.

import { z } from "zod";
import { DATOS } from "@/motor";
import type { Idioma } from "@/i18n/idioma";
import { LIMITES } from "./esquemas";

export const TAREAS = ["pensamientos", "reacciones", "cronica", "informe", "conversacion"] as const;

/** Idiomas que acepta la IA. Catalán por defecto. */
export const IDIOMAS_IA = ["ca", "es", "en"] as const satisfies readonly Idioma[];
const IdiomaPeticion = z.enum(IDIOMAS_IA, "debe ser «ca», «es» o «en»").default("ca");

/** Máximos de ids: las pantallas piden hasta 10 vecinos para pensamientos y hasta 6 para reacciones. */
const MAX_IDS_PENSAMIENTOS = 12;
const MAX_IDS_REACCIONES = 8;
/** Longitud máxima de la pregunta libre a un vecino (caracteres). */
export const MAX_PREGUNTA = 400;
/** Longitud máxima de la descripción de la decisión que llega desde la interfaz (caracteres). */
const MAX_DECISION = 500;

const IDS_VECINOS = new Set(DATOS.vecinos.map((v) => v.id));
const idVecino = z
  .string()
  .min(1)
  .max(LIMITES.id)
  .refine((id) => IDS_VECINOS.has(id), "no es un vecino de la partida");

/** Forma mínima del estado: lo que la ruta necesita para armar el contexto. */
const EstadoMinimo = z.looseObject({
  modo: z.enum(["adulto", "infantil"], "debe ser «adulto» o «infantil»"),
  turno: z.number().int().min(0),
  zonas: z.record(z.string(), z.unknown()),
  vecinos: z.record(z.string(), z.unknown()),
  historial: z.array(z.unknown()),
  activas: z.array(z.unknown()),
  finales: z.array(z.string()),
  registro: z.array(z.string()),
});

const Cuerpo = z.discriminatedUnion("tarea", [
  z.object({
    tarea: z.literal("pensamientos"),
    idioma: IdiomaPeticion,
    estado: EstadoMinimo,
    ids: z.array(idVecino).max(MAX_IDS_PENSAMIENTOS),
  }),
  z.object({
    tarea: z.literal("reacciones"),
    idioma: IdiomaPeticion,
    estado: EstadoMinimo,
    ids: z.array(idVecino).max(MAX_IDS_REACCIONES),
    decision: z.string().min(1).max(MAX_DECISION),
    cambios: z.record(z.string(), z.number().finite()),
  }),
  z.object({ tarea: z.literal("cronica"), idioma: IdiomaPeticion, estado: EstadoMinimo }),
  z.object({ tarea: z.literal("informe"), idioma: IdiomaPeticion, estado: EstadoMinimo }),
  z.object({
    tarea: z.literal("conversacion"),
    idioma: IdiomaPeticion,
    estado: EstadoMinimo,
    id: idVecino,
    pregunta: z.string().trim().min(1).max(MAX_PREGUNTA),
  }),
]);

export type CuerpoIA = z.infer<typeof Cuerpo>;
export type ResultadoCuerpo = { ok: true; cuerpo: CuerpoIA } | { ok: false; error: string };

type Incidencia = z.ZodError["issues"][number];

/** Frase clara en castellano para una incidencia de Zod. */
function describir(i: Incidencia): string {
  switch (i.code) {
    case "too_big": return `demasiado largo o demasiados elementos (máximo ${String(i.maximum)})`;
    case "too_small": return `demasiado corto o con pocos elementos (mínimo ${String(i.minimum)})`;
    case "invalid_type": return "tipo de dato no válido";
    case "invalid_value": return `valor no permitido (${i.values.map(String).join(", ")})`;
    default: return i.message;
  }
}

/** Valida el cuerpo de la petición. Devuelve el cuerpo tipado o un mensaje de error para el cliente. */
export function validarCuerpo(json: unknown): ResultadoCuerpo {
  if (!json || typeof json !== "object" || Array.isArray(json)) {
    return { ok: false, error: "El cuerpo debe ser un objeto JSON" };
  }
  const tarea = (json as { tarea?: unknown }).tarea;
  if (typeof tarea !== "string" || !(TAREAS as readonly string[]).includes(tarea)) {
    return { ok: false, error: `Tarea no válida. Tareas permitidas: ${TAREAS.join(", ")}` };
  }

  const r = Cuerpo.safeParse(json);
  if (!r.success) {
    const primera = r.error.issues[0];
    const campo = primera.path.length ? primera.path.join(".") : "cuerpo";
    return { ok: false, error: `Campo «${campo}»: ${describir(primera)}` };
  }

  const b = r.data;
  const ids = b.tarea === "conversacion" ? [b.id] : "ids" in b ? b.ids : [];
  for (const id of ids) {
    if (!b.estado.vecinos[id]) return { ok: false, error: `El estado de la partida no tiene al vecino ${id}` };
  }
  if (b.tarea === "conversacion" && b.estado.modo === "infantil") {
    return { ok: false, error: "La conversación libre no está disponible en modo infantil" };
  }
  return { ok: true, cuerpo: b };
}
