// Genera docs/datos/mapa/calles.json: calles, parques y plazas reales de Lleida desde OpenStreetMap,
// para dibujarlas en el juego sin conexión y para que los vecinos caminen por ellas.
//
// Uso:   node scripts/mapa/calles.mjs          -> usa los crudos de scripts/mapa/crudo/calles/ si existen
//        node scripts/mapa/calles.mjs --red    -> vuelve a descargar los crudos de Overpass
//
// Método:
//  1. Ámbito: caja que envuelve los consells urbanos (todos menos Z13, L'Horta) de
//     docs/datos/mapa/consells.geojson, con un margen de 300 m.
//  2. Overpass, dentro del ámbito: vías highway de los tipos viarios de TIPOS; parques
//     (leisure=park, landuse=grass|recreation_ground, ways y relaciones cerradas); plazas
//     «Plaça …» (place=square, o highway=pedestrian con area=yes).
//  3. Calles: "z" es el consell que contiene el punto medio de la vía (null si ninguno o si
//     cae en Z13). Parques: anillo exterior, recortado al ámbito. Plazas: centroide OSM.
//  4. Simplificación Douglas-Peucker (turf.simplify), coordenadas a 5 decimales, JSON sin
//     sangría. Si el archivo no queda por debajo de 1,5 MB se prueba, en orden, quitando las
//     calles sin nombre de tipo unclassified/residential y subiendo la tolerancia.
//
// Licencia de los datos: © OpenStreetMap contributors, ODbL 1.0.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as turf from "@turf/turf";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const CRUDO = path.join(RAIZ, "scripts", "mapa", "crudo", "calles");
const CONSELLS = path.join(RAIZ, "docs", "datos", "mapa", "consells.geojson");
const SALIDA = path.join(RAIZ, "docs", "datos", "mapa", "calles.json");

const UA = "lleida-viva-hackathon";
const RED = process.argv.includes("--red");
const MARGEN_KM = 0.3;
const LIMITE_BYTES = 1500000; // «menos de 1,5 MB»
const TIPOS = ["trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "pedestrian"];
const TIPOS_RECORTABLES = ["unclassified", "residential"]; // se quitan si no tienen nombre y hace falta
const ZONAS_CON_CALLES = ["Z01", "Z02", "Z03", "Z04", "Z05", "Z06", "Z07", "Z08", "Z09", "Z10", "Z11", "Z12", "Z14", "Z15"];
// Intentos de simplificación, en orden. El primero que quede por debajo del límite gana.
const INTENTOS = [
  { tol: 0.00003, quitarSinNombre: false },
  { tol: 0.00003, quitarSinNombre: true },
  { tol: 0.00005, quitarSinNombre: true },
  { tol: 0.00008, quitarSinNombre: true },
  { tol: 0.00012, quitarSinNombre: true },
];

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r5 = (v) => Math.round(v * 1e5) / 1e5;
const igual = (p, q) => p[0] === q[0] && p[1] === q[1];

// ---------- Descarga y caché ----------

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
    signal: AbortSignal.timeout(320000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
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

const validarElementos = (nombre) => (j) => {
  if (!Array.isArray(j.elements) || j.elements.length === 0) throw new Error(`Overpass ${nombre} vacío`);
};

// ---------- Ámbito y consultas ----------

async function ambito() {
  const g = JSON.parse(await readFile(CONSELLS, "utf8"));
  const urbanos = g.features.filter((f) => f.properties.zona !== "Z13");
  if (urbanos.length !== 14) throw new Error(`consells.geojson: ${urbanos.length} zonas urbanas, se esperaban 14`);
  const caja = turf.bbox(turf.featureCollection(urbanos));
  const ext = turf.bbox(turf.buffer(turf.bboxPolygon(caja), MARGEN_KM, { units: "kilometers" }));
  // Redondeo hacia fuera a 5 decimales: la caja nunca se encoge.
  return [
    Math.floor(ext[0] * 1e5) / 1e5,
    Math.floor(ext[1] * 1e5) / 1e5,
    Math.ceil(ext[2] * 1e5) / 1e5,
    Math.ceil(ext[3] * 1e5) / 1e5,
  ];
}

// Overpass pide la caja como (sur,oeste,norte,este).
function consultas(bbox) {
  const b = `${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]}`;
  return {
    calles: `[out:json][timeout:300];way["highway"~"^(${TIPOS.join("|")})$"](${b});out geom tags;`,
    parques:
      `[out:json][timeout:300];(` +
      `way["leisure"="park"](${b});way["landuse"~"^(grass|recreation_ground)$"](${b});` +
      `relation["leisure"="park"](${b});relation["landuse"~"^(grass|recreation_ground)$"](${b});` +
      `);out geom tags;`,
    plazas:
      `[out:json][timeout:300];(` +
      `node["place"="square"]["name"~"^Plaça"](${b});way["place"="square"]["name"~"^Plaça"](${b});` +
      `relation["place"="square"]["name"~"^Plaça"](${b});` +
      `way["highway"="pedestrian"]["area"="yes"]["name"~"^Plaça"](${b});` +
      `relation["highway"="pedestrian"]["area"="yes"]["name"~"^Plaça"](${b});` +
      `);out center tags;`,
  };
}

// ---------- Procesado ----------

async function cargarZonas() {
  const g = JSON.parse(await readFile(CONSELLS, "utf8"));
  return g.features.map((f) => ({ id: f.properties.zona, f }));
}

function zonaDe(punto, zonas) {
  for (const z of zonas) {
    if (z.id === "Z13") continue;
    if (turf.booleanPointInPolygon(punto, z.f)) return z.id;
  }
  return null;
}

// Tramos de la línea dentro de la caja (turf.bboxClip parte la línea donde sale y vuelve a entrar).
function partesEnAmbito(linea, bbox) {
  const r = turf.bboxClip(linea, bbox);
  const lineas = r.geometry.type === "MultiLineString" ? r.geometry.coordinates : [r.geometry.coordinates];
  return lineas.filter((l) => l.length >= 2).map((l) => turf.lineString(l));
}

function prepararCalles(datos, zonas, bbox) {
  const out = [];
  for (const e of datos.elements) {
    if (e.type !== "way" || !e.geometry || e.geometry.length < 2) continue;
    const linea = turf.lineString(e.geometry.map((p) => [p.lon, p.lat]));
    // El consell se decide con el punto medio de la vía completa, antes de recortarla.
    const mitad = turf.along(linea, turf.length(linea, { units: "kilometers" }) / 2, { units: "kilometers" });
    const tags = e.tags || {};
    out.push({ t: tags.highway, n: tags.name, z: zonaDe(mitad, zonas), partes: partesEnAmbito(linea, bbox) });
  }
  return out;
}

// Une segmentos de anillos de una relación multipolígono en anillos cerrados.
function anillos(segmentos) {
  const pendientes = segmentos.map((s) => s.slice());
  const out = [];
  while (pendientes.length) {
    const cadena = pendientes.shift();
    let progreso = true;
    while (!igual(cadena[0], cadena[cadena.length - 1]) && progreso) {
      progreso = false;
      const fin = cadena[cadena.length - 1];
      for (let i = 0; i < pendientes.length; i++) {
        const s = pendientes[i];
        if (igual(s[0], fin)) cadena.push(...s.slice(1));
        else if (igual(s[s.length - 1], fin)) cadena.push(...s.slice(0, -1).reverse());
        else continue;
        pendientes.splice(i, 1);
        progreso = true;
        break;
      }
    }
    if (cadena.length >= 4 && igual(cadena[0], cadena[cadena.length - 1])) out.push(cadena);
  }
  return out;
}

function anillosExteriores(e) {
  if (e.type === "way") {
    if (!e.geometry || e.geometry.length < 4) return [];
    const c = e.geometry.map((p) => [p.lon, p.lat]);
    return igual(c[0], c[c.length - 1]) ? [c] : []; // solo ways cerradas
  }
  const segmentos = (e.members || [])
    .filter((m) => m.type === "way" && m.role === "outer" && m.geometry && m.geometry.length >= 2)
    .map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  return anillos(segmentos);
}

function prepararParques(datos, caja) {
  const out = [];
  let fallos = 0;
  for (const e of datos.elements) {
    const n = (e.tags || {}).name;
    for (const ring of anillosExteriores(e)) {
      let recorte;
      try {
        recorte = turf.intersect(turf.featureCollection([turf.polygon([ring]), caja]));
      } catch {
        fallos++;
        continue;
      }
      if (!recorte) continue;
      for (const pol of turf.flatten(recorte).features) out.push({ n, f: pol });
    }
  }
  if (fallos) console.warn(`Parques: ${fallos} anillos no válidos descartados`);
  return out;
}

function prepararPlazas(datos, bbox) {
  const out = [];
  for (const e of datos.elements) {
    const n = (e.tags || {}).name;
    const lon = e.type === "node" ? e.lon : e.center && e.center.lon;
    const lat = e.type === "node" ? e.lat : e.center && e.center.lat;
    if (!n || lon == null || lat == null) continue;
    if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) continue;
    // Misma plaza como nodo y como área: se queda una si el nombre coincide a menos de 50 m.
    const dup = out.some((p) => p.n === n && turf.distance([p.c[0], p.c[1]], [lon, lat], { units: "meters" }) < 50);
    if (!dup) out.push({ n, c: [r5(lon), r5(lat)] });
  }
  return out;
}

// Redondea a 5 decimales, fija las coordenadas dentro de la caja y quita repetidos consecutivos.
function limpiar(coords, bbox) {
  const out = [];
  for (const p of coords) {
    const q = [
      Math.min(bbox[2], Math.max(bbox[0], r5(p[0]))),
      Math.min(bbox[3], Math.max(bbox[1], r5(p[1]))),
    ];
    if (!out.length || !igual(out[out.length - 1], q)) out.push(q);
  }
  return out;
}

function construir(calles, parques, plazas, intento, bbox) {
  const salidaCalles = [];
  for (const c of calles) {
    if (intento.quitarSinNombre && !c.n && TIPOS_RECORTABLES.includes(c.t)) continue;
    for (const parte of c.partes) {
      const s = turf.simplify(parte, { tolerance: intento.tol, highQuality: true, mutate: false });
      const coords = limpiar(s.geometry.coordinates, bbox);
      if (coords.length < 2) continue;
      const o = { t: c.t };
      if (c.n) o.n = c.n;
      o.z = c.z;
      o.c = coords;
      salidaCalles.push(o);
    }
  }
  const salidaParques = [];
  for (const p of parques) {
    const s = turf.simplify(p.f, { tolerance: intento.tol, highQuality: true, mutate: false });
    const ring = limpiar(s.geometry.coordinates[0], bbox);
    if (ring.length < 4) continue;
    const o = {};
    if (p.n) o.n = p.n;
    o.c = ring;
    salidaParques.push(o);
  }
  return { calles: salidaCalles, parques: salidaParques, plazas };
}

// ---------- Comprobaciones ----------

function comprobar(salida, bytes, bbox) {
  const fallos = [];
  const dentro = (p) => p[0] >= bbox[0] && p[0] <= bbox[2] && p[1] >= bbox[1] && p[1] <= bbox[3];
  if (bytes >= LIMITE_BYTES) fallos.push(`tamaño ${bytes} B >= 1,5 MB`);
  if (salida.calles.length < 500) fallos.push(`solo ${salida.calles.length} calles (<500)`);
  const tValidos = new Set(TIPOS);
  for (const c of salida.calles) {
    if (!tValidos.has(c.t)) fallos.push(`tipo no válido: ${c.t}`);
    if (c.c.filter(dentro).length < 2) fallos.push(`calle con menos de 2 puntos en el ámbito: ${c.n || "(sin nombre)"}`);
  }
  if (salida.parques.length < 10) fallos.push(`solo ${salida.parques.length} parques (<10)`);
  for (const z of ZONAS_CON_CALLES) {
    const k = salida.calles.filter((c) => c.z === z).length;
    if (k < 10) fallos.push(`${z}: solo ${k} calles con z (<10)`);
  }
  return fallos;
}

// ---------- Principal ----------

async function main() {
  const bbox = await ambito();
  const Q = consultas(bbox);
  const rutaConsulta = path.join(CRUDO, "consulta.json");

  let fecha = new Date().toISOString().slice(0, 10);
  if (!RED && existsSync(rutaConsulta)) {
    const previa = JSON.parse(await readFile(rutaConsulta, "utf8"));
    if (JSON.stringify(previa.bbox) !== JSON.stringify(bbox)) {
      throw new Error("Los crudos de crudo/calles/ son de otro ámbito (consells.geojson ha cambiado): ejecuta con --red");
    }
    fecha = previa.fecha;
  }
  console.log(`Ámbito: [${bbox.join(", ")}] (consulta del ${fecha})`);

  const datosCalles = await crudo("overpass-calles.json", () => overpass(Q.calles), validarElementos("calles"));
  const datosParques = await crudo("overpass-parques.json", () => overpass(Q.parques), validarElementos("parques"));
  const datosPlazas = await crudo("overpass-plazas.json", () => overpass(Q.plazas), validarElementos("plazas"));
  if (RED || !existsSync(rutaConsulta)) {
    await mkdir(CRUDO, { recursive: true });
    await writeFile(rutaConsulta, JSON.stringify({ fecha, bbox, consultas: Q }, null, 2) + "\n", "utf8");
  }

  const zonas = await cargarZonas();
  const callesPrep = prepararCalles(datosCalles, zonas, bbox);
  const parquesPrep = prepararParques(datosParques, turf.bboxPolygon(bbox));
  const plazas = prepararPlazas(datosPlazas, bbox);
  console.log(`OSM: ${callesPrep.length} vías, ${parquesPrep.length} parques (anillos recortados), ${plazas.length} plazas`);

  let salida, texto, bytes, usado;
  for (const intento of INTENTOS) {
    const parte = construir(callesPrep, parquesPrep, plazas, intento, bbox);
    salida = {
      _fuente: `OpenStreetMap vía Overpass, consulta del ${fecha}`,
      _licencia: "© OpenStreetMap contributors, ODbL 1.0",
      bbox,
      ...parte,
    };
    texto = JSON.stringify(salida);
    bytes = Buffer.byteLength(texto, "utf8");
    usado = intento;
    console.log(`Intento tol=${intento.tol} sinNombreRecortable=${intento.quitarSinNombre}: ${bytes} B`);
    if (bytes < LIMITE_BYTES) break;
  }

  const fallos = comprobar(salida, bytes, bbox);
  for (const z of ZONAS_CON_CALLES) {
    console.log(`  ${z}: ${salida.calles.filter((c) => c.z === z).length} calles`);
  }
  console.log(
    `Calles: ${salida.calles.length} (sin z: ${salida.calles.filter((c) => c.z === null).length}), ` +
      `parques: ${salida.parques.length}, plazas: ${salida.plazas.length}, tamaño: ${bytes} B ` +
      `(tol=${usado.tol}, sinNombreRecortable=${usado.quitarSinNombre})`,
  );
  if (fallos.length) {
    throw new Error(`No cumple la aceptación:\n  - ${fallos.slice(0, 20).join("\n  - ")}`);
  }

  await writeFile(SALIDA, texto, "utf8");
  console.log(`calles.json escrito: ${SALIDA}`);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exitCode = 1;
});
