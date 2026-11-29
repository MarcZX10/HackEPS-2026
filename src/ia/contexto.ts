// Construye el contexto compacto que se envía a la IA a partir del estado del motor, en el idioma de la petición.
// Los textos de datos salen de datosEn(idioma) y las frases de ia.ts; el motor sigue calculando con DATOS.
// Lo que escribe el motor en castellano (estado.registro) solo se usa en castellano.
// Sin efectos secundarios: se usa tanto en el servidor como en tests y en la versión estática.

import { DATOS, MESES, buscarSituacion, indicadoresGlobales, mes, satisfaccionPerfiles, type Datos, type Estado } from "@/motor";
import type { Idioma } from "@/i18n/idioma";
import { datosEn } from "@/i18n/datos";
import { tx } from "@/i18n/textos";
import { comun } from "@/i18n/textos/comun";
import { ia } from "@/i18n/textos/ia";

/** Estado de ánimo en palabras (mismos umbrales que ESTADOS_ANIMO del motor). */
export function estadoDeAnimo(animo: number, idioma: Idioma): string {
  const a = tx(ia, idioma).animo;
  return animo < 20 ? a.desbordada : animo < 40 ? a.harta : animo < 60 ? a.expectativa : animo < 80 ? a.gusto : animo < 101 ? a.encantada : a.gusto;
}

/** Cambia las claves (ids) de un valor por su nombre en el idioma. */
function nombrar<T extends { id: string; nombre: string }>(valores: Record<string, number>, lista: readonly T[]): Record<string, number> {
  return Object.fromEntries(Object.entries(valores).map(([k, v]) => [lista.find((x) => x.id === k)?.nombre ?? k, v]));
}

/**
 * Lo que pasó en la última semana, en frases. En castellano es el registro del motor; en catalán e inglés
 * se arma con los nombres traducidos (el registro del motor está en castellano y no se mezcla).
 */
export function resumenSemana(estado: Estado, idioma: Idioma): string[] {
  if (idioma === "es") return estado.registro;
  const t = tx(ia, idioma);
  const d = datosEn(idioma);
  // avanzar() anota lo ocurrido con el turno anterior al que incrementa; ese es el de la semana que se cuenta.
  const semana = estado.turno - 1;
  return estado.historial.filter((e) => e.turno === semana).flatMap((e): string[] => {
    if (e.clase === "situacion") {
      const s = buscarSituacion(d, e.id);
      const op = s?.opciones.find((o) => o.id === e.opcion);
      return s && op ? [t.resumen.decision(s.titulo, op.texto)] : [];
    }
    if (e.clase === "accion") {
      const a = d.acciones.find((x) => x.id === e.id);
      return a ? [t.resumen.activada(a.nombre)] : [];
    }
    if (e.clase === "evento") {
      const ev = d.eventos.find((x) => x.id === e.id);
      return ev ? [t.resumen.evento(ev.nombre)] : [];
    }
    const r = d.reglas.find((x) => x.id === e.id);
    return r ? [t.resumen.regla(r.nombre, r.entonces)] : [];
  });
}

export function fichaVecino(estado: Estado, id: string, idioma: Idioma) {
  const v = DATOS.vecinos.find((x) => x.id === id);
  if (!v) throw new Error(`Vecino ${id} no existe`);
  const d = datosEn(idioma);
  const vt = d.vecinos.find((x) => x.id === id) ?? v;
  const franjas = tx(comun, idioma).franjas;
  const ve = estado.vecinos[id];
  return {
    id: v.id,
    nombre: v.nombre,
    edad: v.edad,
    pronombres: vt.pronombres,
    perfil: d.perfiles.find((p) => p.id === v.perfil)?.nombre,
    vive_en: d.zonas.find((z) => z.id === v.zona_casa)?.nombre,
    historia: vt.historia,
    voz: vt.voz,
    preocupacion: vt.preocupacion,
    rasgos: nombrar(v.rasgos, d.rasgos),
    necesidades: nombrar(Object.fromEntries(Object.entries(ve.necesidades).map(([k, n]) => [k, Math.round(n)])), d.necesidades),
    animo: ve.animo,
    estado: estadoDeAnimo(ve.animo, idioma),
    cambio_ultimo_turno: Math.round(ve.ultimoCambio),
    rutina: vt.rutina.map((r) => `${franjas[r.franja]}: ${r.actividad} (${r.lugar})`),
  };
}

export function resumenCiudad(estado: Estado, idioma: Idioma) {
  const d: Datos = datosEn(idioma);
  const meses = tx(comun, idioma).meses;
  const sat = satisfaccionPerfiles(estado, DATOS);
  return {
    modo: estado.modo,
    semana: estado.turno + 1,
    mes: meses[MESES.indexOf(mes(estado))],
    indicadores: nombrar(indicadoresGlobales(estado), d.indicadores),
    satisfaccion_por_perfil: Object.fromEntries(
      Object.entries(sat).map(([id, v]) => [d.perfiles.find((p) => p.id === id)?.nombre ?? id, v]),
    ),
    registro_semana: resumenSemana(estado, idioma),
    acciones_activas: estado.activas.map((a) => d.acciones.find((x) => x.id === a.id)?.nombre ?? a.id),
  };
}

export function resumenZona(estado: Estado, zonaId: string, idioma: Idioma) {
  const d = datosEn(idioma);
  const z = d.zonas.find((x) => x.id === zonaId);
  return {
    zona: z?.nombre,
    espacios: z?.espacios.map((e) => e.nombre),
    indicadores: nombrar(Object.fromEntries(Object.entries(estado.zonas[zonaId] ?? {}).map(([k, v]) => [k, Math.round(v)])), d.indicadores),
  };
}
