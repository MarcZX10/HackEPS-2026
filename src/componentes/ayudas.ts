// Funciones puras de la interfaz (sin React): formato de tokens, totales de trazas, medias del
// historial, choques del barrio y la exportación de la partida. Se prueban en ayudas.test.ts.
// Los textos que arman (tokens, listas de nombres, franjas) salen en el idioma pedido; por defecto, el idioma actual.

import { conflictos, type Datos, type EntradaHistorial, type Estado } from "@/motor";
import type { Conflicto } from "@/motor/vecinos";
import type { Traza } from "@/ia/cliente";
import type { Instantanea } from "@/estado/partida";
import { bcp47, idiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { comun } from "@/i18n/textos/comun";
import { ui } from "@/i18n/textos/ui";

/** Franja del día (mañana, tarde, noche, madrugada) en el idioma pedido. Para mostrar, usa esta función. */
export function nombreFranja(franja: string, idioma: Idioma = idiomaActual()): string {
  return (tx(comun, idioma).franjas as Record<string, string>)[franja] ?? franja;
}

/** Solo castellano, para el código que todavía no pasa por nombreFranja(). */
export const NOMBRE_FRANJA: Record<string, string> = tx(comun, "es").franjas;

const formateadores = new Map<Idioma, Intl.NumberFormat>();

/** Número compacto: 812, 1,2 k (ca, es) o 1.2k (en). */
export function formatoTokens(n: number, idioma: Idioma = idiomaActual()): string {
  const redondo = Math.round(n || 0);
  if (redondo < 1000) return String(redondo);
  let f = formateadores.get(idioma);
  if (!f) {
    f = new Intl.NumberFormat(bcp47(idioma), { maximumFractionDigits: 1, useGrouping: false });
    formateadores.set(idioma, f);
  }
  return `${f.format(Math.round(redondo / 100) / 10)}${tx(ui, idioma).unidadMil}`;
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

/** Nombres en una frase: «A, B, C y 4 más» (ca: «A, B, C i 4 més»; en: «A, B, C and 4 more»). */
export function listaNombres(nombres: string[], maximo = 3, idioma: Idioma = idiomaActual()): string {
  if (nombres.length <= maximo) return nombres.join(", ");
  const l = tx(ui, idioma).listas;
  return `${nombres.slice(0, maximo).join(", ")} ${l.y} ${l.mas(nombres.length - maximo)}`;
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
