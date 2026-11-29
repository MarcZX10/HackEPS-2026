// Red de calles de Lleida: grafo navegable para peatones y coches.
// Lógica pura: sin React, sin DOM y sin Math.random. Las calles llegan como parámetro
// (docs/datos/mapa/calles.json) y la misma entrada da siempre el mismo grafo.

/** Metros en un plano local (x hacia el este, y hacia el norte) respecto al origen del grafo. */
export type XY = [number, number];

/** Arista hacia el nodo `a` (id), de longitud `m` en metros, por una vía de tipo `tipo`. */
export interface Arista {
  a: number;
  m: number;
  tipo: string;
}

export interface Nodo {
  /** Igual a su posición en `Grafo.nodos`. */
  id: number;
  /** [lon, lat] del vértice que dio origen al nodo. */
  p: [number, number];
  /** Posición en metros respecto a `Grafo.origen`. */
  xy: XY;
  vecinos: Arista[];
  /** Zona (consell de barri) o null. */
  zona: string | null;
}

export interface Grafo {
  nodos: Nodo[];
  /** Ids de nodo agrupados por zona. */
  porZona: Map<string, number[]>;
  /** Origen [lon, lat] de la proyección local. */
  origen: [number, number];
}

/** Calle en el formato de docs/datos/mapa/calles.json. */
export interface CalleEntrada {
  t: string;
  z: string | null;
  c: [number, number][];
}

/** [lon, lat] */
export type Punto = [number, number];

/** Formato de docs/datos/mapa/calles.json: t = tipo de vía, z = consell de barri (Z01..Z15) o null. */
export type Calle = { t: string; n?: string; z: string | null; c: Punto[] };

const METROS_GRADO_LON = 111320;
const METROS_GRADO_LAT = 110540;
const FUSION_DEFECTO = 6; // m
const LADO_CELDA_BUSQUEDA = 100; // m: tamaño de celda del índice de nodoMasCercano
const ANILLOS_MAX_INDICE = 200; // por encima, nodoMasCercano recorre todos los nodos

/**
 * Proyección equirectangular local: x = (lon - lon0) · cos(lat0) · 111320, y = (lat - lat0) · 110540.
 * Devuelve metros respecto a `origen`.
 */
export function aMetros(origen: [number, number], p: [number, number]): XY {
  const cos = Math.cos((origen[1] * Math.PI) / 180);
  return [(p[0] - origen[0]) * cos * METROS_GRADO_LON, (p[1] - origen[1]) * METROS_GRADO_LAT];
}

/** Inversa de `aMetros`. */
export function aLonLat(origen: [number, number], xy: XY): [number, number] {
  const cos = Math.cos((origen[1] * Math.PI) / 180);
  return [origen[0] + xy[0] / (cos * METROS_GRADO_LON), origen[1] + xy[1] / METROS_GRADO_LAT];
}

function distancia(a: XY, b: XY): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

/** Centro de la caja que envuelve todos los puntos. Es el origen de la proyección. */
function centroCaja(calles: CalleEntrada[]): [number, number] {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const calle of calles) {
    for (const [lon, lat] of calle.c) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }
  if (minLon === Infinity) return [0, 0];
  return [(minLon + maxLon) / 2, (minLat + maxLat) / 2];
}

/**
 * Clave numérica de una celda de rejilla (cx, cy), válida para |cx|, |cy| < 32768.
 * Las claves de texto («x,y») obligaban a crear una cadena por consulta: con números, construir el
 * grafo y buscar vecinos es varias veces más rápido.
 */
export function claveCeldaNum(cx: number, cy: number): number {
  return (cx + 0x8000) * 0x10000 + (cy + 0x8000);
}

/** Índice numérico de cada tipo de calle (para claves de arista sin cadenas). */
const INDICE_TIPO = new Map<string, number>();
function indiceTipo(tipo: string): number {
  let i = INDICE_TIPO.get(tipo);
  if (i === undefined) INDICE_TIPO.set(tipo, (i = INDICE_TIPO.size));
  return i;
}

function anadirArista(mapa: Map<number, Arista>, a: number, m: number, tipo: string): void {
  // Una arista por (destino, tipo): si dos calles del mismo tipo unen los mismos nodos, vale la más corta.
  const clave = a * 64 + indiceTipo(tipo);
  const previa = mapa.get(clave);
  if (previa === undefined || m < previa.m) mapa.set(clave, { a, m, tipo });
}

/**
 * Construye el grafo de calles. Cada vértice es un nodo; los vértices a `fusionMetros` o menos
 * se funden en uno (defecto 6 m). Las aristas son bidireccionales, con la longitud en metros y el
 * tipo de la calle. El origen de la proyección es el centro de la caja de datos.
 * La zona de un nodo es la primera zona no nula entre las calles que lo usan.
 * Quita los nodos sin aristas y renumera los ids de 0 a n-1.
 */
export function crearGrafo(calles: CalleEntrada[], opciones: { fusionMetros?: number } = {}): Grafo {
  const fusion = Math.max(0, opciones.fusionMetros ?? FUSION_DEFECTO);
  const origen = centroCaja(calles);
  // Con celdas de tamaño `fusion`, todo vértice a menos de `fusion` cae en las 9 celdas vecinas.
  const celda = fusion > 0 ? fusion : 1;

  const posLonLat: [number, number][] = [];
  const xys: XY[] = [];
  const zonas: (string | null)[] = [];
  const adyacencia: Map<number, Arista>[] = [];
  const porCelda = new Map<number, number[]>();

  // Devuelve el nodo que representa al vértice `p`: el más cercano a menos de `fusion`, o uno nuevo.
  function nodoPara(p: [number, number]): number {
    const xy = aMetros(origen, p);
    const cx = Math.floor(xy[0] / celda);
    const cy = Math.floor(xy[1] / celda);
    let mejor = -1;
    let mejorDist = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const ids = porCelda.get(claveCeldaNum(cx + dx, cy + dy));
        if (ids === undefined) continue;
        for (const id of ids) {
          const d = distancia(xy, xys[id]);
          if (d <= fusion && d < mejorDist) {
            mejor = id;
            mejorDist = d;
          }
        }
      }
    }
    if (mejor >= 0) return mejor;

    const id = xys.length;
    xys.push(xy);
    posLonLat.push(p);
    zonas.push(null);
    adyacencia.push(new Map());
    const clave = claveCeldaNum(cx, cy);
    const lista = porCelda.get(clave);
    if (lista === undefined) porCelda.set(clave, [id]);
    else lista.push(id);
    return id;
  }

  for (const calle of calles) {
    const ids = calle.c.map((p) => nodoPara(p));
    for (const id of ids) {
      if (zonas[id] === null && calle.z !== null) zonas[id] = calle.z;
    }
    for (let i = 0; i + 1 < ids.length; i++) {
      const a = ids[i];
      const b = ids[i + 1];
      if (a === b) continue; // dos vértices fundidos en uno: tramo de longitud 0
      const m = distancia(xys[a], xys[b]);
      anadirArista(adyacencia[a], b, m, calle.t);
      anadirArista(adyacencia[b], a, m, calle.t);
    }
  }

  // Quitar aislados y renumerar.
  const nuevoId = new Int32Array(xys.length).fill(-1);
  const nodos: Nodo[] = [];
  for (let viejo = 0; viejo < xys.length; viejo++) {
    if (adyacencia[viejo].size === 0) continue;
    nuevoId[viejo] = nodos.length;
    nodos.push({ id: nodos.length, p: posLonLat[viejo], xy: xys[viejo], vecinos: [], zona: zonas[viejo] });
  }
  for (let viejo = 0; viejo < xys.length; viejo++) {
    const id = nuevoId[viejo];
    if (id < 0) continue;
    const nodo = nodos[id];
    for (const arista of adyacencia[viejo].values()) {
      // Un vecino de un nodo con aristas también tiene aristas, así que su id nuevo existe.
      nodo.vecinos.push({ a: nuevoId[arista.a], m: arista.m, tipo: arista.tipo });
    }
  }

  const porZona = new Map<string, number[]>();
  for (const nodo of nodos) {
    if (nodo.zona === null) continue;
    const lista = porZona.get(nodo.zona);
    if (lista) lista.push(nodo.id);
    else porZona.set(nodo.zona, [nodo.id]);
  }

  return { nodos, porZona, origen };
}

// ---------- Búsqueda del nodo más cercano ----------

interface IndiceEspacial {
  porCelda: Map<number, number[]>;
  minCx: number;
  maxCx: number;
  minCy: number;
  maxCy: number;
}

// Índice perezoso por grafo, fuera del objeto Grafo para no cambiar su forma.
const indices = new WeakMap<Grafo, IndiceEspacial>();

function indiceDe(g: Grafo): IndiceEspacial {
  const previo = indices.get(g);
  if (previo) return previo;
  const porCelda = new Map<number, number[]>();
  let minCx = Infinity;
  let maxCx = -Infinity;
  let minCy = Infinity;
  let maxCy = -Infinity;
  for (const nodo of g.nodos) {
    const cx = Math.floor(nodo.xy[0] / LADO_CELDA_BUSQUEDA);
    const cy = Math.floor(nodo.xy[1] / LADO_CELDA_BUSQUEDA);
    if (cx < minCx) minCx = cx;
    if (cx > maxCx) maxCx = cx;
    if (cy < minCy) minCy = cy;
    if (cy > maxCy) maxCy = cy;
    const clave = claveCeldaNum(cx, cy);
    const lista = porCelda.get(clave);
    if (lista) lista.push(nodo.id);
    else porCelda.set(clave, [nodo.id]);
  }
  const indice = { porCelda, minCx, maxCx, minCy, maxCy };
  indices.set(g, indice);
  return indice;
}

/** Recorre solo las celdas del anillo de Chebyshev de radio `r` alrededor de (cx, cy). */
function visitarAnillo(cx: number, cy: number, r: number, visita: (x: number, y: number) => void): void {
  if (r === 0) {
    visita(cx, cy);
    return;
  }
  for (let d = -r; d <= r; d++) {
    visita(cx + d, cy - r);
    visita(cx + d, cy + r);
  }
  for (let d = -r + 1; d <= r - 1; d++) {
    visita(cx - r, cy + d);
    visita(cx + r, cy + d);
  }
}

function masCercanoLineal(g: Grafo, q: XY, filtro?: (n: Nodo) => boolean): number {
  let mejor = -1;
  let mejorDist = Infinity;
  for (const nodo of g.nodos) {
    if (filtro && !filtro(nodo)) continue;
    const d = distancia(q, nodo.xy);
    if (d < mejorDist) {
      mejor = nodo.id;
      mejorDist = d;
    }
  }
  return mejor;
}

/**
 * Id del nodo más cercano a `p` ([lon, lat]), entre los que cumplen `filtro`.
 * Devuelve -1 si el grafo está vacío o el filtro no deja ninguno.
 */
export function nodoMasCercano(g: Grafo, p: [number, number], filtro?: (n: Nodo) => boolean): number {
  if (g.nodos.length === 0) return -1;
  const q = aMetros(g.origen, p);
  const indice = indiceDe(g);
  const cx = Math.floor(q[0] / LADO_CELDA_BUSQUEDA);
  const cy = Math.floor(q[1] / LADO_CELDA_BUSQUEDA);
  const rMax = Math.max(cx - indice.minCx, indice.maxCx - cx, cy - indice.minCy, indice.maxCy - cy, 0);
  if (rMax > ANILLOS_MAX_INDICE) return masCercanoLineal(g, q, filtro);

  let mejor = -1;
  let mejorDist = Infinity;
  for (let r = 0; r <= rMax; r++) {
    visitarAnillo(cx, cy, r, (x, y) => {
      const ids = indice.porCelda.get(claveCeldaNum(x, y));
      if (ids === undefined) return;
      for (const id of ids) {
        const nodo = g.nodos[id];
        if (filtro && !filtro(nodo)) continue;
        const d = distancia(q, nodo.xy);
        if (d < mejorDist) {
          mejor = id;
          mejorDist = d;
        }
      }
    });
    // Las celdas de los anillos siguientes están a al menos r · celda metros de q.
    if (mejor >= 0 && mejorDist <= r * LADO_CELDA_BUSQUEDA) break;
  }
  return mejor;
}

// ---------- Ruta más corta (A*) ----------

/** Cola de prioridad binaria mínima: clave numérica → valor entero. */
class ColaBinaria {
  private claves: number[] = [];
  private valores: number[] = [];

  get tamano(): number {
    return this.claves.length;
  }

  meter(clave: number, valor: number): void {
    const c = this.claves;
    const v = this.valores;
    let i = c.length;
    c.push(clave);
    v.push(valor);
    while (i > 0) {
      const padre = (i - 1) >> 1;
      if (c[padre] <= clave) break;
      c[i] = c[padre];
      v[i] = v[padre];
      i = padre;
    }
    c[i] = clave;
    v[i] = valor;
  }

  /** Quita y devuelve el valor de clave mínima. Devuelve -1 si está vacía. */
  sacar(): number {
    const c = this.claves;
    const v = this.valores;
    const n = c.length - 1;
    if (n < 0) return -1;
    const superior = v[0];
    const ultimaClave = c[n];
    const ultimoValor = v[n];
    c.length = n;
    v.length = n;
    if (n === 0) return superior;
    let i = 0;
    for (;;) {
      const izq = 2 * i + 1;
      if (izq >= n) break;
      const der = izq + 1;
      const hijo = der < n && c[der] < c[izq] ? der : izq;
      if (c[hijo] >= ultimaClave) break;
      c[i] = c[hijo];
      v[i] = v[hijo];
      i = hijo;
    }
    c[i] = ultimaClave;
    v[i] = ultimoValor;
    return superior;
  }
}

function esIdValido(id: number, n: number): boolean {
  return Number.isInteger(id) && id >= 0 && id < n;
}

/**
 * Camino más corto entre dos nodos con A* (heurística: distancia en línea recta, en metros).
 * `permitir` filtra las aristas por tipo de vía (p. ej. solo trunk/primary/secondary/tertiary para coches).
 * `maxNodos` limita cuántos nodos se expanden: si se supera, devuelve null.
 * Devuelve los ids del camino, con origen y destino, o null si no hay camino.
 */
export function rutaMasCorta(
  g: Grafo,
  desde: number,
  hasta: number,
  opciones: { permitir?: (tipo: string) => boolean; maxNodos?: number } = {},
): number[] | null {
  const n = g.nodos.length;
  if (!esIdValido(desde, n) || !esIdValido(hasta, n)) return null;
  if (desde === hasta) return [desde];

  const permitir = opciones.permitir;
  const maxNodos = opciones.maxNodos ?? Infinity;
  const destino = g.nodos[hasta].xy;

  const coste = new Float64Array(n).fill(Infinity);
  const previo = new Int32Array(n).fill(-1);
  const cerrado = new Uint8Array(n);
  const cola = new ColaBinaria();

  coste[desde] = 0;
  cola.meter(distancia(g.nodos[desde].xy, destino), desde);
  let expandidos = 0;

  while (cola.tamano > 0) {
    const u = cola.sacar();
    if (cerrado[u]) continue; // entrada antigua de un nodo ya resuelto
    if (u === hasta) return reconstruir(previo, desde, hasta);
    cerrado[u] = 1;
    expandidos++;
    if (expandidos > maxNodos) return null;

    for (const arista of g.nodos[u].vecinos) {
      const v = arista.a;
      if (cerrado[v]) continue;
      if (permitir && !permitir(arista.tipo)) continue;
      const tentativo = coste[u] + arista.m;
      if (tentativo < coste[v]) {
        coste[v] = tentativo;
        previo[v] = u;
        cola.meter(tentativo + distancia(g.nodos[v].xy, destino), v);
      }
    }
  }
  return null;
}

function reconstruir(previo: Int32Array, desde: number, hasta: number): number[] {
  const camino = [hasta];
  let u = hasta;
  while (u !== desde) {
    u = previo[u];
    camino.push(u);
  }
  return camino.reverse();
}

// ---------- Componentes y polilíneas ----------

/** Ids del mayor componente conexo. Ignora el tipo de vía: el grafo es bidireccional. */
export function componentePrincipal(g: Grafo): Set<number> {
  const n = g.nodos.length;
  const visto = new Uint8Array(n);
  let mayor: number[] = [];
  for (let s = 0; s < n; s++) {
    if (visto[s]) continue;
    const componente: number[] = [];
    const pila = [s];
    visto[s] = 1;
    let u = pila.pop();
    while (u !== undefined) {
      componente.push(u);
      for (const arista of g.nodos[u].vecinos) {
        if (visto[arista.a]) continue;
        visto[arista.a] = 1;
        pila.push(arista.a);
      }
      u = pila.pop();
    }
    if (componente.length > mayor.length) mayor = componente;
  }
  return new Set(mayor);
}

/** Posiciones en metros de una lista de ids, en el mismo orden. */
export function rutaAPolilinea(g: Grafo, ids: number[]): XY[] {
  return ids.map((id) => [g.nodos[id].xy[0], g.nodos[id].xy[1]] as XY);
}
