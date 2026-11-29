// Genera docs/datos/mapa/consells.geojson y segre.geojson a partir de datos abiertos de OpenStreetMap,
// y sus copias consells.json y segre.json (mismo contenido).
//
// Uso:   node scripts/mapa/generar.mjs          -> usa los crudos de scripts/mapa/crudo/ si existen
//        node scripts/mapa/generar.mjs --red    -> vuelve a descargar los crudos (Overpass y Nominatim)
//
// Método (ver docs/datos/mapa/README.md):
//  1. Municipio de Lleida: relación OSM 346345 (admin_level 8), vía Nominatim.
//  2. Barrios: nodos place=neighbourhood de OSM dentro del municipio, vía Overpass.
//  3. Cada consell (zonas.json) recibe las semillas de sus barrios y, si no hay barrio en OSM,
//     un punto de OSM (L'Horta, Llívia).
//  4. Voronoi de todas las semillas (d3-delaunay), celdas unidas por consell (turf.union),
//     recortadas a la caja de la ciudad y al término municipal (turf.intersect).
//  5. Curso del Segre: vías OSM waterway=river con nombre Segre, recortadas a la misma caja.
//
// Licencia de los datos: © OpenStreetMap contributors, ODbL 1.0.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Delaunay } from "d3-delaunay";
import * as turf from "@turf/turf";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CRUDO = path.join(RAIZ, "scripts", "mapa", "crudo");
const SALIDA = path.join(RAIZ, "docs", "datos", "mapa");
const ZONAS = path.join(RAIZ, "docs", "datos", "zonas.json");

const UA = "lleida-viva-hackathon";
const RED = process.argv.includes("--red");

// Caja de la ciudad (minLon, minLat, maxLon, maxLat). Recorta el mapa del juego.
const CAJA = [0.5, 41.55, 0.75, 41.7];

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const NOMINATIM = "https://nominatim.openstreetmap.org";
const PAUSA_NOMINATIM_MS = 1100; // máx. 1 petición/s
let ultimaNominatim = 0;

const ID_MUNICIPIO = 346345; // relación OSM de Lleida (Segrià), admin_level 8
const AREA_MUNICIPIO = 3600000000 + ID_MUNICIPIO; // id de área Overpass = 3600000000 + id relación
const NODO_LLIVIA = 634135322; // nodo place=hamlet "Llívia" (OSM)

const Q_BARRIOS =
  '[out:json][timeout:200];area(id:' + AREA_MUNICIPIO + ')->.a;(relation["boundary"="administrative"]["admin_level"~"^(9|10)$"](area.a);way["place"~"^(neighbourhood|suburb|quarter|village|hamlet)$"](area.a);node["place"~"^(neighbourhood|suburb|quarter)$"](area.a);relation["waterway"="river"]["name"="Segre"](area.a);way["waterway"="river"]["name"="Segre"](area.a););out tags geom;';
const Q_SEGRE =
  '[out:json][timeout:200];way["waterway"="river"]["name"~"Segre"](41.45,0.45,41.75,0.80);out geom;';

// Barrios de OSM (nombre exacto en OSM) que forman cada consell. Z13 y Z14 salen de nodos sueltos.
const MAPEO = {
  Z01: ["Centre Històric"],
  Z02: ["el Noguerola", "Rambla de Ferran - Estació"],
  Z03: ["Pardinyes"],
  Z04: ["el Secà de Sant Pere"],
  Z05: ["Balàfia", "Nova Balàfia"],
  Z06: ["Ciutat Jardí", "Camp d'Esports", "Joc de la Bola"],
  Z07: ["Sant Ignasi"],
  Z08: ["Universitat", "Zona Alta", "Pius XII-Germanor"],
  Z09: ["la Mariola", "Santa Maria de Gardeny"],
  Z10: ["Cappont"],
  Z11: ["la Bordeta"],
  Z12: ["els Magraners"],
  Z15: ["Príncep de Viana - Clot", "el Clot de les Granotes"],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function conReintentos(fn, etiqueta, intentos) {
  let espera = 15000;
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= intentos) throw new Error(`${etiqueta}: ${e.message}`);
      console.warn(`${etiqueta}: intento ${i} fallido (${e.message}); espero ${espera / 1000} s`);
      await sleep(espera);
      espera *= 2;
    }
  }
}

async function pedirTexto(url, init = {}) {
  const r = await fetch(url, {
    ...init,
    headers: { "User-Agent": UA, ...(init.headers || {}) },
    signal: AbortSignal.timeout(220000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function nominatim(ruta) {
  const diff = Date.now() - ultimaNominatim;
  if (diff < PAUSA_NOMINATIM_MS) await sleep(PAUSA_NOMINATIM_MS - diff);
  ultimaNominatim = Date.now();
  return pedirTexto(NOMINATIM + ruta);
}

async function overpass(consulta) {
  let ultimo;
  for (const endpoint of OVERPASS) {
    try {
      return await conReintentos(
        () => pedirTexto(endpoint, { method: "POST", body: new URLSearchParams({ data: consulta }) }),
        `Overpass ${endpoint}`,
        3,
      );
    } catch (e) {
      ultimo = e;
    }
  }
  throw ultimo;
}

// Lee el crudo de disco o lo descarga y lo guarda tal cual llega. Devuelve el JSON parseado.
async function crudo(nombre, descargar, validar) {
  const ruta = path.join(CRUDO, nombre);
  let texto;
  if (!RED && existsSync(ruta)) {
    texto = await readFile(ruta, "utf8");
  } else {
    texto = await descargar();
    await mkdir(CRUDO, { recursive: true });
    await writeFile(ruta, texto, "utf8");
  }
  const json = JSON.parse(texto); // lanza si el servidor devolvió HTML de error
  if (validar) validar(json);
  return json;
}

function redondear(coords) {
  if (typeof coords[0] === "number") return [Math.round(coords[0] * 1e5) / 1e5, Math.round(coords[1] * 1e5) / 1e5];
  return coords.map(redondear);
}

function redondearFeature(f) {
  return { ...f, geometry: { ...f.geometry, coordinates: redondear(f.geometry.coordinates) } };
}

// Escribe el .geojson y su copia .json (la que leen los componentes y src/lib/) con el mismo texto,
// para que nunca se desfasen.
async function escribirCopias(nombre, texto) {
  for (const ext of ["geojson", "json"]) {
    await writeFile(path.join(SALIDA, `${nombre}.${ext}`), texto, "utf8");
  }
}

async function main() {
  const zonasJson = JSON.parse(await readFile(ZONAS, "utf8"));
  const zonas = zonasJson.zonas;
  if (zonas.length !== 15) throw new Error(`zonas.json tiene ${zonas.length} zonas, se esperaban 15`);

  // 1. Municipio
  const muni = await crudo(
    "nominatim-municipio.json",
    () => nominatim(`/lookup?osm_ids=R${ID_MUNICIPIO}&format=jsonv2&polygon_geojson=1`),
    (j) => {
      if (!j.length || !j[0].geojson) throw new Error("Nominatim no devolvió polígono del municipio");
    },
  );
  const municipio = turf.feature(muni[0].geojson);
  console.log(`Municipio: ${muni[0].display_name.slice(0, 60)} (${municipio.geometry.type})`);

  // 2. Barrios OSM
  const barrios = await crudo(
    "overpass-barrios.json",
    () => overpass(Q_BARRIOS),
    (j) => {
      if (!Array.isArray(j.elements) || j.elements.length === 0) throw new Error("Overpass barrios vacío");
    },
  );
  const porNombre = new Map();
  for (const e of barrios.elements) {
    const n = e.tags && e.tags.name;
    if (!n || e.type !== "node") continue;
    if (!porNombre.has(n)) porNombre.set(n, e);
  }

  // 3. Semillas: barrios de OSM y puntos sueltos
  const semillas = []; // { zona, lon, lat, origen }
  for (const zona of zonas) {
    const nombres = MAPEO[zona.id] || [];
    for (const n of nombres) {
      const e = porNombre.get(n);
      if (!e) throw new Error(`${zona.id}: no hay nodo OSM con name="${n}"`);
      semillas.push({ zona: zona.id, lon: e.lon, lat: e.lat, origen: `OSM nodo ${e.id} "${n}"` });
    }
  }

  // Z14 Llívia: nodo OSM
  const llivia = await crudo(
    "nominatim-llivia.json",
    () => nominatim(`/lookup?osm_ids=N${NODO_LLIVIA}&format=jsonv2`),
    (j) => {
      if (!j.length) throw new Error("Nominatim no devolvió Llívia");
    },
  );
  semillas.push({ zona: "Z14", lon: Number(llivia[0].lon), lat: Number(llivia[0].lat), origen: `OSM nodo ${NODO_LLIVIA} "Llívia"` });

  // Z13 L'Horta: OSM no tiene un nodo "l'Horta" dentro del término municipal (los de Nominatim
  // son de otros municipios). Se usa el nombre oficial de la zona rural, "ZER L'Horta de Lleida",
  // que OSM asigna a escuelas dentro del municipio. Se toma la más alejada del Centre Històric.
  const zer = await crudo(
    "nominatim-zer-lhorta.json",
    () =>
      nominatim(
        `/search?q=${encodeURIComponent("ZER L'Horta de Lleida")}&format=jsonv2&limit=20&addressdetails=1&viewbox=0.36,41.74,0.74,41.51&bounded=1`,
      ),
  );
  const centro = porNombre.get("Centre Històric");
  const candidatos = zer
    .filter(
      (x) =>
        (x.display_name || "").includes("ZER L'Horta de Lleida") &&
        turf.booleanPointInPolygon([Number(x.lon), Number(x.lat)], municipio),
    )
    .map((x) => ({
      lon: Number(x.lon),
      lat: Number(x.lat),
      id: `${x.osm_type} ${x.osm_id}`,
      nombre: x.display_name.split(",")[0],
      d: turf.distance([Number(x.lon), Number(x.lat)], [centro.lon, centro.lat], { units: "kilometers" }),
    }))
    .sort((a, b) => b.d - a.d);
  if (candidatos.length === 0) throw new Error("L'Horta: ningún elemento OSM 'ZER L'Horta de Lleida' dentro del municipio");
  const h = candidatos[0];
  semillas.push({ zona: "Z13", lon: h.lon, lat: h.lat, origen: `OSM ${h.id} "${h.nombre}" (zona rural ZER L'Horta de Lleida, punto periférico)` });

  // Comprobación: cada zona tiene semilla
  for (const zona of zonas) {
    if (!semillas.some((s) => s.zona === zona.id)) throw new Error(`${zona.id} sin semillas: no se inventa`);
  }

  // 4. Voronoi + union por consell + recorte
  const pts = semillas.map((s) => [s.lon, s.lat]);
  const minLon = Math.min(...pts.map((p) => p[0])) - 0.3;
  const maxLon = Math.max(...pts.map((p) => p[0])) + 0.3;
  const minLat = Math.min(...pts.map((p) => p[1])) - 0.3;
  const maxLat = Math.max(...pts.map((p) => p[1])) + 0.3;
  const vor = Delaunay.from(pts).voronoi([minLon, minLat, maxLon, maxLat]);
  const caja = turf.bboxPolygon(CAJA);

  const porZona = new Map();
  semillas.forEach((s, i) => {
    const ring = vor.cellPolygon(i);
    if (!ring) return;
    let celda = turf.polygon([ring]);
    const recortada = turf.intersect(turf.featureCollection([celda, caja]));
    if (!recortada) return;
    const dentro = turf.intersect(turf.featureCollection([recortada, municipio]));
    if (!dentro) return;
    if (!porZona.has(s.zona)) porZona.set(s.zona, []);
    porZona.get(s.zona).push(dentro);
  });

  // 4b. Núcleo urbano: envolvente convexa de las semillas urbanas (todas menos L'Horta) con un margen
  // de 600 m. Los consells urbanos se recortan a ese núcleo y L'Horta (Z13) pasa a ser el resto del
  // término municipal: así el mapa no exagera los barrios de las afueras. Sigue siendo aproximado.
  const urbanas = turf.featureCollection(semillas.filter((s) => s.zona !== "Z13").map((s) => turf.point([s.lon, s.lat])));
  const nucleo = turf.buffer(turf.convex(urbanas), 0.6, { units: "kilometers" });
  for (const [zona, piezas] of porZona) {
    if (zona === "Z13") continue;
    porZona.set(zona, piezas.map((pz) => turf.intersect(turf.featureCollection([pz, nucleo]))).filter(Boolean));
  }
  const termino = turf.intersect(turf.featureCollection([municipio, caja]));
  const horta = turf.difference(turf.featureCollection([termino, nucleo]));
  if (horta) porZona.set("Z13", [horta]);

  const features = [];
  for (const zona of zonas) {
    const piezas = porZona.get(zona.id);
    if (!piezas || piezas.length === 0) throw new Error(`${zona.id}: celdas vacías tras recortar`);
    let u = piezas[0];
    for (let k = 1; k < piezas.length; k++) u = turf.union(turf.featureCollection([u, piezas[k]]));
    const u2 = turf.simplify(u, { tolerance: 0.00005, highQuality: true, mutate: false });
    const origenes = semillas.filter((s) => s.zona === zona.id).map((s) => s.origen);
    features.push(
      redondearFeature({
        type: "Feature",
        properties: {
          zona: zona.id,
          consell: zona.consell,
          nombre: zona.nombre,
          aproximado: true,
          fuente: `OpenStreetMap (© OpenStreetMap contributors, ODbL): ${origenes.join("; ")}. Voronoi recortado al núcleo urbano (L'Horta: resto del término municipal de Lleida, OSM relación ${ID_MUNICIPIO}).`,
        },
        geometry: u2.geometry,
      }),
    );
  }
  await escribirCopias("consells", JSON.stringify(turf.featureCollection(features)));
  console.log(`consells.geojson y consells.json: ${features.length} features`);

  // 5. Segre
  const segreDatos = await crudo(
    "overpass-segre.json",
    () => overpass(Q_SEGRE),
    (j) => {
      if (!Array.isArray(j.elements) || j.elements.length === 0) throw new Error("Overpass Segre vacío");
    },
  );
  const lineas = [];
  for (const e of segreDatos.elements) {
    if (e.type === "way" && e.geometry) lineas.push(e.geometry.map((p) => [p.lon, p.lat]));
  }
  const recortadas = [];
  for (const l of lineas) {
    if (l.length < 2) continue;
    const f = turf.bboxClip(turf.lineString(l), CAJA);
    if (f.geometry.coordinates.length >= 2) recortadas.push(f.geometry.coordinates);
  }
  if (recortadas.length === 0) throw new Error("Segre: no quedan tramos dentro de la caja");
  const segre = turf.featureCollection([
    redondearFeature({
      type: "Feature",
      properties: {
        nombre: "Riu Segre",
        aproximado: false,
        fuente: "OpenStreetMap (© OpenStreetMap contributors, ODbL): vías waterway=river name~Segre (Overpass), recortadas a la caja de la ciudad",
      },
      geometry: { type: "MultiLineString", coordinates: recortadas },
    }),
  ]);
  await escribirCopias("segre", JSON.stringify(segre));
  console.log(`segre.geojson y segre.json: ${recortadas.length} tramos`);
}

await mkdir(SALIDA, { recursive: true });
main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exitCode = 1;
});
