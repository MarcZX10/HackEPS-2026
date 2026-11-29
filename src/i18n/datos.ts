// Datos del juego para MOSTRAR, en el idioma elegido. El motor sigue usando DATOS (castellano, fuente única):
// sus comparaciones (ids, franjas, meses de los eventos, textos de condición) no dependen del idioma.
//
// Las traducciones están en docs/datos/i18n/<idioma>/<archivo>.json, con la forma que saca
// scripts/i18n/extraer.py según docs/datos/i18n/campos.json: listas de objetos indexadas por id
// (o por posición), y solo los campos de texto. superponer() las aplica sobre una copia de DATOS.

import { DATOS } from "@/motor";
import type { Datos } from "@/motor";
import { idiomaActual, type Idioma } from "./idioma";
import { useIdioma } from "./estado";

import caSituaciones from "../../docs/datos/i18n/ca/situaciones.json";
import caInfantiles from "../../docs/datos/i18n/ca/situaciones-infantiles.json";
import caVecinos from "../../docs/datos/i18n/ca/vecinos.json";
import caAcciones from "../../docs/datos/i18n/ca/acciones.json";
import caEventos from "../../docs/datos/i18n/ca/eventos.json";
import caReglas from "../../docs/datos/i18n/ca/reglas.json";
import caPerfiles from "../../docs/datos/i18n/ca/perfiles.json";
import caZonas from "../../docs/datos/i18n/ca/zonas.json";
import caIndicadores from "../../docs/datos/i18n/ca/indicadores.json";
import caNecesidades from "../../docs/datos/i18n/ca/necesidades.json";
import caRasgos from "../../docs/datos/i18n/ca/rasgos.json";
import caCondiciones from "../../docs/datos/i18n/ca/condiciones.json";
import enSituaciones from "../../docs/datos/i18n/en/situaciones.json";
import enInfantiles from "../../docs/datos/i18n/en/situaciones-infantiles.json";
import enVecinos from "../../docs/datos/i18n/en/vecinos.json";
import enAcciones from "../../docs/datos/i18n/en/acciones.json";
import enEventos from "../../docs/datos/i18n/en/eventos.json";
import enReglas from "../../docs/datos/i18n/en/reglas.json";
import enPerfiles from "../../docs/datos/i18n/en/perfiles.json";
import enZonas from "../../docs/datos/i18n/en/zonas.json";
import enIndicadores from "../../docs/datos/i18n/en/indicadores.json";
import enNecesidades from "../../docs/datos/i18n/en/necesidades.json";
import enRasgos from "../../docs/datos/i18n/en/rasgos.json";
import enCondiciones from "../../docs/datos/i18n/en/condiciones.json";

type Capa = unknown;
type Capas = {
  situaciones: Capa; infantiles: Capa; vecinos: Capa; acciones: Capa; eventos: Capa; reglas: Capa;
  perfiles: Capa; zonas: Capa; indicadores: Capa; necesidades: Capa; rasgos: Capa; condiciones: Capa;
};

const CAPAS: Record<Exclude<Idioma, "es">, Capas> = {
  ca: { situaciones: caSituaciones, infantiles: caInfantiles, vecinos: caVecinos, acciones: caAcciones, eventos: caEventos, reglas: caReglas,
    perfiles: caPerfiles, zonas: caZonas, indicadores: caIndicadores, necesidades: caNecesidades, rasgos: caRasgos, condiciones: caCondiciones },
  en: { situaciones: enSituaciones, infantiles: enInfantiles, vecinos: enVecinos, acciones: enAcciones, eventos: enEventos, reglas: enReglas,
    perfiles: enPerfiles, zonas: enZonas, indicadores: enIndicadores, necesidades: enNecesidades, rasgos: enRasgos, condiciones: enCondiciones },
};

type Obj = Record<string, unknown>;
const esObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Copia `base` con los textos de `capa` encima. Listas de objetos: si la capa es un objeto, se casa cada
 * elemento por su `id` (o `contiene`, en condiciones); si es una lista, por posición. Solo se sustituyen
 * textos (y listas de textos) que la capa trae; todo lo demás (números, ids, efectos) queda igual.
 */
export function superponer<T>(base: T, capa: unknown): T {
  if (capa === undefined || capa === null) return base;
  if (Array.isArray(base)) {
    if (base.every((x) => typeof x === "string")) {
      return (Array.isArray(capa) && capa.length === base.length && capa.every((x) => typeof x === "string") ? capa : base) as T;
    }
    if (Array.isArray(capa)) return base.map((x, i) => superponer(x, capa[i])) as T;
    if (esObj(capa)) {
      return base.map((x) => {
        const k = esObj(x) ? (x.id ?? x.contiene) : undefined;
        return k === undefined ? x : superponer(x, capa[String(k)]);
      }) as T;
    }
    return base;
  }
  if (esObj(base) && esObj(capa)) {
    const salida: Obj = { ...base };
    for (const [k, v] of Object.entries(capa)) if (k in base) salida[k] = superponer(base[k], v);
    return salida as T;
  }
  if (typeof base === "string" && typeof capa === "string" && capa.trim() !== "") return capa as T;
  return base;
}

function traducir(c: Capas): Datos {
  const d = DATOS;
  const lista = <K extends string>(capa: unknown, clave: K) => (esObj(capa) ? capa[clave] : undefined);
  return {
    ...d,
    situaciones: superponer(d.situaciones, lista(c.situaciones, "situaciones")),
    situacionesInfantiles: superponer(d.situacionesInfantiles, lista(c.infantiles, "situaciones")),
    personajes: superponer(d.personajes, lista(c.infantiles, "personajes")),
    vecinos: superponer(d.vecinos, lista(c.vecinos, "vecinos")),
    acciones: superponer(d.acciones, lista(c.acciones, "acciones")),
    eventos: superponer(d.eventos, lista(c.eventos, "eventos")),
    reglas: superponer(d.reglas, lista(c.reglas, "reglas")),
    perfiles: superponer(d.perfiles, lista(c.perfiles, "perfiles")),
    zonas: superponer(d.zonas, lista(c.zonas, "zonas")),
    indicadores: superponer(d.indicadores, lista(c.indicadores, "indicadores")),
    necesidades: superponer(d.necesidades, lista(c.necesidades, "necesidades")),
    rasgos: superponer(d.rasgos, lista(c.rasgos, "rasgos")),
    condiciones: superponer(d.condiciones, lista(c.condiciones, "patrones")),
  };
}

const cache = new Map<Idioma, Datos>();
/** Datos para mostrar en un idioma (se traducen una vez por idioma). En castellano son los mismos DATOS. */
export function datosEn(idioma: Idioma = idiomaActual()): Datos {
  if (idioma === "es") return DATOS;
  let d = cache.get(idioma);
  if (!d) cache.set(idioma, (d = traducir(CAPAS[idioma])));
  return d;
}

/** En un componente: los datos para mostrar en el idioma elegido. */
export function useDatos(): Datos {
  return datosEn(useIdioma((s) => s.idioma));
}

/** Busca por id en los datos para mostrar (situaciones, acciones, vecinos...). */
export const porId = <T extends { id: string }>(lista: T[], id: string | undefined): T | undefined =>
  id === undefined ? undefined : lista.find((x) => x.id === id);
