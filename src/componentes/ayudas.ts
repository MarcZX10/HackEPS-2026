// Funciones puras de la interfaz (sin React): formato de tokens, totales de trazas, medias del
// historial, choques del barrio y la exportación de la partida. Se prueban en ayudas.test.ts.

import { conflictos, type Datos, type EntradaHistorial, type Estado } from "@/motor";
import type { Conflicto } from "@/motor/vecinos";
import type { Traza } from "@/ia/cliente";
import type { Instantanea } from "@/estado/partida";

export const NOMBRE_FRANJA: Record<string, string> = {
  manana: "Mañana",
  tarde: "Tarde",
  noche: "Noche",
  madrugada: "Madrugada",
};

/** Número compacto en castellano: 812, 1,2 k, 34,5 k. */
export function formatoTokens(n: number): string {
  const redondo = Math.round(n || 0);
  if (redondo < 1000) return String(redondo);
  return `${(Math.round(redondo / 100) / 10).toString().replace(".", ",")} k`;
}

export interface TotalesTrazas {
  llamadas: number;
  entrada: number;
  salida: number;
  cache: number;
}

/** Suma de las llamadas que se ven. Las trazas sin conexión no traen tokens y cuentan como 0. */
export function totalesTrazas(trazas: Traza[]): TotalesTrazas {
  const t: TotalesTrazas = { llamadas: trazas.length, entrada: 0, salida: 0, cache: 0 };
  for (const x of trazas) {
    t.entrada += x.tokens_entrada ?? 0;
    t.salida += x.tokens_salida ?? 0;
    t.cache += x.cache_leida ?? 0;
  }
  return t;
}

/** La traza más reciente de una tarea (el store las guarda de la más nueva a la más antigua). */
export function ultimaTraza(trazas: Traza[], tarea: string): Traza | undefined {
  return trazas.find((t) => t.tarea === tarea);
}

/** Ánimo medio de los protagonistas en cada entrada del historial. */
export function animoMedioPorSemana(historia: Pick<Instantanea, "animo">[]): number[] {
  return historia.map((h) => {
    const valores = Object.values(h.animo);
    return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0;
  });
}

/** Choques de la selección (un consell o toda Lleida), los de más gente primero. */
export function choquesDe(estado: Estado, datos: Datos, zona: string | null): Conflicto[] {
  const tamano = (c: Conflicto) => c.quiere_vida.length + c.quiere_calma.length;
  return conflictos(estado, datos)
    .filter((c) => !zona || c.zona === zona)
    .sort((a, b) => tamano(b) - tamano(a));
}

/** Nombres en una frase: «A, B, C y 4 más». */
export function listaNombres(nombres: string[], maximo = 3): string {
  if (nombres.length <= maximo) return nombres.join(", ");
  return `${nombres.slice(0, maximo).join(", ")} y ${nombres.length - maximo} más`;
}

export interface ExportacionPartida {
  formato: "lleida-viva/partida";
  version: 1;
  fecha: string;
  modo: Estado["modo"];
  estado: Estado;
  historia: Instantanea[];
  decisiones: EntradaHistorial[];
}

/** Lo que se descarga: el estado completo, la historia de la partida y las decisiones (situaciones y políticas). */
export function exportacionPartida(estado: Estado, historia: Instantanea[], fecha: string): ExportacionPartida {
  return {
    formato: "lleida-viva/partida",
    version: 1,
    fecha,
    modo: estado.modo,
    estado,
    historia,
    decisiones: estado.historial.filter((h) => h.clase === "situacion" || h.clase === "accion"),
  };
}
