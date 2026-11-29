// Atiende una petición de /api/ia ya validada: arma la llamada de cada tarea y da forma a la respuesta.
// Lo usan la ruta (con pedir: la IA y, si falla, el texto sin conexión) y local.ts (solo el texto sin conexión).
// Sin servidor ni SDK: puede ir en la versión estática.

import type { Estado } from "@/motor";
import { ajustarReacciones, soloPedidos } from "./coherencia";
import { fichaVecino, resumenCiudad, resumenZona } from "./contexto";
import type { CuerpoIA } from "./cuerpo";
import { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "./esquemas";
import { cronicaOffline, informeOffline, pensamientosOffline, reaccionesOffline, respuestaOffline } from "./offline";
import { sistemaPara } from "./prompts";
import type { Pedir, Traza } from "./tipos";

export interface Atendida {
  datos: unknown;
  traza: Traza;
}

export async function atender(b: CuerpoIA, pedir: Pedir): Promise<Atendida> {
  // Zod comprueba la forma mínima; el resto del Estado lo genera el motor en el navegador.
  const estado = b.estado as unknown as Estado;
  const idioma = b.idioma;

  switch (b.tarea) {
    case "pensamientos": {
      const r = await pedir({
        tarea: "pensamientos", tipo: "corto", sistema: sistemaPara("pensamientos", estado.modo, idioma), esquema: Pensamientos,
        contexto: { ciudad: resumenCiudad(estado, idioma), vecinos: b.ids.map((id) => fichaVecino(estado, id, idioma)) },
        respaldo: () => pensamientosOffline(estado, b.ids, idioma),
      });
      return { datos: { pensamientos: soloPedidos(r.datos.pensamientos, b.ids) }, traza: r.traza };
    }
    case "reacciones": {
      const r = await pedir({
        tarea: "reacciones", tipo: "corto", sistema: sistemaPara("reacciones", estado.modo, idioma), esquema: Reacciones,
        contexto: {
          decision: b.decision,
          zona: estado.historial.at(-1)?.zona ? resumenZona(estado, estado.historial.at(-1)!.zona!, idioma) : null,
          vecinos: b.ids.map((id) => ({ ...fichaVecino(estado, id, idioma), cambio_por_la_decision: b.cambios[id] ?? 0 })),
        },
        respaldo: () => reaccionesOffline(estado, b.ids, b.cambios, idioma),
      });
      return { datos: { reacciones: ajustarReacciones(r.datos.reacciones, b.ids, b.cambios) }, traza: r.traza };
    }
    case "cronica": {
      const r = await pedir({
        tarea: "cronica", tipo: "largo", sistema: sistemaPara("cronica", estado.modo, idioma), esquema: Cronica,
        contexto: { ciudad: resumenCiudad(estado, idioma) },
        respaldo: () => cronicaOffline(estado, idioma),
      });
      return { datos: r.datos, traza: r.traza };
    }
    case "informe": {
      const r = await pedir({
        tarea: "informe", tipo: "largo", sistema: sistemaPara("informe", estado.modo, idioma), esquema: Informe, maxTokens: 6000,
        contexto: { ciudad: resumenCiudad(estado, idioma), finales: estado.finales, historial: estado.historial.slice(-60) },
        respaldo: () => informeOffline(estado, idioma),
      });
      return { datos: r.datos, traza: r.traza };
    }
    case "conversacion": {
      const r = await pedir({
        tarea: "conversacion", tipo: "corto", sistema: sistemaPara("conversacion", estado.modo, idioma), esquema: Respuesta,
        contexto: { vecino: fichaVecino(estado, b.id, idioma), ciudad: resumenCiudad(estado, idioma), pregunta: b.pregunta },
        respaldo: () => respuestaOffline(estado, b.id, idioma),
      });
      return { datos: r.datos, traza: r.traza };
    }
  }
}
