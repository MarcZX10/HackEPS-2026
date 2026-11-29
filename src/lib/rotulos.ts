// Rótulos del mapa: qué nombres de calle y de plaza caben en pantalla, sin pisarse y por orden de importancia.
// Funciones puras (sin canvas) para poder probarlas. MapaVivo.tsx las usa en pintarRotulos, en la capa de
// rótulos que se cachea: no se llaman en cada fotograma.

/** Separación mínima entre dos rótulos, en píxeles de pantalla. Estimación de diseño, no medida. */
export const SEPARACION_ROTULO = { x: 180, y: 28 };

/** Zoom (k) a partir del cual se rotulan las plazas y las calles, y las calles peatonales. Estimaciones de diseño. */
export const ZOOM_ROTULO_PLAZA = 4.5;
export const ZOOM_ROTULO_CALLE = 6;
export const ZOOM_ROTULO_PEATONAL = 9;

/** Prioridad de cada tipo de calle al rotularla (menor = antes). Los demás tipos no llevan nombre en el mapa. */
const PRIORIDAD_TIPO = new Map<string, number>([["trunk", 0], ["primary", 1], ["secondary", 2], ["pedestrian", 3]]);

/** ¿Puede llevar nombre una calle de este tipo con este zoom? Las vías importantes siempre; las peatonales solo de cerca. */
export function puedeRotularCalle(tipo: string, zoom: number): boolean {
  if (!PRIORIDAD_TIPO.has(tipo)) return false;
  return tipo !== "pedestrian" || zoom >= ZOOM_ROTULO_PEATONAL;
}

/**
 * Orden de rotulado: primero el tipo más importante (trunk, primary, secondary y, al final, pedestrian) y,
 * dentro de cada tipo, la calle más larga. Quita las calles que nunca llevan nombre.
 */
export function ordenarRotulosCalle<T extends { tipo: string; largo: number }>(calles: T[]): T[] {
  return calles
    .filter((c) => PRIORIDAD_TIPO.has(c.tipo))
    .sort((a, b) => (PRIORIDAD_TIPO.get(a.tipo)! - PRIORIDAD_TIPO.get(b.tipo)!) || b.largo - a.largo);
}

export interface PuntoRotulo {
  x: number;
  y: number;
  /** Lo que se repite: un nombre no se escribe dos veces. */
  clave: string;
}

/**
 * Elige, en el orden dado, los rótulos que caben: sin repetir clave, sin pisarse con los ya ocupados
 * (dentro de `sep`) y como mucho `max`. `ocupados` se amplía con los elegidos, así que dos grupos de rótulos
 * (plazas y calles) se pasan la misma lista y no se pisan entre sí.
 */
export function elegirRotulos<T extends PuntoRotulo>(
  candidatos: readonly T[],
  max: number,
  ocupados: { x: number; y: number }[] = [],
  sep = SEPARACION_ROTULO,
): T[] {
  const elegidos: T[] = [];
  const claves = new Set<string>();
  for (const c of candidatos) {
    if (elegidos.length >= max) break;
    if (claves.has(c.clave)) continue;
    if (ocupados.some((o) => Math.abs(o.x - c.x) < sep.x && Math.abs(o.y - c.y) < sep.y)) continue;
    claves.add(c.clave);
    elegidos.push(c);
    ocupados.push({ x: c.x, y: c.y });
  }
  return elegidos;
}
