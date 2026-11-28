// Calcula qué consells son vecinos a partir de docs/datos/mapa/consells.geojson.
//
// Dos consells son vecinos si sus polígonos se tocan o están a menos de
// 40 m: se amplía cada polígono 20 m (turf.buffer) y se comprueba si los
// buffers se intersecan (turf.booleanIntersects).
//
// Salida: docs/datos/mapa/vecindad.json con
//   - vecindad:  lista simétrica y ordenada de vecinos por consell.
//   - centroides: [lon, lat] de cada consell. Para Z13 (L'Horta, anillo
//     exterior con agujero) se usa el punto del anillo más cercano al
//     centroide de la ciudad (consells urbanos).
//
// Uso: node scripts/mapa/vecindad.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENTRADA = join(RAIZ, 'docs', 'datos', 'mapa', 'consells.geojson');
const SALIDA = join(RAIZ, 'docs', 'datos', 'mapa', 'vecindad.json');

const DISTANCIA_VECINDAD_M = 40;
const MARGEN_M = DISTANCIA_VECINDAD_M / 2; // 20 m por cada lado
const FUENTE = 'calculado de consells.geojson (límites aproximados)';
const PERIFERICO = 'Z13'; // L'Horta: anillo exterior que rodea el núcleo urbano
const PRECISION = 6;

const redondear = (n) => Number(n.toFixed(PRECISION));

const geojson = JSON.parse(readFileSync(ENTRADA, 'utf8'));
const porId = new Map(
  geojson.features.map((f) => [f.properties.zona, f]),
);
const ids = [...porId.keys()].sort();

// 1. Buffers de 20 m de cada consell.
const buffers = new Map(
  ids.map((id) => [id, turf.buffer(porId.get(id), MARGEN_M, { units: 'meters' })]),
);

// 2. Vecindad: buffers que se intersecan.
const vecinos = new Map(ids.map((id) => [id, new Set()]));
for (let i = 0; i < ids.length; i++) {
  for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i];
    const b = ids[j];
    if (turf.booleanIntersects(buffers.get(a), buffers.get(b))) {
      vecinos.get(a).add(b);
      vecinos.get(b).add(a);
    }
  }
}

// 3. Centroides de los consells (turf.centroid).
const centroidesCalculados = new Map(
  ids.map((id) => [id, turf.centroid(porId.get(id)).geometry.coordinates]),
);

// 4. Consell sin vecinos: se enlaza con el más cercano por distancia entre centroides.
for (const id of ids) {
  if (vecinos.get(id).size > 0) continue;
  const [cx, cy] = centroidesCalculados.get(id);
  let mejor = null;
  let mejorDist = Infinity;
  for (const otro of ids) {
    if (otro === id) continue;
    const [ox, oy] = centroidesCalculados.get(otro);
    const d = Math.hypot(ox - cx, oy - cy);
    if (d < mejorDist) {
      mejorDist = d;
      mejor = otro;
    }
  }
  vecinos.get(id).add(mejor);
  vecinos.get(mejor).add(id);
  console.warn(`Aviso: ${id} sin vecinos; enlazado con ${mejor} por centroide.`);
}

// 5. Centroide de Z13: punto de su anillo más cercano al centroide de la ciudad.
const urbanos = ids.filter((id) => id !== PERIFERICO).map((id) => porId.get(id));
const centroCiudad = turf.centroid(turf.featureCollection(urbanos));
const anillos = porId.get(PERIFERICO).geometry.coordinates; // [exterior, agujeros...]
let puntoAnillo = null;
let distAnillo = Infinity;
for (const anillo of anillos) {
  const cercano = turf.nearestPointOnLine(turf.lineString(anillo), centroCiudad);
  const d = cercano.properties.dist;
  if (d < distAnillo) {
    distAnillo = d;
    puntoAnillo = cercano.geometry.coordinates;
  }
}
centroidesCalculados.set(PERIFERICO, puntoAnillo);

// 6. Salida ordenada.
const vecindad = {};
const centroides = {};
for (const id of ids) {
  vecindad[id] = [...vecinos.get(id)].sort();
  centroides[id] = centroidesCalculados.get(id).map(redondear);
}

const salida = { _fuente: FUENTE, vecindad, centroides };
writeFileSync(SALIDA, JSON.stringify(salida, null, 2) + '\n', 'utf8');

console.log(`Escrito ${SALIDA}`);
for (const id of ids) {
  console.log(`${id}: ${vecindad[id].join(', ') || '(ninguno)'}`);
}
