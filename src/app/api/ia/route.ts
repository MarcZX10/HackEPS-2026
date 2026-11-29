// POST /api/ia — único punto de entrada a la IA en el servidor.
// Cuerpo: { tarea, idioma?, estado, ...parámetros }. Respuesta: { datos, traza }.
// La validación está en src/ia/cuerpo.ts; el reparto de cada tarea, en src/ia/tareas.ts.

import { pedir } from "@/ia/cliente";
import { validarCuerpo } from "@/ia/cuerpo";
import { atender } from "@/ia/tareas";

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "El cuerpo no es JSON válido" }, { status: 400 });
  }
  const v = validarCuerpo(json);
  if (!v.ok) return Response.json({ error: v.error }, { status: 400 });
  return Response.json(await atender(v.cuerpo, pedir));
}
