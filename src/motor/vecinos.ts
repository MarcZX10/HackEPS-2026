// Simulación de vecinos: necesidades, ánimo, memoria y contagio.
// Fórmulas documentadas en docs/juego/vecinos.md.

import type { Datos, Estado, Vecino, VecinoEstado } from "./tipos";
import { idiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { motor } from "@/i18n/textos/motor";

const limitar = (x: number) => Math.max(0, Math.min(100, x));

/**
 * Cómo cada rasgo desplaza una necesidad. Signo +: el rasgo alto hace que la necesidad
 * se sienta más cubierta; signo −: la hace más exigente. Factor por punto sobre 50.
 */
const MODULADORES: Record<string, number> = {
  tolerancia_ruido: +0.4, // descanso
  miedo_noche: -0.4, // seguridad
  sociabilidad: -0.25, // social: quien es muy sociable necesita más vida en la calle
  civismo: -0.25, // entorno: quien cuida lo común nota más la suciedad
  arraigo: +0.2, // pertenencia
};

const FRANJAS_NOCHE = ["noche", "madrugada"];
/** Lo que queda de la memoria de las decisiones cada semana (0,8: la mitad se olvida en unas 3 semanas). */
export const RETENCION_MEMORIA = 0.8;

/*
 * Efecto de los rasgos sobre la memoria y el contagio. Constantes de diseño: son estimaciones, no medidas.
 * Cada punto del rasgo por encima o por debajo de 50 cambia el efecto un 1 %.
 */
const RASGO_BASE = 50;
const SENSIBILIDAD_RASGO = 0.01;
const rasgo = (rasgos: Record<string, number>, id: string) => rasgos[id] ?? RASGO_BASE;

/** Paciencia: amplifica la memoria negativa. Paciencia 0 → ×1,5; 50 → ×1; 100 → ×0,5. */
export function factorMemoriaNegativa(rasgos: Record<string, number>): number {
  return 1 + (RASGO_BASE - rasgo(rasgos, "paciencia")) * SENSIBILIDAD_RASGO;
}

/** Confianza institucional: amplifica la memoria positiva, con la misma escala que la paciencia. */
export function factorMemoriaPositiva(rasgos: Record<string, number>): number {
  return 1 + (RASGO_BASE - rasgo(rasgos, "confianza_institucional")) * SENSIBILIDAD_RASGO;
}

/** Apertura: suaviza el tirón negativo de las relaciones de tensión, ×(1 − apertura/200). */
export function factorTension(rasgos: Record<string, number>): number {
  return 1 - rasgo(rasgos, "apertura") / 200;
}

/** Valor bruto (0-100) que una necesidad recibe de los indicadores de una zona. */
function valorDesdeZona(fuentes: Record<string, number>, zona: Record<string, number>): number {
  let suma = 0;
  let pesos = 0;
  for (const [ind, w] of Object.entries(fuentes)) {
    const v = zona[ind] ?? 50;
    suma += Math.abs(w) * (w < 0 ? 100 - v : v); // peso negativo = indicador invertido (ruido)
    pesos += Math.abs(w);
  }
  return pesos ? suma / pesos : 50;
}

/** Necesidades objetivo de un vecino según las zonas de su rutina y sus rasgos. */
export function necesidadesObjetivo(v: Vecino, estado: Estado, datos: Datos): Record<string, number> {
  const res: Record<string, number> = {};
  for (const n of datos.necesidades) {
    const tramos = v.rutina.filter((r) => !n.franjas || n.franjas.includes(r.franja) || (n.id === "descanso" && FRANJAS_NOCHE.includes(r.franja)));
    const usados = tramos.length ? tramos : v.rutina;
    let valor = usados.reduce((acc, r) => acc + valorDesdeZona(n.fuentes, estado.zonas[r.zona] ?? {}), 0) / Math.max(1, usados.length);
    if (n.modulador && v.rasgos[n.modulador] !== undefined) {
      valor += ((v.rasgos[n.modulador] - 50) * (MODULADORES[n.modulador] ?? 0));
    }
    res[n.id] = limitar(valor);
  }
  return res;
}

/** Ánimo base: media ponderada de necesidades con los pesos del vecino. */
export function animoBase(v: Vecino, necesidades: Record<string, number>): number {
  let s = 0;
  let w = 0;
  for (const [k, p] of Object.entries(v.pesos_necesidades)) {
    s += p * (necesidades[k] ?? 50);
    w += p;
  }
  return w ? s / w : 50;
}

/** Recalcula todos los vecinos un turno. Mutación sobre una copia que ya hizo el llamador. */
export function recalcularVecinos(estado: Estado, datos: Datos): void {
  const previo: Record<string, number> = {};
  for (const v of datos.vecinos) previo[v.id] = estado.vecinos[v.id]?.animo ?? v.animo;

  // 1. Necesidades (suavizadas) y ánimo propio.
  const propio: Record<string, number> = {};
  for (const v of datos.vecinos) {
    const ve = estado.vecinos[v.id];
    const objetivo = necesidadesObjetivo(v, estado, datos);
    for (const k of Object.keys(objetivo)) {
      ve.necesidades[k] = limitar(0.6 * (ve.necesidades[k] ?? objetivo[k]) + 0.4 * objetivo[k]);
    }
    propio[v.id] = limitar(animoBase(v, ve.necesidades) + ve.memoria);
  }

  // 2. Contagio: las relaciones acercan el ánimo (10 %); la tensión lo aleja (5 %).
  for (const v of datos.vecinos) {
    let tiron = 0;
    let peso = 0;
    for (const r of v.relaciones) {
      const otro = propio[r.con];
      if (otro === undefined) continue;
      if (r.tipo === "tension") {
        const t = -0.5 * r.intensidad * (otro - propio[v.id]);
        tiron += t < 0 ? t * factorTension(v.rasgos) : t; // la apertura suaviza solo el tirón negativo
      } else {
        tiron += r.intensidad * (otro - propio[v.id]);
      }
      peso += r.intensidad;
    }
    const ve = estado.vecinos[v.id];
    const contagio = peso ? (0.1 * tiron) / peso : 0;
    ve.animo = Math.round(limitar(propio[v.id] + contagio));
    ve.ultimoCambio = ve.animo - previo[v.id];
    ve.memoria *= RETENCION_MEMORIA; // la memoria de las decisiones se desvanece
  }
}

/** Estado inicial de un vecino a partir de sus datos. */
export function vecinoInicial(v: Vecino): VecinoEstado {
  return { necesidades: { ...v.necesidades }, animo: v.animo, memoria: 0, ultimoCambio: 0 };
}

/** Franjas de ánimo: hasta qué valor (exclusive) vale cada clave de `motor.animo` (src/i18n/textos/motor.ts). */
export const ESTADOS_ANIMO: [number, keyof typeof motor.es.animo][] = [
  [20, "desbordada"],
  [40, "harta"],
  [60, "expectativa"],
  [80, "aGusto"],
  [101, "encantada"],
];

/** Etiqueta del ánimo en el idioma pedido (por defecto, el actual). Los números no cambian: solo la palabra. */
export function etiquetaAnimo(animo: number, idioma: Idioma = idiomaActual()): string {
  const clave = ESTADOS_ANIMO.find(([max]) => animo < max)?.[1] ?? "aGusto";
  return tx(motor, idioma).animo[clave];
}

/** Satisfacción de un perfil = media del ánimo de sus vecinos. */
export function satisfaccionPerfiles(estado: Estado, datos: Datos): Record<string, number> {
  const res: Record<string, number> = {};
  for (const p of datos.perfiles) {
    const suyos = datos.vecinos.filter((v) => v.perfil === p.id);
    if (!suyos.length) continue;
    res[p.id] = Math.round(suyos.reduce((a, v) => a + estado.vecinos[v.id].animo, 0) / suyos.length);
  }
  return res;
}

export interface Conflicto {
  zona: string;
  franja: string;
  quiere_vida: string[]; // vecinos con mucha necesidad social
  quiere_calma: string[]; // vecinos con poco descanso
}

/**
 * Conflictos emergentes: en una misma zona y franja coinciden vecinos con necesidad social
 * alta (vida social baja y sociabilidad alta) y vecinos con descanso bajo.
 */
export function conflictos(estado: Estado, datos: Datos): Conflicto[] {
  const mapa = new Map<string, Conflicto>();
  for (const v of datos.vecinos) {
    const ve = estado.vecinos[v.id];
    for (const r of v.rutina) {
      const clave = `${r.zona}|${r.franja}`;
      const c = mapa.get(clave) ?? { zona: r.zona, franja: r.franja, quiere_vida: [], quiere_calma: [] };
      if (v.rasgos.sociabilidad > 60 && ve.necesidades.social < 55 && FRANJAS_NOCHE.includes(r.franja)) c.quiere_vida.push(v.id);
      if (ve.necesidades.descanso < 45 && FRANJAS_NOCHE.includes(r.franja) && r.zona === v.zona_casa) c.quiere_calma.push(v.id);
      mapa.set(clave, c);
    }
  }
  return [...mapa.values()].filter((c) => c.quiere_vida.length && c.quiere_calma.length);
}
