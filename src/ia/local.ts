// Versión sin servidor (GitHub Pages): atiende la misma petición que POST /api/ia, pero solo con el texto
// sin conexión. No llama a Anthropic ni importa nada de servidor (ni SDK ni cliente.ts).

import { validarCuerpo } from "./cuerpo";
import { atender, type Atendida } from "./tareas";
import { MODELOS, type Pedir } from "./tipos";

/** Como pedir() cuando no hay clave: el texto sin conexión, con la traza marcada como tal. */
const sinConexion: Pedir = async (p) => ({
  datos: p.respaldo(),
  traza: { tarea: p.tarea, modelo: MODELOS[p.tipo], ms: 0, sin_conexion: true },
});

/**
 * Responde una petición de /api/ia sin conexión. Lanza un Error con el motivo si el cuerpo no es válido
 * (la misma validación que la ruta).
 */
export async function responderLocal(json: unknown): Promise<Atendida> {
  const v = validarCuerpo(json);
  if (!v.ok) throw new Error(v.error);
  return atender(v.cuerpo, sinConexion);
}
