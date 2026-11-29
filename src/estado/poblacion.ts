// Estado de la población residente (motor/poblacion.ts): necesidades y ánimo de los 1.200 residentes,
// recalculados cuando cambia la partida. Se calcula en trozos (150 personas, unos 2-3 ms cada uno) para no
// dar tirones, y lo comparten el mapa (lee los ánimos en cada fotograma), la lista de vecinos y las medias.

import { useSyncExternalStore } from "react";
import { DATOS, estadoHabitante, poblacion, type Estado, type Vecino, type VecinoEstado } from "@/motor";
import { useIdioma } from "@/i18n/estado";
import { usePartida } from "./partida";

const TROZO = 150;

let estados: VecinoEstado[] | null = null;
let animos: Float32Array | null = null;
/** Ánimos al terminar la semana anterior (para la variación semanal de cada residente). */
let base: Float32Array | null = null;
let turnoCalculado = -1;
let version = 0;
let iniciado = false;
let tarea = 0;
const oyentes = new Set<() => void>();

function avisar() {
  version++;
  for (const f of oyentes) f();
}

/** Los números de los residentes no dependen del idioma: el cálculo usa la lista en castellano. */
const LISTA_NUMEROS = () => poblacion(DATOS, "es");

function calcular(estado: Estado) {
  clearTimeout(tarea);
  const lista = LISTA_NUMEROS();
  const nuevos: VecinoEstado[] = new Array(lista.length);
  const nuevosAnimos = new Float32Array(lista.length);
  let i = 0;
  const trozo = () => {
    const fin = Math.min(lista.length, i + TROZO);
    for (; i < fin; i++) {
      const e = estadoHabitante(lista[i], estado, DATOS);
      nuevos[i] = e;
      nuevosAnimos[i] = e.animo;
    }
    if (i < lista.length) { tarea = window.setTimeout(trozo, 0); return; }
    // Semana nueva: lo que había pasa a ser la referencia de la variación. Partida nueva: sin referencia.
    if (estado.turno !== turnoCalculado) {
      base = estado.turno === 0 || estado.turno < turnoCalculado ? null : animos;
      turnoCalculado = estado.turno;
    }
    if (base) nuevos.forEach((e, k) => { e.ultimoCambio = Math.round(e.animo - base![k]); });
    estados = nuevos;
    animos = nuevosAnimos;
    avisar();
  };
  tarea = window.setTimeout(trozo, 0);
}

/** Empieza a seguir la partida (solo en el navegador; la primera vez, tras un instante para no frenar la carga). */
function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  let ultimo = usePartida.getState().estado;
  window.setTimeout(() => calcular(ultimo), 300);
  usePartida.subscribe((p) => {
    if (p.estado === ultimo) return;
    ultimo = p.estado;
    calcular(ultimo);
  });
}

function suscribir(f: () => void) {
  iniciar();
  oyentes.add(f);
  return () => { oyentes.delete(f); };
}

/** Residentes y su estado actual (null mientras se calcula la primera vez). Re-renderiza al terminar cada cálculo. */
export function usePoblacion(): { residentes: Vecino[]; estados: VecinoEstado[] | null } {
  useSyncExternalStore(suscribir, () => version, () => 0);
  // Las palabras de cada residente (historia, preocupación, actividad) están en el idioma elegido.
  const idioma = useIdioma((s) => s.idioma);
  return { residentes: poblacion(DATOS, idioma), estados };
}

/** Ánimo de cada residente (para el mapa, que lo lee en cada fotograma sin re-renderizar). */
export function animosResidentes(): Float32Array | null {
  iniciar();
  return animos;
}

const porZona = new Map<string | null, number[]>();
/** Índices de los residentes que viven en un consell o pasan por él en su rutina (null: todos). */
export function residentesDeZona(zona: string | null): number[] {
  let lista = porZona.get(zona);
  if (!lista) {
    const todos = LISTA_NUMEROS();
    lista = [];
    todos.forEach((v, i) => { if (!zona || v.zona_casa === zona || v.rutina.some((r) => r.zona === zona)) lista!.push(i); });
    porZona.set(zona, lista);
  }
  return lista;
}
