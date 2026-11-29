// Textos del estado de la partida (src/estado/partida.ts): frases de la región aria-live y errores de la IA.
import { definir } from "../textos";

export const estado = definir({
  es: {
    anuncio: {
      situacion: (semana: number, titulo: string, zona: string) => `Semana ${semana}: ${titulo} en ${zona}`,
      decision: "Decisión aplicada",
      cronica: "Crónica publicada",
    },
    errores: {
      ia: (status: number) => `La IA no ha respondido (${status})`,
    },
  },
  ca: {
    anuncio: {
      situacion: (semana, titulo, zona) => `Setmana ${semana}: ${titulo} a ${zona}`,
      decision: "Decisió aplicada",
      cronica: "Crònica publicada",
    },
    errores: {
      ia: (status) => `La IA no ha respost (${status})`,
    },
  },
  en: {
    anuncio: {
      situacion: (semana, titulo, zona) => `Week ${semana}: ${titulo} in ${zona}`,
      decision: "Decision applied",
      cronica: "Chronicle published",
    },
    errores: {
      ia: (status) => `The AI did not respond (${status})`,
    },
  },
});
