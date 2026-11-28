// Textos sin conexión: se generan a partir del estado del motor, sin IA.
// Sirven para el plan B de la demo y para desarrollar sin clave.

import { DATOS, etiquetaAnimo, indicadoresGlobales, satisfaccionPerfiles, type Estado } from "@/motor";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "./esquemas";

const NOMBRES_NEC: Record<string, string> = {
  descanso: "dormir bien", seguridad: "sentirme segura", social: "ver a gente",
  movilidad: "moverme sin obstáculos", entorno: "un barrio cuidado", pertenencia: "sentirme parte",
};

function peorNecesidad(estado: Estado, id: string): string {
  const n = estado.vecinos[id].necesidades;
  return Object.entries(n).sort((a, b) => a[1] - b[1])[0][0];
}

const emoji = (animo: number) => (animo < 20 ? "😫" : animo < 40 ? "😠" : animo < 60 ? "😐" : animo < 80 ? "🙂" : "😄");

export function pensamientosOffline(estado: Estado, ids: string[]): Pensamientos {
  return {
    pensamientos: ids.map((id) => {
      const ve = estado.vecinos[id];
      const peor = NOMBRES_NEC[peorNecesidad(estado, id)];
      const tendencia = ve.ultimoCambio > 2
        ? elegir(["Esta semana algo ha mejorado.", "Hoy se respira mejor por aquí.", "Parece que las cosas van a mejor."], id, estado.turno)
        : ve.ultimoCambio < -2
          ? elegir(["Esta semana ha ido a peor.", "Cada día cuesta un poco más.", "No sé cuánto más voy a aguantar así."], id, estado.turno)
          : elegir(["Todo sigue igual.", "Otra semana más, sin grandes cambios.", "Ni mejor ni peor, la verdad."], id, estado.turno);
      return { id, pensamiento: `${tendencia} Lo que más echo en falta: ${peor}.`, emoji: emoji(ve.animo) };
    }),
  };
}

const FRASES = {
  "a favor": [
    "Por fin alguien piensa en gente como yo.",
    "Esto sí se nota en el día a día.",
    "Mira, no me lo esperaba, pero bien hecho.",
    "Ya era hora. Ojalá dure.",
    "Así da gusto bajar a la calle.",
  ],
  "en contra": [
    "Otra vez decidiendo sin contar con nosotros.",
    "Y a mí, ¿quién me pregunta?",
    "Esto lo pagaremos los de siempre.",
    "No sé quién lo ha pensado, pero no vive aquí.",
    "Pues nada, a aguantarse toca.",
  ],
  dividida: [
    "Ya veremos. Hay cosas buenas y cosas que no me convencen.",
    "Ni fu ni fa. Habrá que ver cómo acaba.",
    "Entiendo la idea, pero tengo mis dudas.",
  ],
} as const;

/** Elección estable por vecino: el mismo vecino no repite la frase del de al lado. */
const elegir = <T,>(lista: readonly T[], id: string, salto: number) =>
  lista[(Number(id.replace(/\D/g, "")) + salto) % lista.length];

export function reaccionesOffline(estado: Estado, ids: string[], cambios: Record<string, number>): Reacciones {
  return {
    reacciones: ids.map((id) => {
      const d = cambios[id] ?? 0;
      const postura = d > 1 ? "a favor" : d < -1 ? "en contra" : "dividida";
      const v = DATOS.vecinos.find((x) => x.id === id);
      let frase: string = elegir(FRASES[postura], id, estado.turno);
      if (postura === "en contra" && v) frase += ` Con lo que me preocupa ${v.preocupacion.charAt(0).toLowerCase()}${v.preocupacion.slice(1).replace(/\.$/, "")}…`;
      return { id, frase, postura };
    }),
  };
}

export function cronicaOffline(estado: Estado): Cronica {
  const g = indicadoresGlobales(estado);
  const peor = Object.entries(g).filter(([k]) => k !== "ruido").sort((a, b) => a[1] - b[1])[0];
  return {
    titular: `Semana ${estado.turno + 1}: la ciudad mira de reojo su ${peor[0].replace("_", " ")}`,
    entradilla: estado.registro.slice(0, 3).join(". ") || "Una semana tranquila en Lleida.",
    voces: [],
    pista: `La convivencia está en ${g.convivencia} y la confianza en ${g.confianza}.`,
  };
}

export function informeOffline(estado: Estado): Informe {
  const sat = Object.entries(satisfaccionPerfiles(estado, DATOS)).sort((a, b) => b[1] - a[1]);
  const nombre = (id: string) => DATOS.perfiles.find((p) => p.id === id)?.nombre ?? id;
  return {
    titulo: estado.finales[0]?.replace("FIN_", "Ciudad ").toLowerCase() ?? "Un año en Lleida",
    retrato: `Después de ${estado.turno} semanas, la convivencia media está en ${indicadoresGlobales(estado).convivencia}.`,
    ganadores: sat.slice(0, 3).map(([p, v]) => ({ perfil: nombre(p), por_que: `Ánimo medio de ${v}.` })),
    perdedores: sat.slice(-3).map(([p, v]) => ({ perfil: nombre(p), por_que: `Ánimo medio de ${v}.` })),
    desplazados: "Revisa en el historial qué reglas de desplazamiento se activaron.",
    pregunta_final: "¿A quién estarías dispuesto a dejar de lado la próxima vez, y por qué?",
  };
}

export function respuestaOffline(estado: Estado, id: string): Respuesta {
  const ve = estado.vecinos[id];
  return {
    respuesta: `Ahora mismo estoy ${etiquetaAnimo(ve.animo)}. Lo que más me preocupa es ${NOMBRES_NEC[peorNecesidad(estado, id)]}.`,
    animo_percibido: "igual",
  };
}
