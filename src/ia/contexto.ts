// Construye el contexto compacto que se envía a la IA a partir del estado del motor.
// Sin efectos secundarios: se usa tanto en el servidor como en tests.

import { DATOS, etiquetaAnimo, indicadoresGlobales, mes, satisfaccionPerfiles, type Estado } from "@/motor";

export function fichaVecino(estado: Estado, id: string) {
  const v = DATOS.vecinos.find((x) => x.id === id);
  if (!v) throw new Error(`Vecino ${id} no existe`);
  const ve = estado.vecinos[id];
  const perfil = DATOS.perfiles.find((p) => p.id === v.perfil);
  const zona = DATOS.zonas.find((z) => z.id === v.zona_casa);
  return {
    id: v.id,
    nombre: v.nombre,
    edad: v.edad,
    pronombres: v.pronombres,
    perfil: perfil?.nombre,
    vive_en: zona?.nombre,
    historia: v.historia,
    voz: v.voz,
    preocupacion: v.preocupacion,
    rasgos: v.rasgos,
    necesidades: Object.fromEntries(Object.entries(ve.necesidades).map(([k, n]) => [k, Math.round(n)])),
    animo: ve.animo,
    estado: etiquetaAnimo(ve.animo),
    cambio_ultimo_turno: Math.round(ve.ultimoCambio),
    rutina: v.rutina.map((r) => `${r.franja}: ${r.actividad} (${r.lugar})`),
  };
}

export function resumenCiudad(estado: Estado) {
  const sat = satisfaccionPerfiles(estado, DATOS);
  return {
    modo: estado.modo,
    semana: estado.turno + 1,
    mes: mes(estado),
    indicadores: indicadoresGlobales(estado),
    satisfaccion_por_perfil: Object.fromEntries(
      Object.entries(sat).map(([id, v]) => [DATOS.perfiles.find((p) => p.id === id)?.nombre ?? id, v]),
    ),
    registro_semana: estado.registro,
    acciones_activas: estado.activas.map((a) => DATOS.acciones.find((x) => x.id === a.id)?.nombre ?? a.id),
  };
}

export function resumenZona(estado: Estado, zonaId: string) {
  const z = DATOS.zonas.find((x) => x.id === zonaId);
  return {
    zona: z?.nombre,
    espacios: z?.espacios.map((e) => e.nombre),
    indicadores: Object.fromEntries(Object.entries(estado.zonas[zonaId] ?? {}).map(([k, v]) => [k, Math.round(v)])),
  };
}
