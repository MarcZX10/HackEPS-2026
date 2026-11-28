# Mapa de Lleida: consells de barri

Polígonos aproximados de los 15 consells de barri (Z01–Z15 de [`../zonas.json`](../zonas.json)) y el curso del río Segre a su paso por la ciudad.

| Fichero | Contenido |
|---|---|
| `consells.geojson` | FeatureCollection WGS84 (lon, lat): 15 features Polygon/MultiPolygon, una por consell. Propiedades: `zona`, `consell`, `nombre`, `aproximado`, `fuente`. |
| `segre.geojson` | FeatureCollection con un MultiLineString: tramos del río Segre dentro de la caja de la ciudad. |

Todos los consells van con `"aproximado": true`. Son **áreas de influencia**, no límites oficiales de la Paeria.

## Fuentes

- **OpenStreetMap**, © OpenStreetMap contributors. Licencia **ODbL 1.0**. Atribución obligatoria: «© OpenStreetMap contributors». <https://www.openstreetmap.org/copyright>
  - Barrios (nodos `place=neighbourhood`, nombres exactos en OSM) y polígonos de bloques: consulta Overpass a <https://overpass-api.de/api/interpreter> (el fichero crudo está en `scripts/mapa/crudo/overpass-barrios.json`).
  - Municipio de Lleida: relación OSM **346345** (admin_level 8), vía Nominatim: <https://nominatim.openstreetmap.org/lookup?osm_ids=R346345&format=jsonv2&polygon_geojson=1>. Crudo: `scripts/mapa/crudo/nominatim-municipio.json`.
  - Llívia: nodo OSM **634135322** (`place=hamlet`), vía Nominatim. Crudo: `scripts/mapa/crudo/nominatim-llivia.json`.
  - L'Horta: elementos OSM con nombre «ZER L'Horta de Lleida» dentro del municipio, vía Nominatim. Crudo: `scripts/mapa/crudo/nominatim-zer-lhorta.json`.
  - Curso del Segre: vías OSM `waterway=river` con nombre que contiene «Segre», vía Overpass. Crudo: `scripts/mapa/crudo/overpass-segre.json`.
- **Paeria (Ajuntament de Lleida)**: zonas y nombres de los 15 consells, ya en `../zonas.json` (<https://participacio.paeria.cat/consells/>). No se han usado geometrías de la Paeria.

### Datos abiertos de la Paeria que se revisaron y no se usaron

- Catálogo de datos abiertos: <https://aplicacionsweb.paeria.es/eOpenDataPublicWeb/>. Licencia de uso: <https://www.paeria.cat/opendata/ca/condicionsus.asp>.
- Existe el fichero **«COORDENADES PER A LA GEOLOCALITZACIÓ»** (todas las direcciones del término municipal, con columnas BARRI, SECCIÓ y **CONSELL**), licencia «Reconeixement». Su enlace de descarga, `CSV/coordenades_geolocalitzacio/coordenades_geolocalitzacio.csv`, devolvió **404** en las pruebas del 28/11/2026. Si vuelve a estar disponible, sería la fuente oficial para delimitar los consells: en vez de semillas de OSM, se usarían las direcciones con su CONSELL.
- No hay en el catálogo un conjunto de límites de barrios o consells con geometría.

## Método

1. **Municipio.** Polígono de la relación OSM 346345, tal como lo devuelve Nominatim (595 vértices).
2. **Semillas por consell.**
   - Z01–Z12 y Z15: los barrios de OSM que el consell engloba (tabla `MAPEO` en `../../../scripts/mapa/generar.mjs`). Por ejemplo, Z06 = Ciutat Jardí, Camp d'Esports y Joc de la Bola.
   - Z13 (L'Horta): OSM no tiene un nodo «l'Horta» dentro del municipio (los que devuelve Nominatim están en otros términos: Artesa de Lleida, la Colònia Alcanís). Se usa el nombre oficial de la zona rural, **«ZER L'Horta de Lleida»**, que OSM asigna a escuelas dentro del municipio. Se toma la más alejada del Centre Històric: **«Escola Antoni Bergós - ZER L'Horta de Lleida»** (way OSM 695939335, 41.5796, 0.5740). La búsqueda es por el nombre exacto con «L» mayúscula; la escuela «Escola Arrels - ZER l'Horta de Lleida» (este de la ciudad) queda fuera por esa diferencia de capitalización. Es un punto de la zona rural, no su centro.
   - Z14 (Llívia): nodo OSM de Llívia.
3. **Voronoi.** `d3-delaunay` sobre todas las semillas. Las celdas de cada consell se unen con `turf.union`.
4. **Recorte.** Cada consell se recorta a la caja de la ciudad (lon 0.5–0.75, lat 41.55–41.70) y al término municipal (`turf.intersect`). La caja es la que pide el juego; la parte del término municipal fuera de ella (sobre todo al oeste, lon < 0.5) no aparece.
5. **Simplificación.** `turf.simplify` con tolerancia 0.00005° y coordenadas a 5 decimales (≈1 m).
6. **Río.** Vías OSM del Segre recortadas a la misma caja con `turf.bboxClip`.

## Qué es aproximado

- **Todos los límites de consell.** Son celdas de Voronoi entre puntos de OSM, no límites administrativos. La frontera real entre consells puede estar desplazada cientos de metros, y en algunos casos más.
- Los barrios sin nombre de consell en `MAPEO` (por ejemplo Torres de Sanui, Xalets, Vila Montcada, la Magdalena) no se usan como semilla: su celda la reparte el Voronoi de los barrios vecinos.
- **L'Horta (Z13):** la semilla es una escuela de la zona rural, no un centro verificado. Su celda es la más extensa del oeste y llega al borde de la caja (lon 0.5).
- **Llívia (Z14):** la semilla es el nodo del pueblo; su celda puede ser grande y no reflejar el consell real.
- **Segre:** el trazado viene tal cual de OSM, sin revisión sobre ortofoto.

## Cómo regenerarlo

Desde la raíz del repositorio, con Node ≥ 22 y las dependencias instaladas (`npm install`):

```sh
node scripts/mapa/generar.mjs         # usa los crudos de scripts/mapa/crudo/ si existen
node scripts/mapa/generar.mjs --red   # vuelve a descargar los crudos de Overpass y Nominatim
```

- Overpass devuelve 502/429 con frecuencia. El script reintenta con espera exponencial y prueba tres espejos (`overpass-api.de`, `private.coffee`, `kumi.systems`).
- Nominatim se consulta a 1 petición por segundo, con User-Agent `lleida-viva-hackathon`.
- Si no hay crudo y la red falla, el script se detiene con error. No inventa coordenadas.

## Licencias

- Datos derivados de OSM: © OpenStreetMap contributors, **ODbL 1.0**. Hay que mantener la atribución y compartir las bases de datos derivadas bajo ODbL.
- `consells.geojson` y `segre.geojson` son bases derivadas de OSM. Si se publican, hay que indicarlo así en la web o en la app.

## Núcleo urbano y L'Horta

Los 14 consells urbanos se recortan a un núcleo urbano: la envolvente convexa de sus semillas con un margen de 600 m. L'Horta (Z13) es el resto del término municipal. Así el mapa no exagera los barrios de las afueras, aunque los límites siguen siendo **aproximados**. Los datos están en `consells.geojson`, y el componente lee la copia idéntica `consells.json` (lo mismo con `segre`). Si se regenera el mapa, hay que copiar los dos archivos.
