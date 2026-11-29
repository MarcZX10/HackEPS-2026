// Textos sin conexión: se generan a partir del estado del motor, sin IA.
// Sirven para el plan B de la demo, para desarrollar sin clave y para la versión estática (src/ia/local.ts).
// Las frases están en src/i18n/textos/ia.ts (ca, es y en). Cada función recibe el idioma de la petición y nunca
// usa el idioma global: en el servidor varias peticiones pueden ir a la vez.
// Con estado.modo === "infantil" usan lenguaje sencillo para niñas y niños de 8 a 12 años.

import { DATOS, buscarSituacion, indicadoresGlobales, satisfaccionPerfiles, type Datos, type Estado, type Opcion } from "@/motor";
import { datosEn } from "@/i18n/datos";
import type { Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { ia } from "@/i18n/textos/ia";
import { estadoDeAnimo, resumenSemana } from "./contexto";
import type { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "./esquemas";

type Textos = typeof ia.es;
type Postura = "a favor" | "en contra" | "dividida";
type Frases = { aFavor: readonly string[]; enContra: readonly string[]; dividida: readonly string[] };

/** Clave de la frase de título para cada final del motor (`FIN_*`, reglas R008 a R011). */
const CLAVE_FINAL: Record<string, keyof Textos["titulosFinal"]> = {
  FIN_CONVIVIAL: "convivial", FIN_FRACTURA: "fracturada", FIN_EQUILIBRIO: "equilibrio", FIN_VIGILADA: "vigilada",
};

function peorNecesidad(estado: Estado, id: string): string {
  const n = estado.vecinos[id].necesidades;
  return Object.entries(n).sort((a, b) => a[1] - b[1])[0][0];
}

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

const postura = (delta: number): Postura => (delta > 1 ? "a favor" : delta < -1 ? "en contra" : "dividida");
const frasesDe = (f: Frases, p: Postura) => (p === "a favor" ? f.aFavor : p === "en contra" ? f.enContra : f.dividida);
/** Indicador más bajo (el ruido no cuenta: es el único que mejora cuanto menos hay). */
const indicadorPeor = (g: Record<string, number>) => Object.entries(g).filter(([k]) => k !== "ruido").sort((a, b) => a[1] - b[1])[0][0];
/** Primera letra en minúscula y sin el punto final: para meter una frase de los datos dentro de otra. */
const minusculas = (s: string) => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, "");

export function pensamientosOffline(estado: Estado, ids: string[], idioma: Idioma): Pensamientos {
  const t = tx(ia, idioma);
  if (estado.modo === "infantil") return pensamientosInfantiles(estado, ids, t);
  const necesidades: Record<string, string> = t.necesidades;
  const tomar = repartidor<string>(estado.turno);
  const tomarCierre = repartidor<string>(estado.turno * 2);
  return {
    pensamientos: ids.map((id) => {
      const ve = estado.vecinos[id];
      const peor = necesidades[peorNecesidad(estado, id)];
      const tendencia = tomar(ve.ultimoCambio > 2 ? t.tendencia.mejor : ve.ultimoCambio < -2 ? t.tendencia.peor : t.tendencia.igual);
      const cierre = tomarCierre(t.cierres).replace("{x}", () => peor);
      return { id, pensamiento: `${tendencia} ${cierre}` };
    }),
  };
}

export function reaccionesOffline(estado: Estado, ids: string[], cambios: Record<string, number>, idioma: Idioma): Reacciones {
  const t = tx(ia, idioma);
  const d = datosEn(idioma);
  if (estado.modo === "infantil") return reaccionesInfantiles(estado, ids, cambios, t, d);
  const tomar = repartidor<string>(estado.turno);
  return {
    reacciones: ids.map((id) => {
      const p = postura(cambios[id] ?? 0);
      const v = d.vecinos.find((x) => x.id === id);
      let frase: string = tomar(frasesDe(t.frases, p));
      if (p === "en contra" && v) frase += ` ${t.preocupacion(minusculas(v.preocupacion))}`;
      return { id, frase, postura: p };
    }),
  };
}

export function cronicaOffline(estado: Estado, idioma: Idioma): Cronica {
  const t = tx(ia, idioma);
  if (estado.modo === "infantil") return cronicaInfantil(estado, idioma, t);
  const g = indicadoresGlobales(estado);
  const indicadores: Record<string, string> = t.indicadores;
  const peor = indicadorPeor(g);
  return {
    titular: t.titular(estado.turno + 1, indicadores[peor] ?? peor),
    entradilla: resumenSemana(estado, idioma).slice(0, 3).join(". ") || t.entradillaVacia,
    voces: [],
    pista: t.pista(g.convivencia, g.confianza),
  };
}

export function informeOffline(estado: Estado, idioma: Idioma): Informe {
  const t = tx(ia, idioma);
  if (estado.modo === "infantil") return informeInfantil(estado, idioma, t);
  const d = datosEn(idioma);
  const sat = Object.entries(satisfaccionPerfiles(estado, DATOS)).sort((a, b) => b[1] - a[1]);
  const nombre = (id: string) => d.perfiles.find((p) => p.id === id)?.nombre ?? id;
  const clave = CLAVE_FINAL[estado.finales[0] ?? ""];
  return {
    titulo: clave ? t.titulosFinal[clave] : t.titulosFinal.sinFinal,
    retrato: t.retrato(estado.turno, indicadoresGlobales(estado).convivencia),
    ganadores: sat.slice(0, 3).map(([p, v]) => ({ perfil: nombre(p), por_que: t.porQue(v) })),
    perdedores: sat.slice(-3).map(([p, v]) => ({ perfil: nombre(p), por_que: t.porQue(v) })),
    desplazados: t.desplazados,
    pregunta_final: t.preguntaFinal,
  };
}

export function respuestaOffline(estado: Estado, id: string, idioma: Idioma): Respuesta {
  const t = tx(ia, idioma);
  const ve = estado.vecinos[id];
  if (estado.modo === "infantil") {
    const necesidades: Record<string, string> = t.necesidadesInfantiles;
    return { respuesta: t.respuestaInfantil(animoInfantil(t, ve.animo), necesidades[peorNecesidad(estado, id)]), animo_percibido: "igual" };
  }
  const necesidades: Record<string, string> = t.necesidades;
  return {
    respuesta: t.respuestaAdulto(estadoDeAnimo(ve.animo, idioma), necesidades[peorNecesidad(estado, id)]),
    animo_percibido: "igual",
  };
}

// ---------- Modo infantil ----------
// Frases neutras en género: los estados de ánimo del modo adulto son adjetivos y aquí no se usan.

const animoInfantil = (t: Textos, animo: number) =>
  animo < 20 ? t.animoInfantil.bajo :
  animo < 40 ? t.animoInfantil.medioBajo :
  animo < 60 ? t.animoInfantil.normal :
  animo < 80 ? t.animoInfantil.bien :
  t.animoInfantil.genial;

/** Opción elegida en la última decisión del historial (con sus reacciones por perfil, si las tiene). */
function ultimaOpcion(estado: Estado, d: Datos): Opcion | undefined {
  for (let i = estado.historial.length - 1; i >= 0; i--) {
    const e = estado.historial[i];
    if (e.clase === "situacion" && e.opcion) {
      return buscarSituacion(d, e.id)?.opciones.find((o) => o.id === e.opcion);
    }
  }
  return undefined;
}

function pensamientosInfantiles(estado: Estado, ids: string[], t: Textos): Pensamientos {
  const tomar = repartidor<string>(estado.turno);
  const falta: Record<string, string> = t.necesidadesInfantiles;
  return {
    pensamientos: ids.map((id) => {
      const ve = estado.vecinos[id];
      const grupo = ve.ultimoCambio > 2 ? t.pensamientosInfantiles.mejor : ve.ultimoCambio < -2 ? t.pensamientosInfantiles.peor : t.pensamientosInfantiles.igual;
      return { id, pensamiento: `${tomar(grupo)} ${t.meGustaria(falta[peorNecesidad(estado, id)])}` };
    }),
  };
}

function reaccionesInfantiles(estado: Estado, ids: string[], cambios: Record<string, number>, t: Textos, d: Datos): Reacciones {
  const opcion = ultimaOpcion(estado, d);
  const tomar = repartidor<string>(estado.turno);
  return {
    reacciones: ids.map((id) => {
      const p = postura(cambios[id] ?? 0);
      const perfil = d.vecinos.find((x) => x.id === id)?.perfil;
      const propia = perfil ? opcion?.reacciones?.[perfil] : undefined;
      return { id, frase: propia ?? tomar(frasesDe(t.frasesInfantiles, p)), postura: p };
    }),
  };
}

function cronicaInfantil(estado: Estado, idioma: Idioma, t: Textos): Cronica {
  const g = indicadoresGlobales(estado);
  const indicadores: Record<string, string> = t.indicadoresInfantiles;
  const peor = indicadorPeor(g);
  return {
    titular: t.titularInfantil(estado.turno + 1, indicadores[peor] ?? peor),
    entradilla: resumenSemana(estado, idioma).slice(0, 3).join(". ") || t.entradillaInfantil,
    voces: [],
    pista: t.pista(g.convivencia, g.confianza),
  };
}

function informeInfantil(estado: Estado, idioma: Idioma, t: Textos): Informe {
  const g = indicadoresGlobales(estado);
  const d = datosEn(idioma);
  const sat = Object.entries(satisfaccionPerfiles(estado, DATOS)).sort((a, b) => b[1] - a[1]);
  const nombre = (id: string) => d.perfiles.find((p) => p.id === id)?.nombre ?? id;
  return {
    titulo: t.tituloInfantil,
    retrato: t.retratoInfantil(estado.turno, g.convivencia, g.confianza),
    ganadores: sat.slice(0, 3).map(([p]) => ({ perfil: nombre(p), por_que: t.porQueAlto })),
    perdedores: sat.slice(-3).map(([p]) => ({ perfil: nombre(p), por_que: t.porQueBajo })),
    desplazados: t.desplazadosInfantil,
    pregunta_final: t.preguntaFinalInfantil,
  };
}
