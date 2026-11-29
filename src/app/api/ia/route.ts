// POST /api/ia — único punto de entrada a la IA.
// Cuerpo: { tarea, estado, ...parámetros }. Respuesta: { datos, traza }.
// La validación está en src/ia/cuerpo.ts; la coherencia de las respuestas, en src/ia/coherencia.ts.

import type { Estado } from "@/motor";
import { pedir } from "@/ia/cliente";
import { ajustarReacciones, soloPedidos } from "@/ia/coherencia";
import { fichaVecino, resumenCiudad, resumenZona } from "@/ia/contexto";
import { validarCuerpo } from "@/ia/cuerpo";
import { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "@/ia/esquemas";
import { cronicaOffline, informeOffline, pensamientosOffline, reaccionesOffline, respuestaOffline } from "@/ia/offline";
import { sistemaPara } from "@/ia/prompts";

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "El cuerpo no es JSON válido" }, { status: 400 });
  }
  const v = validarCuerpo(json);
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });
  const b = v.cuerpo;
  // Zod comprueba la forma mínima; el resto del Estado lo genera el motor en el navegador.
  const estado = b.estado as unknown as Estado;

  switch (b.tarea) {
    case "pensamientos": {
      const r = await pedir({
        tarea: "pensamientos", tipo: "corto", sistema: sistemaPara("pensamientos", estado.modo), esquema: Pensamientos,
        contexto: { ciudad: resumenCiudad(estado), vecinos: b.ids.map((id) => fichaVecino(estado, id)) },
        respaldo: () => pensamientosOffline(estado, b.ids),
      });
      return Response.json({ datos: { pensamientos: soloPedidos(r.datos.pensamientos, b.ids) }, traza: r.traza });
    }
    case "reacciones": {
      const r = await pedir({
        tarea: "reacciones", tipo: "corto", sistema: sistemaPara("reacciones", estado.modo), esquema: Reacciones,
        contexto: {
          decision: b.decision,
          zona: estado.historial.at(-1)?.zona ? resumenZona(estado, estado.historial.at(-1)!.zona!) : null,
          vecinos: b.ids.map((id) => ({ ...fichaVecino(estado, id), cambio_por_la_decision: b.cambios[id] ?? 0 })),
        },
        respaldo: () => reaccionesOffline(estado, b.ids, b.cambios),
      });
      return Response.json({
        datos: { reacciones: ajustarReacciones(r.datos.reacciones, b.ids, b.cambios) },
        traza: r.traza,
      });
    }
    case "cronica": {
      const r = await pedir({
        tarea: "cronica", tipo: "largo", sistema: sistemaPara("cronica", estado.modo), esquema: Cronica,
        contexto: { ciudad: resumenCiudad(estado) },
        respaldo: () => cronicaOffline(estado),
      });
      return Response.json(r);
    }
    case "informe": {
      const r = await pedir({
        tarea: "informe", tipo: "largo", sistema: sistemaPara("informe", estado.modo), esquema: Informe, maxTokens: 6000,
        contexto: { ciudad: resumenCiudad(estado), finales: estado.finales, historial: estado.historial.slice(-60) },
        respaldo: () => informeOffline(estado),
      });
      return Response.json(r);
    }
    case "conversacion": {
      const r = await pedir({
        tarea: "conversacion", tipo: "corto", sistema: sistemaPara("conversacion", estado.modo), esquema: Respuesta,
        contexto: { vecino: fichaVecino(estado, b.id), ciudad: resumenCiudad(estado), pregunta: b.pregunta },
        respaldo: () => respuestaOffline(estado, b.id),
      });
      return Response.json(r);
    }
  }
}
