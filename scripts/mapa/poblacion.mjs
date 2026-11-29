// Calcula el peso de cada consell para repartir la población del juego (src/motor/poblacion.ts).
//
// No hay cifras públicas de población por consell de barri, así que se usa una medida que sí se puede
// calcular: los metros de calle de vivienda de cada consell en docs/datos/mapa/calles.json (OpenStreetMap).
// Las calles residenciales y peatonales pesan más que las avenidas y carreteras (mismos pesos que
// PESO_APARICION en src/lib/transeuntes.ts); las autovías no cuentan.
//
// Salida: docs/datos/mapa/poblacion.json con { pesos: { Z01: metros ponderados, … } }.
// Uso: node scripts/mapa/poblacion.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const { calles } = JSON.parse(readFileSync(join(RAIZ, "docs/datos/mapa/calles.json"), "utf-8"));

const PESO = { residential: 1, living_street: 1, pedestrian: 1.4, unclassified: 0.5, tertiary: 0.6, secondary: 0.35, primary: 0.3 };

/** Distancia en metros entre dos [lon, lat] (aproximación equirrectangular, suficiente a escala de ciudad). */
function metros([lon1, lat1], [lon2, lat2]) {
  const x = ((lon2 - lon1) * Math.PI) / 180 * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  const y = ((lat2 - lat1) * Math.PI) / 180;
  return Math.hypot(x, y) * 6371000;
}

/**
 * ESTIMACIÓN DE DISEÑO, no un dato medido. L'Horta (Z13) es término rural y calles.json no tiene calles de
 * vivienda en ella, así que su peso medido es 0. Para que tenga residentes se le da esta parte del total de la
 * ciudad. Los residentes de L'Horta no caminan por el mapa (no hay calles), pero sí cuentan en la lista y en las medias.
 */
const PARTE_HORTA = 0.04;
const HORTA = "Z13";

const pesos = {};
for (const c of calles) {
  if (!c.z || !(c.t in PESO)) continue;
  let largo = 0;
  for (let i = 1; i < c.c.length; i++) largo += metros(c.c[i - 1], c.c[i]);
  pesos[c.z] = (pesos[c.z] ?? 0) + largo * PESO[c.t];
}
for (const k of Object.keys(pesos)) pesos[k] = Math.round(pesos[k]);
if (pesos[HORTA]) throw new Error(`${HORTA} tiene calles en calles.json: quita la estimación de diseño (PARTE_HORTA)`);
const suma = Object.values(pesos).reduce((a, b) => a + b, 0);
// Peso tal que HORTA sea PARTE_HORTA del total: x / (suma + x) = PARTE_HORTA.
pesos[HORTA] = Math.round((suma * PARTE_HORTA) / (1 - PARTE_HORTA));
const ordenados = Object.fromEntries(Object.entries(pesos).sort(([a], [b]) => a.localeCompare(b)));

writeFileSync(join(RAIZ, "docs/datos/mapa/poblacion.json"), JSON.stringify({
  _fuente: `Metros de calle de vivienda por consell en calles.json (OpenStreetMap), ponderados por tipo de calle. No es el padrón: no hay cifras públicas por consell. Z13 (L'Horta) no tiene calles en los datos: su peso es una estimación de diseño, el ${PARTE_HORTA * 100} % del total (PARTE_HORTA en scripts/mapa/poblacion.mjs). Generado con scripts/mapa/poblacion.mjs.`,
  pesos: ordenados,
}, null, 2) + "\n");
console.log(ordenados);
