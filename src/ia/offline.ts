// Textos sin conexión: se generan a partir del estado del motor, sin IA.
// Sirven para el plan B de la demo y para desarrollar sin clave.
// Con estado.modo === "infantil" usan lenguaje sencillo para niñas y niños de 8 a 12 años.

import {
  DATOS, buscarSituacion, etiquetaAnimo, indicadoresGlobales, satisfaccionPerfiles, type Estado, type Opcion,
} from "@/motor";
import { NOMBRE_INDICADOR } from "@/lib/consells";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "./esquemas";

/** Títulos legibles de los finales (`FIN_*`, reglas R008 a R011). */
const TITULO_FINAL: Record<string, string> = {
  FIN_CONVIVIAL: "Ciudad convivial",
  FIN_FRACTURA: "Ciudad fracturada",
  FIN_EQUILIBRIO: "Equilibrio difícil",
  FIN_VIGILADA: "Ciudad vigilada",
};

/** Artículo del nombre de un indicador cuando no es femenino (los demás son femeninos: «la convivencia»). */
const ARTICULO_INDICADOR: Record<string, string> = { uso_espacio: "el" };

const NOMBRES_NEC: Record<string, string> = {
  descanso: "dormir bien", seguridad: "sentirme a salvo", social: "ver a gente",
  movilidad: "moverme sin obstáculos", entorno: "vivir en un barrio cuidado", pertenencia: "sentirme parte del barrio",
};

function peorNecesidad(estado: Estado, id: string): string {
  const n = estado.vecinos[id].necesidades;
  return Object.entries(n).sort((a, b) => a[1] - b[1])[0][0];
}


/** Cierres de los pensamientos (sobre la necesidad más baja): variados para que no suenen a plantilla. */
const CIERRES_NECESIDAD = [
  (x: string) => `Lo que más echo en falta es ${x}.`,
  (x: string) => `Necesito ${x}.`,
  (x: string) => `Me gustaría ${x}, nada más.`,
  (x: string) => `Ojalá pudiera ${x}.`,
  (x: string) => `Solo pido ${x}.`,
  (x: string) => `Lo que de verdad me falta es ${x}.`,
];

/**
 * Reparte frases de una lista entre varios vecinos sin repetir ninguna hasta agotarla: así dos vecinos de la
 * misma tanda nunca dicen lo mismo. El punto de partida cambia cada semana.
 */
function repartidor<T>(salto: number) {
  const usadas = new Map<readonly T[], number>();
  return (lista: readonly T[]): T => {
    const n = usadas.get(lista) ?? 0;
    usadas.set(lista, n + 1);
    return lista[(salto + n) % lista.length];
  };
}

export function pensamientosOffline(estado: Estado, ids: string[]): Pensamientos {
  if (estado.modo === "infantil") return pensamientosInfantiles(estado, ids);
  const tomar = repartidor<string>(estado.turno);
  const tomarCierre = repartidor<(x: string) => string>(estado.turno * 2);
  return {
    pensamientos: ids.map((id) => {
      const ve = estado.vecinos[id];
      const peor = NOMBRES_NEC[peorNecesidad(estado, id)];
      const tendencia = tomar(ve.ultimoCambio > 2 ? TENDENCIA.mejor : ve.ultimoCambio < -2 ? TENDENCIA.peor : TENDENCIA.igual);
      return { id, pensamiento: `${tendencia} ${tomarCierre(CIERRES_NECESIDAD)(peor)}` };
    }),
  };
}

const TENDENCIA = {
  mejor: ["Esta semana algo ha mejorado.", "Hoy se respira mejor por aquí.", "Parece que las cosas van a mejor.", "Por fin una semana tranquila.", "Algo ha cambiado, y para bien."],
  peor: ["Esta semana ha ido a peor.", "Cada día cuesta un poco más.", "No sé cuánto más voy a aguantar así.", "Vaya semana llevo.", "Esto no mejora, la verdad."],
  igual: ["Todo sigue igual.", "Otra semana más, sin grandes cambios.", "Ni mejor ni peor, la verdad.", "Nada nuevo por aquí.", "La rutina de siempre."],
} as const;

const FRASES = {
  "a favor": [
    "Por fin alguien piensa en gente como yo.",
    "Esto sí se nota en el día a día.",
    "Mira, no me lo esperaba, pero bien hecho.",
    "Ya era hora. Ojalá dure.",
    "Así da gusto bajar a la calle.",
    "Hacía falta, y mucha.",
    "Bien pensado. Se nota que alguien ha escuchado.",
    "No lo arregla todo, pero ayuda.",
  ],
  "en contra": [
    "Otra vez decidiendo sin contar con nosotros.",
    "Y a mí, ¿quién me pregunta?",
    "Esto lo pagaremos los de siempre.",
    "No sé quién lo ha pensado, pero no vive aquí.",
    "Pues nada, a aguantarse toca.",
    "Siempre nos toca ceder a los mismos.",
    "Así no se arreglan las cosas.",
    "Me siento fuera de esta decisión.",
  ],
  dividida: [
    "Ya veremos. Hay cosas buenas y cosas que no me convencen.",
    "Ni fu ni fa. Habrá que ver cómo acaba.",
    "Entiendo la idea, pero tengo mis dudas.",
    "Puede salir bien o mal; depende de cómo se haga.",
    "A mí ni me va ni me viene, pero ya veremos.",
  ],
} as const;


export function reaccionesOffline(estado: Estado, ids: string[], cambios: Record<string, number>): Reacciones {
  if (estado.modo === "infantil") return reaccionesInfantiles(estado, ids, cambios);
  const tomar = repartidor<string>(estado.turno);
  return {
    reacciones: ids.map((id) => {
      const d = cambios[id] ?? 0;
      const postura = d > 1 ? "a favor" : d < -1 ? "en contra" : "dividida";
      const v = DATOS.vecinos.find((x) => x.id === id);
      let frase: string = tomar(FRASES[postura]);
      if (postura === "en contra" && v) frase += ` Con lo que me preocupa ${v.preocupacion.charAt(0).toLowerCase()}${v.preocupacion.slice(1).replace(/\.$/, "")}…`;
      return { id, frase, postura };
    }),
  };
}

export function cronicaOffline(estado: Estado): Cronica {
  if (estado.modo === "infantil") return cronicaInfantil(estado);
  const g = indicadoresGlobales(estado);
  const peor = Object.entries(g).filter(([k]) => k !== "ruido").sort((a, b) => a[1] - b[1])[0];
  return {
    titular: `Semana ${estado.turno + 1}: preocupa ${ARTICULO_INDICADOR[peor[0]] ?? "la"} ${(NOMBRE_INDICADOR[peor[0]] ?? peor[0]).toLowerCase()}`,
    entradilla: estado.registro.slice(0, 3).join(". ") || "Una semana tranquila en Lleida.",
    voces: [],
    pista: `La convivencia está en ${g.convivencia} y la confianza en ${g.confianza}.`,
  };
}

export function informeOffline(estado: Estado): Informe {
  if (estado.modo === "infantil") return informeInfantil(estado);
  const sat = Object.entries(satisfaccionPerfiles(estado, DATOS)).sort((a, b) => b[1] - a[1]);
  const nombre = (id: string) => DATOS.perfiles.find((p) => p.id === id)?.nombre ?? id;
  return {
    titulo: TITULO_FINAL[estado.finales[0] ?? ""] ?? "Un año en Lleida",
    retrato: `Después de ${estado.turno} ${estado.turno === 1 ? "semana" : "semanas"}, la convivencia media está en ${indicadoresGlobales(estado).convivencia}.`,
    ganadores: sat.slice(0, 3).map(([p, v]) => ({ perfil: nombre(p), por_que: `Ánimo medio de ${v}.` })),
    perdedores: sat.slice(-3).map(([p, v]) => ({ perfil: nombre(p), por_que: `Ánimo medio de ${v}.` })),
    desplazados: "Las flechas rojas del mapa marcan los problemas que se han movido de un consell a otro.",
    pregunta_final: "¿A quién dejarías de lado la próxima vez, y por qué?",
  };
}

export function respuestaOffline(estado: Estado, id: string): Respuesta {
  const ve = estado.vecinos[id];
  if (estado.modo === "infantil") {
    return {
      respuesta: `${animoInfantil(ve.animo)} Lo que más me gustaría es ${NOMBRES_NEC_INFANTIL[peorNecesidad(estado, id)]}.`,
      animo_percibido: "igual",
    };
  }
  return {
    respuesta: `Ahora mismo estoy ${etiquetaAnimo(ve.animo)}. Lo que más me preocupa es ${NOMBRES_NEC[peorNecesidad(estado, id)]}.`,
    animo_percibido: "igual",
  };
}

// ---------- Modo infantil ----------
// Frases neutras en género (las etiquetas de etiquetaAnimo son adjetivos en femenino).

const NOMBRES_NEC_INFANTIL: Record<string, string> = {
  descanso: "dormir bien",
  seguridad: "sentir calma en la calle",
  social: "estar con otras personas",
  movilidad: "moverme sin obstáculos",
  entorno: "tener un barrio limpio y bonito",
  pertenencia: "formar parte del barrio",
};

const PENSAMIENTOS_INFANTILES = {
  mejor: [
    "¡Hoy he podido jugar en la plaza!",
    "¡Qué bien, la calle está más tranquila!",
    "Hoy el barrio se siente más alegre.",
  ],
  peor: [
    "Echo de menos jugar fuera.",
    "Hoy el barrio no se siente tan bien.",
    "Ojalá todo vuelva a estar como antes.",
  ],
  igual: [
    "Hoy todo está como siempre.",
    "Un día más, sin cambios grandes.",
    "Ni mejor ni peor, la verdad.",
  ],
} as const;

const FRASES_INFANTILES = {
  "a favor": [
    "¡Qué bien! Esto sí me gusta.",
    "¡Genial, por fin algo bueno en el barrio!",
    "¡Qué alegría! Así da gusto salir a la calle.",
    "¡Gracias! Espero que dure mucho.",
  ],
  "en contra": [
    "Uy, esto no me gusta nada.",
    "Hmm, yo no lo habría elegido.",
    "Esto me pone un poco triste.",
    "¿Y a mí quién me pregunta?",
  ],
  dividida: [
    "Hmm, hay cosas buenas y otras no tanto.",
    "Ya veremos cómo sale.",
    "Me gusta una parte, pero la otra no tanto.",
  ],
} as const;

const NOMBRE_INDICADOR_INFANTIL: Record<string, string> = {
  convivencia: "cómo nos llevamos",
  satisfaccion: "lo contentos que estamos",
  seguridad_dia: "la calma de día",
  seguridad_noche: "la calma de noche",
  inclusion: "la participación de todos",
  actividad: "la vida en la calle",
  ruido: "el ruido",
  limpieza: "la limpieza",
  coste: "el dinero",
  uso_espacio: "el reparto de espacios",
  confianza: "la confianza entre vecinos",
};

const animoInfantil = (animo: number) =>
  animo < 20 ? "Hoy todo me cuesta mucho." :
  animo < 40 ? "Hoy no es un buen día." :
  animo < 60 ? "Hoy es un día normal." :
  animo < 80 ? "Hoy me siento bastante bien." :
  "¡Hoy es un día genial!";

/** Opción elegida en la última decisión del historial (con sus reacciones por perfil, si las tiene). */
function ultimaOpcion(estado: Estado): Opcion | undefined {
  for (let i = estado.historial.length - 1; i >= 0; i--) {
    const e = estado.historial[i];
    if (e.clase === "situacion" && e.opcion) {
      return buscarSituacion(DATOS, e.id)?.opciones.find((o) => o.id === e.opcion);
    }
  }
  return undefined;
}

function pensamientosInfantiles(estado: Estado, ids: string[]): Pensamientos {
  const tomar = repartidor<string>(estado.turno);
  return {
    pensamientos: ids.map((id) => {
      const ve = estado.vecinos[id];
      const falta = NOMBRES_NEC_INFANTIL[peorNecesidad(estado, id)];
      const grupo = ve.ultimoCambio > 2 ? "mejor" : ve.ultimoCambio < -2 ? "peor" : "igual";
      const frase = tomar(PENSAMIENTOS_INFANTILES[grupo]);
      return { id, pensamiento: `${frase} Me gustaría ${falta}.` };
    }),
  };
}

function reaccionesInfantiles(estado: Estado, ids: string[], cambios: Record<string, number>): Reacciones {
  const opcion = ultimaOpcion(estado);
  const tomar = repartidor<string>(estado.turno);
  return {
    reacciones: ids.map((id) => {
      const d = cambios[id] ?? 0;
      const postura = d > 1 ? "a favor" : d < -1 ? "en contra" : "dividida";
      const perfil = DATOS.vecinos.find((x) => x.id === id)?.perfil;
      const propia = perfil ? opcion?.reacciones?.[perfil] : undefined;
      return { id, frase: propia ?? tomar(FRASES_INFANTILES[postura]), postura };
    }),
  };
}

function cronicaInfantil(estado: Estado): Cronica {
  const g = indicadoresGlobales(estado);
  const peor = Object.entries(g).filter(([k]) => k !== "ruido").sort((a, b) => a[1] - b[1])[0];
  return {
    titular: `Semana ${estado.turno + 1}: el barrio se fija en ${NOMBRE_INDICADOR_INFANTIL[peor[0]] ?? peor[0]}`,
    entradilla: estado.registro.slice(0, 3).join(". ") || "Esta semana el barrio ha estado tranquilo.",
    voces: [],
    pista: `La convivencia está en ${g.convivencia} y la confianza en ${g.confianza}.`,
  };
}

function informeInfantil(estado: Estado): Informe {
  const g = indicadoresGlobales(estado);
  const sat = Object.entries(satisfaccionPerfiles(estado, DATOS)).sort((a, b) => b[1] - a[1]);
  const nombre = (id: string) => DATOS.perfiles.find((p) => p.id === id)?.nombre ?? id;
  return {
    titulo: "Lo que ha pasado en tu barrio",
    retrato: `Después de ${estado.turno} ${estado.turno === 1 ? "semana" : "semanas"}, el barrio se ha quedado así. La convivencia está en ${g.convivencia} y la confianza en ${g.confianza}.`,
    ganadores: sat.slice(0, 3).map(([p]) => ({ perfil: nombre(p), por_que: "Su ánimo ha sido de los más altos." })),
    perdedores: sat.slice(-3).map(([p]) => ({ perfil: nombre(p), por_que: "Su ánimo ha sido de los más bajos." })),
    desplazados: "Las flechas rojas del mapa enseñan qué problemas se han ido a otro barrio en vez de arreglarse.",
    pregunta_final: "Para pensar en clase: ¿qué te gustaría cambiar en tu barrio y a quién le preguntarías primero?",
  };
}
