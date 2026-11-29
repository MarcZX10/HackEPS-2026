// Identidad visual de cada consell de barri: color propio y nombre corto.
// Paleta cualitativa con tonos bien separados; el texto siempre va en color de tinta para el contraste.

import { DATOS } from "@/motor";

export const COLOR_CONSELL: Record<string, string> = {
  Z01: "#d64545", // Centre Històric
  Z02: "#f08a24",
  Z03: "#d9b310",
  Z04: "#5a9e4b",
  Z05: "#2f9e8f",
  Z06: "#3f78c4",
  Z07: "#8a5cc2",
  Z08: "#e0699a",
  Z09: "#8b6a4f",
  Z10: "#1f8fb8",
  Z11: "#7cb342",
  Z12: "#c2571a",
  Z13: "#4c8c3f",
  Z14: "#9c6fb0",
  Z15: "#6d7f8f",
};

export const COLOR_OVERVIEW = "#7a6a58"; // neutro visible en claro y oscuro

export function colorConsell(zona: string | null): string {
  return zona ? COLOR_CONSELL[zona] ?? COLOR_OVERVIEW : COLOR_OVERVIEW;
}

/** Nombre corto para pestañas: primer tramo antes de la coma, sin "i entorns". */
export function nombreCorto(zona: string): string {
  const z = DATOS.zonas.find((x) => x.id === zona);
  if (!z) return zona;
  return z.nombre.split(",")[0].replace(/-.*$/, "").trim();
}

export function nombreZona(zona: string | null): string {
  if (!zona) return "Lleida (media)";
  return DATOS.zonas.find((x) => x.id === zona)?.nombre ?? zona;
}

export const NOMBRE_INDICADOR: Record<string, string> = {
  convivencia: "Convivencia",
  seguridad_dia: "Seguridad de día",
  seguridad_noche: "Seguridad de noche",
  inclusion: "Inclusión",
  actividad: "Actividad",
  ruido: "Ruido",
  limpieza: "Limpieza",
  uso_espacio: "Uso del espacio",
  confianza: "Confianza",
};

/** ¿Subir este indicador es bueno? (el ruido, al revés). */
export const subirEsBueno = (ind: string) => ind !== "ruido";

/** Valor "bueno" de 0 a 100 (invierte el ruido) para colorear. */
export const calidad = (ind: string, v: number) => (subirEsBueno(ind) ? v : 100 - v);

export function colorCalidad(q: number): string {
  return q < 35 ? "var(--mal)" : q < 55 ? "var(--regular)" : "var(--bien)";
}

/** Indicador en estado crítico: la calidad (ver `calidad`) está por debajo de 35. Lleva rayado en el mapa. */
export const CALIDAD_CRITICA = 35;

/**
 * Consell al que se va el problema de una sanción en `zona`, en el turno `turno`: el que anotó el motor
 * (desplazamientos del estado, con motivo «Sanción: …»). Sin registro en ese turno, no hay destino: no se inventa.
 */
export function destinoSancion(
  desplazamientos: readonly { turno: number; desde: string; a: string; motivo: string }[],
  turno: number,
  zona: string,
): string | undefined {
  return desplazamientos.filter((d) => d.turno === turno && d.desde === zona && d.motivo.startsWith("Sanción")).at(-1)?.a;
}

/** Nombre de cada consell (id → nombre que se muestra), para las frases de la calle. */
export function nombresZonas(): Record<string, string> {
  return Object.fromEntries(DATOS.zonas.map((z) => [z.id, nombreZona(z.id)]));
}
