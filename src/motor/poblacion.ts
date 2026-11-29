// Población del juego: además de los 40 vecinos protagonistas, 1.200 residentes con ficha propia
// (habitantes.ts). Siempre la misma (semilla fija): es la gente que vive en Lleida en esta partida.
// La gente que camina por el mapa en cada franja es una parte de ella (src/componentes/MapaVivo.tsx).
//
// Reparto por consell: docs/datos/mapa/poblacion.json (metros de calle de vivienda en OpenStreetMap; no hay
// cifras públicas de población por consell). L'Horta (Z13) no tiene calles en los datos: su peso (4 %) es una
// estimación de diseño, y su gente no camina por el mapa. Mezcla de perfiles: MEZCLA_RESIDENTES, estimación de
// diseño (sin visitantes, que no viven aquí).

import type { Datos, Vecino } from "./tipos";
import { generarHabitante } from "./habitantes";
import { idiomaActual, type Idioma } from "@/i18n/idioma";
import { datosEn } from "@/i18n/datos";
import poblacionJson from "../../docs/datos/mapa/poblacion.json";
import vecindadJson from "../../docs/datos/mapa/vecindad.json";

export const RESIDENTES = 1200;
const SEMILLA = 2026;

/** Qué perfiles tiene la población residente (estimación de diseño, no un dato medido). */
export const MEZCLA_RESIDENTES: Record<string, number> = {
  P1: 30, P5: 15, P6: 13, P10: 9, P2: 8, P13: 6, P11: 6, P3: 4, P9: 3, P4: 2, P12: 2, P7: 1.5, P17: 1.5, P15: 0.5, P8: 0.5,
};

const PESOS = (poblacionJson as { pesos: Record<string, number> }).pesos;
const VECINDAD = (vecindadJson as { vecindad: Record<string, string[]> }).vecindad;

function generador(semilla: number) {
  let s = semilla | 0;
  return () => {
    let t = (s = (s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sortear(azar: () => number, pesos: Record<string, number>): string {
  const lista = Object.entries(pesos);
  let x = azar() * lista.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of lista) if ((x -= w) <= 0) return k;
  return lista[0][0];
}

const porDatos = new WeakMap<Datos, Map<Idioma, Vecino[]>>();
/**
 * Los residentes (se generan una vez por Datos e idioma; unos 20 ms). Los textos (historia, preocupación,
 * actividad) salen en `idioma`, desde datosEn(idioma). Los números, la edad, el barrio y los rasgos vienen de la
 * misma semilla: son iguales en todos los idiomas, así que el índice de un residente vale en cualquiera.
 */
export function poblacion(datos: Datos, idioma: Idioma = idiomaActual()): Vecino[] {
  let porIdioma = porDatos.get(datos);
  if (!porIdioma) porDatos.set(datos, (porIdioma = new Map()));
  const previa = porIdioma.get(idioma);
  if (previa) return previa;
  const datosIdioma = datosEn(idioma);
  const azar = generador(SEMILLA);
  const lista: Vecino[] = [];
  for (let i = 0; i < RESIDENTES; i++) {
    const zona = sortear(azar, PESOS);
    const perfil = sortear(azar, MEZCLA_RESIDENTES);
    lista.push(generarHabitante(datosIdioma, `R${String(i + 1).padStart(4, "0")}`, Math.floor(azar() * 2 ** 31), perfil, zona, VECINDAD[zona] ?? [], idioma));
  }
  porIdioma.set(idioma, lista);
  return lista;
}
