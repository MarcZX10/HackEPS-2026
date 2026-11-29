// Esquemas Zod de todo lo que la IA devuelve. La IA nunca devuelve números de juego:
// solo texto y, en el modo libre, situaciones nuevas con deltas acotados que el motor valida.
//
// Los límites de longitud son en caracteres y están en LIMITES. Son estimaciones de diseño (no medidas):
// unos 7 caracteres por palabra, con margen, para que una respuesta desmesurada no pase la validación.
// Si falla, pedir() usa el texto sin conexión.

import { z } from "zod";

export const LIMITES = {
  /** Estimación de diseño: caracteres por palabra en castellano, con margen. */
  id: 16,
  pensamiento: 300, // 25 palabras
  frase: 400, // 30 palabras
  cita: 400,
  titular: 160, // 12 palabras
  entradilla: 600, // 2-3 frases
  pista: 500,
  tituloInforme: 200,
  retrato: 1200, // 4-6 frases
  perfil: 120,
  porQue: 400,
  desplazados: 600,
  preguntaFinal: 400,
  respuesta: 700, // 60 palabras
  /** Estimaciones para la situación libre (sin uso todavía). */
  tituloSituacion: 120,
  descripcionSituacion: 600,
  textoOpcion: 300,
  tradeOff: 400,
} as const;

export const Pensamientos = z.object({
  pensamientos: z.array(
    z.object({
      id: z.string().min(1).max(LIMITES.id).describe("Id del vecino, p. ej. V01"),
      pensamiento: z
        .string()
        .min(1)
        .max(LIMITES.pensamiento)
        .describe("Lo que piensa ahora, en primera persona, máximo 25 palabras"),
    }),
  ),
});
export type Pensamientos = z.infer<typeof Pensamientos>;

export const Reacciones = z.object({
  reacciones: z.array(
    z.object({
      id: z.string().min(1).max(LIMITES.id),
      frase: z
        .string()
        .min(1)
        .max(LIMITES.frase)
        .describe("Reacción dicha en voz alta a la decisión, máximo 30 palabras, con su voz"),
      postura: z.enum(["a favor", "en contra", "dividida"]),
    }),
  ),
});
export type Reacciones = z.infer<typeof Reacciones>;

export const Cronica = z.object({
  titular: z.string().min(1).max(LIMITES.titular).describe("Titular del periódico local ficticio, máximo 12 palabras"),
  entradilla: z.string().min(1).max(LIMITES.entradilla).describe("2-3 frases que resumen la semana"),
  voces: z
    .array(z.object({ id: z.string().min(1).max(LIMITES.id), cita: z.string().min(1).max(LIMITES.cita) }))
    .max(3),
  pista: z
    .string()
    .min(1)
    .max(LIMITES.pista)
    .describe("Qué podría pasar si sigue la tendencia, sin dar consejos de qué elegir"),
});
export type Cronica = z.infer<typeof Cronica>;

export const Informe = z.object({
  titulo: z.string().min(1).max(LIMITES.tituloInforme),
  retrato: z.string().min(1).max(LIMITES.retrato).describe("Retrato de la ciudad resultante en 4-6 frases"),
  ganadores: z.array(
    z.object({ perfil: z.string().min(1).max(LIMITES.perfil), por_que: z.string().min(1).max(LIMITES.porQue) }),
  ),
  perdedores: z.array(
    z.object({ perfil: z.string().min(1).max(LIMITES.perfil), por_que: z.string().min(1).max(LIMITES.porQue) }),
  ),
  desplazados: z
    .string()
    .min(1)
    .max(LIMITES.desplazados)
    .describe("Problemas que se movieron a otra zona en lugar de resolverse"),
  pregunta_final: z
    .string()
    .min(1)
    .max(LIMITES.preguntaFinal)
    .describe("Una pregunta abierta para reflexionar, sin respuesta correcta"),
});
export type Informe = z.infer<typeof Informe>;

export const Respuesta = z.object({
  respuesta: z.string().min(1).max(LIMITES.respuesta).describe("Respuesta del vecino, máximo 60 palabras, con su voz"),
  animo_percibido: z.enum(["mejor", "igual", "peor"]),
});
export type Respuesta = z.infer<typeof Respuesta>;

const Delta = z.number().int().min(-3).max(3);
export const SituacionNueva = z.object({
  titulo: z.string().min(1).max(LIMITES.tituloSituacion),
  descripcion: z.string().min(1).max(LIMITES.descripcionSituacion),
  perfiles: z.array(z.string()).min(3).max(6),
  opciones: z
    .array(
      z.object({
        id: z.enum(["A", "B", "C", "D"]),
        texto: z.string().min(1).max(LIMITES.textoOpcion),
        tipo: z.enum(["sancion", "mediacion", "infraestructura", "educacion", "participacion", "comunicacion", "no_intervenir", "mixta"]),
        coste: z.enum(["cero", "bajo", "medio", "medio-alto", "alto"]),
        efectos: z.record(z.string(), Delta),
      }),
    )
    .min(3)
    .max(4),
  trade_off: z.string().min(1).max(LIMITES.tradeOff),
});
export type SituacionNueva = z.infer<typeof SituacionNueva>;
