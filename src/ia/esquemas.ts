// Esquemas Zod de todo lo que la IA devuelve. La IA nunca devuelve números de juego:
// solo texto y, en el modo libre, situaciones nuevas con deltas acotados que el motor valida.

import { z } from "zod";

export const Pensamientos = z.object({
  pensamientos: z.array(
    z.object({
      id: z.string().describe("Id del vecino, p. ej. V01"),
      pensamiento: z.string().describe("Lo que piensa ahora, en primera persona, máximo 25 palabras"),
      emoji: z.string().describe("Un solo emoji que resuma su ánimo"),
    }),
  ),
});
export type Pensamientos = z.infer<typeof Pensamientos>;

export const Reacciones = z.object({
  reacciones: z.array(
    z.object({
      id: z.string(),
      frase: z.string().describe("Reacción dicha en voz alta a la decisión, máximo 30 palabras, con su voz"),
      postura: z.enum(["a favor", "en contra", "dividida"]),
    }),
  ),
});
export type Reacciones = z.infer<typeof Reacciones>;

export const Cronica = z.object({
  titular: z.string().describe("Titular del periódico local ficticio, máximo 12 palabras"),
  entradilla: z.string().describe("2-3 frases que resumen la semana"),
  voces: z.array(z.object({ id: z.string(), cita: z.string() })).max(3),
  pista: z.string().describe("Qué podría pasar si sigue la tendencia, sin dar consejos de qué elegir"),
});
export type Cronica = z.infer<typeof Cronica>;

export const Informe = z.object({
  titulo: z.string(),
  retrato: z.string().describe("Retrato de la ciudad resultante en 4-6 frases"),
  ganadores: z.array(z.object({ perfil: z.string(), por_que: z.string() })),
  perdedores: z.array(z.object({ perfil: z.string(), por_que: z.string() })),
  desplazados: z.string().describe("Problemas que se movieron a otra zona en lugar de resolverse"),
  pregunta_final: z.string().describe("Una pregunta abierta para reflexionar, sin respuesta correcta"),
});
export type Informe = z.infer<typeof Informe>;

export const Respuesta = z.object({
  respuesta: z.string().describe("Respuesta del vecino, máximo 60 palabras, con su voz"),
  animo_percibido: z.enum(["mejor", "igual", "peor"]),
});
export type Respuesta = z.infer<typeof Respuesta>;

const Delta = z.number().int().min(-3).max(3);
export const SituacionNueva = z.object({
  titulo: z.string(),
  descripcion: z.string(),
  perfiles: z.array(z.string()).min(3).max(6),
  opciones: z
    .array(
      z.object({
        id: z.enum(["A", "B", "C", "D"]),
        texto: z.string(),
        tipo: z.enum(["sancion", "mediacion", "infraestructura", "educacion", "participacion", "comunicacion", "no_intervenir", "mixta"]),
        coste: z.enum(["cero", "bajo", "medio", "medio-alto", "alto"]),
        efectos: z.record(z.string(), Delta),
      }),
    )
    .min(3)
    .max(4),
  trade_off: z.string(),
});
export type SituacionNueva = z.infer<typeof SituacionNueva>;
