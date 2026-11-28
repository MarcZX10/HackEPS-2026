// POST /api/ia — único punto de entrada a la IA.
// Cuerpo: { tarea, estado, ...parámetros }. Respuesta: { datos, traza }.

import { z } from "zod";
import type { Estado } from "@/motor";
import { pedir } from "@/ia/cliente";
import { fichaVecino, resumenCiudad, resumenZona } from "@/ia/contexto";
import { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "@/ia/esquemas";
import { cronicaOffline, informeOffline, pensamientosOffline, reaccionesOffline, respuestaOffline } from "@/ia/offline";
import { sistemaPara } from "@/ia/prompts";

const Cuerpo = z.discriminatedUnion("tarea", [
  z.object({ tarea: z.literal("pensamientos"), estado: z.any(), ids: z.array(z.string()).max(12) }),
  z.object({
    tarea: z.literal("reacciones"), estado: z.any(), ids: z.array(z.string()).max(8),
    decision: z.string(), cambios: z.record(z.string(), z.number()),
  }),
  z.object({ tarea: z.literal("cronica"), estado: z.any() }),
  z.object({ tarea: z.literal("informe"), estado: z.any() }),
  z.object({ tarea: z.literal("conversacion"), estado: z.any(), id: z.string(), pregunta: z.string().max(400) }),
]);

export async function POST(req: Request) {
  const parsed = Cuerpo.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: parsed.error.message }, { status: 400 });
  const b = parsed.data;
  const estado = b.estado as Estado;

  switch (b.tarea) {
    case "pensamientos":
      return Response.json(await pedir({
        tarea: "pensamientos", tipo: "corto", sistema: sistemaPara("pensamientos", estado.modo), esquema: Pensamientos,
        contexto: { ciudad: resumenCiudad(estado), vecinos: b.ids.map((id) => fichaVecino(estado, id)) },
        respaldo: () => pensamientosOffline(estado, b.ids),
      }));
    case "reacciones":
      return Response.json(await pedir({
        tarea: "reacciones", tipo: "corto", sistema: sistemaPara("reacciones", estado.modo), esquema: Reacciones,
        contexto: {
          decision: b.decision,
          zona: estado.historial.at(-1)?.zona ? resumenZona(estado, estado.historial.at(-1)!.zona!) : null,
          vecinos: b.ids.map((id) => ({ ...fichaVecino(estado, id), cambio_por_la_decision: b.cambios[id] ?? 0 })),
        },
        respaldo: () => reaccionesOffline(estado, b.ids, b.cambios),
      }));
    case "cronica":
      return Response.json(await pedir({
        tarea: "cronica", tipo: "largo", sistema: sistemaPara("cronica", estado.modo), esquema: Cronica,
        contexto: { ciudad: resumenCiudad(estado) },
        respaldo: () => cronicaOffline(estado),
      }));
    case "informe":
      return Response.json(await pedir({
        tarea: "informe", tipo: "largo", sistema: sistemaPara("informe", estado.modo), esquema: Informe, maxTokens: 6000,
        contexto: { ciudad: resumenCiudad(estado), finales: estado.finales, historial: estado.historial.slice(-60) },
        respaldo: () => informeOffline(estado),
      }));
    case "conversacion":
      return Response.json(await pedir({
        tarea: "conversacion", tipo: "corto", sistema: sistemaPara("conversacion", estado.modo), esquema: Respuesta,
        contexto: { vecino: fichaVecino(estado, b.id), ciudad: resumenCiudad(estado), pregunta: b.pregunta },
        respaldo: () => respuestaOffline(estado, b.id),
      }));
  }
}
