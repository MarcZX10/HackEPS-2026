// Identidad visual de cada consell de barri: color propio y nombre corto.
// El color puro de algunos consells no llega a 4,5:1 ni con blanco ni con tinta: el texto sobre ellos va
// sobre un fondo oscurecido (`.fondo-consell`) y el texto en su color se oscurece (claro) o aclara (oscuro)
// (`.texto-consell`). Ver `oscurecer`, `aclarar` y `textoSobre`.

import type { CSSProperties } from "react";
import { DATOS } from "@/motor";
import { datosEn } from "@/i18n/datos";
import { idiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { mapa } from "@/i18n/textos/mapa";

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

/** Variable CSS `--consell` con el color de la zona: úsala con `.texto-consell` o `.fondo-consell`. */
export function estiloConsell(zona: string | null): CSSProperties {
  return { "--consell": colorConsell(zona) } as CSSProperties;
}

/** Nombre corto para pestañas: primer tramo antes de la coma, sin "i entorns". */
export function nombreCorto(zona: string, idioma: Idioma = idiomaActual()): string {
  const z = datosEn(idioma).zonas.find((x) => x.id === zona);
  if (!z) return zona;
  return z.nombre.split(",")[0].replace(/-.*$/, "").trim();
}

/** Nombre de un consell en el idioma pedido (por defecto, el actual). Sin consell, «Lleida (media)». */
export function nombreZona(zona: string | null, idioma: Idioma = idiomaActual()): string {
  if (!zona) return tx(mapa, idioma).lleidaMedia;
  return datosEn(idioma).zonas.find((x) => x.id === zona)?.nombre ?? zona;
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

/** Nombre de un indicador en el idioma pedido. NOMBRE_INDICADOR es el castellano de siempre. */
export function nombreIndicador(ind: string, idioma: Idioma = idiomaActual()): string {
  return (tx(mapa, idioma).capas as Record<string, string>)[ind] ?? NOMBRE_INDICADOR[ind] ?? ind;
}

/** Indicadores que el mapa puede pintar, en el orden del desplegable. Los usan MapaVivo e Indicadores. */
export const CAPAS = [
  "convivencia",
  "ruido",
  "seguridad_noche",
  "seguridad_dia",
  "inclusion",
  "limpieza",
  "confianza",
  "actividad",
  "uso_espacio",
] as const;
export type Capa = (typeof CAPAS)[number];

/** Escala de coste de una acción, en euros. */
export const COSTE: Record<string, string> = {
  cero: "Gratis",
  bajo: "€",
  medio: "€€",
  "medio-alto": "€€€",
  alto: "€€€€",
  ahorro: "Ahorra",
};

/** Texto de un coste en el idioma pedido. COSTE es el castellano de siempre. */
export function costeTexto(coste: string, idioma: Idioma = idiomaActual()): string {
  return (tx(mapa, idioma).costes as Record<string, string>)[coste] ?? COSTE[coste] ?? coste;
}

/** ¿Subir este indicador es bueno? (el ruido, al revés). */
export const subirEsBueno = (ind: string) => ind !== "ruido";

/** Valor "bueno" de 0 a 100 (invierte el ruido) para colorear. */
export const calidad = (ind: string, v: number) => (subirEsBueno(ind) ? v : 100 - v);

/** Nivel de calidad: mal (< 35), regular (< 55) o bien. */
export type NivelCalidad = "mal" | "regular" | "bien";
export function nivelCalidad(q: number): NivelCalidad {
  return q < 35 ? "mal" : q < 55 ? "regular" : "bien";
}

const TOKEN_NIVEL: Record<NivelCalidad, string> = { mal: "mal", regular: "regular", bien: "bien" };

/** Color para barras y puntos (no para texto: ver `colorCalidadTexto`). */
export function colorCalidad(q: number): string {
  return `var(--${TOKEN_NIVEL[nivelCalidad(q)]})`;
}

/** Color para texto sobre papel: tokens con contraste AA en claro y oscuro. */
export function colorCalidadTexto(q: number): string {
  return `var(--${TOKEN_NIVEL[nivelCalidad(q)]}-texto)`;
}

/** Indicador en estado crítico: la calidad (ver `calidad`) está por debajo de 35. Lleva rayado en el mapa. */
export const CALIDAD_CRITICA = 35;

/** Tinta de la aplicación en claro: el texto sobre fondos claros. */
export const TINTA_HEX = "#26211d";

/** Luminancia relativa WCAG de un color #rrggbb. */
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste WCAG entre dos colores #rrggbb (de 1 a 21). */
export function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

/** Mezcla `hex` (con peso `peso`) con `hacia` (#rrggbb): igual que color-mix(in srgb, hex p%, hacia). */
function mezclar(hex: string, peso: number, hacia: number): string {
  const canales = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(c * peso + hacia * (1 - peso));
  });
  return "#" + canales.map((c) => c.toString(16).padStart(2, "0")).join("");
}

/** Oscurece un color (60 % por defecto): color-mix(in srgb, C 60%, black). */
export function oscurecer(hex: string, peso = 0.6): string {
  return mezclar(hex, peso, 0);
}

/** Aclara un color (70 % por defecto): color-mix(in srgb, C 70%, white). */
export function aclarar(hex: string, peso = 0.7): string {
  return mezclar(hex, peso, 255);
}

/** Tinta o blanco, el que dé más contraste sobre `fondo`. */
export function textoSobre(fondo: string): string {
  return contraste(fondo, "#ffffff") >= contraste(fondo, TINTA_HEX) ? "#ffffff" : TINTA_HEX;
}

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
export function nombresZonas(idioma: Idioma = idiomaActual()): Record<string, string> {
  return Object.fromEntries(DATOS.zonas.map((z) => [z.id, nombreZona(z.id, idioma)]));
}
