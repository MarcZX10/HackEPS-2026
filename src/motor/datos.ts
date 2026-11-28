import perfiles from "../../docs/datos/perfiles.json";
import indicadores from "../../docs/datos/indicadores.json";
import zonas from "../../docs/datos/zonas.json";
import situaciones from "../../docs/datos/situaciones.json";
import acciones from "../../docs/datos/acciones.json";
import eventos from "../../docs/datos/eventos.json";
import reglas from "../../docs/datos/reglas.json";
import rasgos from "../../docs/datos/rasgos.json";
import necesidades from "../../docs/datos/necesidades.json";
import vecinos from "../../docs/datos/vecinos.json";
import infantiles from "../../docs/datos/situaciones-infantiles.json";
import condiciones from "../../docs/datos/condiciones.json";
import mapaVecindad from "../../docs/datos/mapa/vecindad.json";
import guionDemo from "../../docs/datos/demo.json";
import type { Datos, GuionDemo } from "./tipos";

/** Todos los datos del juego, leídos de docs/datos (fuente única). */
export const DATOS: Datos = {
  vecindad: mapaVecindad.vecindad,
  demo: guionDemo as GuionDemo,
  condiciones: condiciones.patrones,
  perfiles: perfiles.perfiles,
  indicadores: indicadores.indicadores,
  zonas: zonas.zonas,
  situaciones: situaciones.situaciones,
  acciones: acciones.acciones,
  eventos: eventos.eventos,
  reglas: reglas.reglas,
  rasgos: rasgos.rasgos,
  necesidades: necesidades.necesidades,
  vecinos: vecinos.vecinos,
  situacionesInfantiles: infantiles.situaciones,
  personajes: infantiles.personajes,
} as unknown as Datos;

/** Indicadores que viven por zona (0-100). 'coste' y 'satisfaccion' se calculan aparte. */
export const INDICADORES_ZONA = [
  "convivencia",
  "seguridad_dia",
  "seguridad_noche",
  "inclusion",
  "actividad",
  "ruido",
  "limpieza",
  "uso_espacio",
  "confianza",
] as const;

export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** Escala: 1 punto de delta = 5 puntos de indicador. */
export const ESCALA_DELTA = 5;

export const COSTE_PUNTOS: Record<string, number> = {
  cero: 0, bajo: 1, medio: 2, "medio-alto": 3, alto: 4, ahorro: -1,
};
export const MANTENIMIENTO_PUNTOS: Record<string, number> = {
  cero: 0, bajo: 1, medio: 2, alto: 3,
};
