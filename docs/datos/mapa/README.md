# Datos del mapa: consells, calles y población

Estado: alineado con el código y los datos a 29/11/2026

Esta carpeta tiene los datos geográficos del mapa «Lleida, en vivo» (`src/componentes/MapaVivo.tsx`) y el reparto de población de los residentes (`src/motor/poblacion.ts`). Casi todo sale de OpenStreetMap. Los nombres de los consells vienen de [`../zonas.json`](../zonas.json).

Los límites son **aproximados**. Son áreas de influencia calculadas con puntos de OpenStreetMap, no límites oficiales de la Paeria.

## Archivos

| Fichero | Qué contiene | Lo escribe | Lo lee |
| --- | --- | --- | --- |
| `consells.geojson` | 15 polígonos, uno por consell (Z01–Z15). | `scripts/mapa/generar.mjs` | `scripts/mapa/vecindad.mjs` y `scripts/mapa/calles.mjs` (para el ámbito) |
| `consells.json` | Igual que `consells.geojson`. | Copia a mano: ningún script la escribe | `MapaVivo.tsx` (`consellsJson`) |
| `segre.geojson` | Curso del río Segre dentro de la caja de la ciudad (un MultiLineString). | `scripts/mapa/generar.mjs` | Nadie: es el origen de `segre.json` |
| `segre.json` | Igual que `segre.geojson`. | Copia a mano | `MapaVivo.tsx` (`segreJson`) |
| `calles.json` | Calles, parques y plazas de OpenStreetMap dentro del ámbito. | `scripts/mapa/calles.mjs` | `MapaVivo.tsx`, `src/lib/peatones.ts` (lugares y grafo), `scripts/medir-*.ts` |
| `vecindad.json` | Consells vecinos y centroide de cada consell. | `scripts/mapa/vecindad.mjs` | `src/motor/datos.ts` (`DATOS.vecindad`, que usa `vecinosDe`), `MapaVivo.tsx` (flechas y centroides) |
| `poblacion.json` | Peso de cada consell para repartir los 1.200 residentes. | `scripts/mapa/poblacion.mjs` | `src/motor/poblacion.ts` (`PESOS`) |

Los `.json` de consells y del río son copias de los `.geojson` con el mismo contenido. Ver [Cómo regenerarlo](#cómo-regenerarlo).

## Fuentes y licencia

- **OpenStreetMap**, © OpenStreetMap contributors, licencia **ODbL 1.0**. Hay que mantener la atribución «© OpenStreetMap contributors». Son derivadas de OSM: `consells.geojson`, `segre.geojson`, `calles.json`, `vecindad.json` y `poblacion.json`. Si se publican, hay que decirlo. <https://www.openstreetmap.org/copyright>
  - Barrios: nodos OSM con `place=neighbourhood`, `suburb` o `quarter`, por consulta Overpass. Crudo: `scripts/mapa/crudo/overpass-barrios.json`.
  - Municipio de Lleida: relación OSM **346345** (admin_level 8), vía Nominatim. Polígono de 595 vértices. Crudo: `scripts/mapa/crudo/nominatim-municipio.json`.
  - Llívia: nodo OSM **634135322** (`place=hamlet`), vía Nominatim. Crudo: `scripts/mapa/crudo/nominatim-llivia.json`.
  - L'Horta: elementos OSM llamados «ZER L'Horta de Lleida» dentro del municipio, vía Nominatim. Crudo: `scripts/mapa/crudo/nominatim-zer-lhorta.json`.
  - Río Segre: vías OSM `waterway=river` con nombre que contiene «Segre», por consulta Overpass. Crudo: `scripts/mapa/crudo/overpass-segre.json`.
  - Calles, parques y plazas: consulta Overpass del 28/11/2026 (campo `_fuente` de `calles.json`). Crudo: `scripts/mapa/crudo/calles/`.
- **Paeria (Ajuntament de Lleida)** y **Wikipedia en catalán**: nombres y lista de los 15 consells, en `../zonas.json` (campo `_fuente`: <https://participacio.paeria.cat/consells/> y <https://ca.wikipedia.org/wiki/Lleida>). No se usa ninguna geometría de la Paeria.

### Datos abiertos de la Paeria revisados y no usados

- Catálogo de datos abiertos: <https://aplicacionsweb.paeria.es/eOpenDataPublicWeb/>.
- Hay un fichero «COORDENADES PER A LA GEOLOCALITZACIÓ», con todas las direcciones del término municipal y las columnas BARRI, SECCIÓ y CONSELL. Licencia «Reconeixement». Su descarga (`CSV/coordenades_geolocalitzacio/coordenades_geolocalitzacio.csv`) dio **404** en la prueba del 28/11/2026. No se ha vuelto a probar. Si está disponible, sería la fuente oficial para delimitar los consells, en lugar de las semillas de OSM.
- El catálogo no tiene límites de barrios ni de consells con geometría.

## Consells (`consells.geojson`)

Método de `scripts/mapa/generar.mjs`:

1. **Municipio.** Polígono de la relación 346345.
2. **Semillas.** Cada consell recibe los nodos OSM de sus barrios, según la tabla `MAPEO` del script. Solo se usan nodos con nombre. Z13 y Z14 no tienen barrios en `MAPEO`:
   - **Z13 (L'Horta):** semilla de la zona rural. Se toma, entre los elementos OSM llamados «ZER L'Horta de Lleida» dentro del municipio, el más alejado del Centre Històric. Es la escuela **Antoni Bergós - ZER L'Horta de Lleida** (way OSM 695939335, 41,5796 N, 0,5740 E). Solo cuenta el nombre con «L» mayúscula: la escuela «Arrels - ZER l'Horta de Lleida», en el este, queda fuera.
   - **Z14 (Llívia):** nodo OSM 634135322.
3. **Voronoi.** `d3-delaunay` sobre todas las semillas. Las celdas de cada consell se unen con `turf.union`.
4. **Recorte.** Cada celda se recorta a la caja del juego (lon 0,5–0,75; lat 41,55–41,70) y al término municipal. La parte del término fuera de la caja no aparece.
5. **Núcleo urbano.** Los 14 consells urbanos se recortan a la envolvente convexa de sus semillas, con un margen de 600 m. Lo que queda del término municipal fuera de ese núcleo es L'Horta (Z13). Así las afueras no se exageran.
6. **Simplificación.** `turf.simplify` con tolerancia 0,00005° (unos 5 m) y coordenadas a 5 decimales (unos 1 m).

Propiedades de cada consell: `zona` (Z01–Z15), `consell` (1–15), `nombre` (de `zonas.json`), `aproximado` (siempre `true`) y `fuente` (texto con las semillas usadas). La geometría es `Polygon` en WGS84, en `[lon, lat]`.

Los barrios de OSM que no están en `MAPEO` (Torres de Sanui, Xalets, Vila Montcada, la Magdalena y otros) no son semilla. Su zona la reparte el Voronoi de las semillas vecinas.

## Río (`segre.geojson`)

`generar.mjs` coge las vías OSM del Segre, recorta cada una a la caja del juego (`turf.bboxClip`) y las junta en un único `MultiLineString`. Propiedades: `nombre` («Riu Segre»), `aproximado` (`false`) y `fuente`. El trazado es el de OSM, sin revisión sobre ortofoto.

## Calles, parques y plazas (`calles.json`)

Método de `scripts/mapa/calles.mjs`:

- **Ámbito.** La caja que envuelve los 14 consells urbanos, con 300 m de margen. Queda en `bbox` como `[minLon, minLat, maxLon, maxLat]`: `[0.59091, 41.59495, 0.67403, 41.65771]`.
- **Consultas Overpass** dentro del ámbito:
  - Vías `highway` de los tipos `trunk`, `primary`, `secondary`, `tertiary`, `unclassified`, `residential`, `living_street` y `pedestrian`.
  - Parques: `leisure=park` y `landuse=grass|recreation_ground`, en vías y relaciones. Solo sirven los anillos cerrados.
  - Plazas: nodos, vías y relaciones con `place=square` y nombre que empieza por «Plaça», y `highway=pedestrian` con `area=yes`.
- **Consell de cada vía (`z`).** Es el consell que contiene el punto medio de la vía completa, antes de recortarla. Nunca es Z13.
- **Recorte.** Una vía que sale de la caja se parte en tramos dentro de ella. Por eso `calles` tiene más elementos que vías hay en OSM.
- **Simplificación.** Douglas-Peucker con `turf.simplify` y coordenadas a 5 decimales. El script prueba niveles en orden hasta que el archivo ocupa menos de 1,5 MB: primero sin quitar nada; después quita las calles sin nombre de tipo `unclassified` o `residential`; después sube la tolerancia. Imprime el nivel que usó, pero el archivo no lo guarda.
- **Comprobaciones.** Al menos 500 calles, 10 parques y 10 calles con `z` por cada consell urbano. Si algo falla, el script no escribe.

Formato:

```json
{
  "_fuente": "OpenStreetMap vía Overpass, consulta del 2026-11-28",
  "_licencia": "© OpenStreetMap contributors, ODbL 1.0",
  "bbox": [0.59091, 41.59495, 0.67403, 41.65771],
  "calles": [{ "t": "primary", "z": null, "c": [[0.6737, 41.63869], [0.67118, 41.636]] }],
  "parques": [{ "n": "Jardins de Zoe Rosinach", "c": [[0.62566, 41.61005], [0.62644, 41.6096]] }],
  "plazas": [{ "n": "Plaça Catalunya", "c": [0.61927, 41.61223] }]
}
```

- `calles[].t`: tipo de vía de OSM. `calles[].n`: nombre, si lo tiene. `calles[].z`: consell o `null`. `calles[].c`: puntos `[lon, lat]`.
- `parques[]`: anillo exterior cerrado, recortado al ámbito. `n` es opcional.
- `plazas[]`: un punto (`c` es `[lon, lat]`), el centroide que da OSM.

Cifras de la versión actual: **3.616 tramos de calle**, de los tipos `residential` (1.744), `primary` (524), `pedestrian` (375), `secondary` (315), `tertiary` (261), `living_street` (195), `unclassified` (153) y `trunk` (49). **287 parques**, 47 con nombre. **79 plazas**. El archivo ocupa 449.350 bytes.

## Vecindad (`vecindad.json`)

Método de `scripts/mapa/vecindad.mjs`:

1. Cada consell se amplía 20 m por cada lado (`turf.buffer`).
2. Dos consells son vecinos si sus áreas ampliadas se cruzan (`turf.booleanIntersects`): es decir, si se tocan o están a menos de 40 m. La relación es simétrica y las listas van ordenadas.
3. Si un consell se queda sin vecinos, se enlaza con el más cercano por distancia entre centroides, y el script avisa por consola. En la versión actual no pasa.
4. Centroides en `[lon, lat]`, con 6 decimales (`turf.centroid`). Para Z13 se toma el punto de su anillo más cercano al centroide de la ciudad.

Formato: `_fuente`, `vecindad` (`{ "Z01": ["Z02", "Z07", …], … }`) y `centroides` (`{ "Z01": [0.624363, 41.616409], … }`).

El motor lo usa en `vecinosDe` (`src/motor/simulacion.ts`) para los desplazamientos de las sanciones (ver [motor.md](../../juego/motor.md), 6.3). El mapa lo usa para las flechas y para elegir los consells de destino de la calle.

## Población (`poblacion.json`)

Método de `scripts/mapa/poblacion.mjs`:

- No hay cifras públicas de población por consell de barri. El script usa los **metros de calle de cada consell**, de `calles.json`, con un peso por tipo de vía: `residential` y `living_street` 1, `pedestrian` 1,4, `unclassified` 0,5, `tertiary` 0,6, `secondary` 0,35 y `primary` 0,3. `trunk` no cuenta. Son los mismos pesos que `PESO_APARICION` en `src/lib/transeuntes.ts`, copiados en el script.

Formato: `_fuente` y `pesos` (`{ "Z01": 18233, … }`). No tiene Z13, porque L'Horta no tiene calles en los datos.

## Consells, calles, vecinos y peso de población

| Consell | Nombre (`zonas.json`) | Tramos de calle con `z` | Peso de población | Vecinos (`vecindad`) |
| --- | --- | ---: | ---: | ---: |
| Z01 | Centre Historic | 230 | 18.233 | 5 |
| Z02 | Noguerola, Rambla Ferran, Estacio-Segre | 198 | 14.337 | 5 |
| Z03 | Pardinyes | 286 | 22.141 | 8 |
| Z04 | Seca de Sant Pere | 118 | 10.524 | 4 |
| Z05 | Balafia | 239 | 17.227 | 5 |
| Z06 | Ciutat Jardi, Camp d'Esports, Joc de la Bola | 375 | 40.112 | 5 |
| Z07 | Instituts-Sant Ignasi, Templers-Escorxador | 192 | 11.456 | 5 |
| Z08 | Pius XII, Universitat, Zona Alta-Ricard Vinyes | 195 | 15.575 | 5 |
| Z09 | La Mariola, Turo de Gardeny | 118 | 8.816 | 4 |
| Z10 | Cappont | 375 | 25.413 | 5 |
| Z11 | La Bordeta | 261 | 28.544 | 5 |
| Z12 | Els Magraners | 390 | 29.154 | 3 |
| Z13 | L'Horta | 0 | — (sin residentes) | 10 |
| Z14 | Llivia | 45 | 6.170 | 3 |
| Z15 | Clot | 197 | 15.649 | 6 |

Hay 397 tramos sin consell (`z: null`), fuera de los 14 consells urbanos.

## Cómo regenerarlo

Desde la raíz del repositorio, con Node 22 o superior (`engines` de `package.json`) y las dependencias instaladas (`npm install`). Los scripts usan `@turf/turf` y `d3-delaunay`, que están en `devDependencies`.

```sh
node scripts/mapa/generar.mjs         # consells.geojson y segre.geojson, con los crudos de scripts/mapa/crudo/
node scripts/mapa/generar.mjs --red   # vuelve a descargar los crudos de Overpass y Nominatim
cp docs/datos/mapa/consells.geojson docs/datos/mapa/consells.json   # copia a mano: el mapa lee .json
cp docs/datos/mapa/segre.geojson docs/datos/mapa/segre.json         # idem
node scripts/mapa/calles.mjs          # calles.json, con los crudos de scripts/mapa/crudo/calles/
node scripts/mapa/calles.mjs --red    # vuelve a descargarlos de Overpass
node scripts/mapa/vecindad.mjs        # vecindad.json desde consells.geojson
node scripts/mapa/poblacion.mjs       # poblacion.json desde calles.json
```

Orden: `generar` → copiar los `.json` → `calles` → `vecindad` → `poblacion`. `poblacion` necesita `calles.json` ya regenerado.

- `calles.mjs` comprueba que la caja de los crudos coincida con la de `consells.geojson`. Si cambias los consells, hay que usar `--red` o el script se detiene.
- Con `--red` se sobrescriben los crudos, y el resultado puede cambiar si OSM ha cambiado.
- Overpass puede devolver errores HTTP. El script reintenta con espera creciente y prueba tres espejos (`overpass-api.de`, `private.coffee` y `kumi.systems`). Nominatim se consulta como máximo una vez por segundo, con el User-Agent `lleida-viva-hackathon`.
- Si no hay crudo y la red falla, el script se detiene con error. No inventa datos.

## Limitaciones

- **Todos los límites de consell** son celdas de Voronoi entre puntos de OSM, no límites administrativos. La frontera real puede estar desplazada cientos de metros, y en algún caso más.
- **L'Horta (Z13)**: la semilla es una escuela de la zona rural, no un centro verificado. Su celda llega al borde de la caja (lon 0,5). No tiene calles (ningún tramo lleva `z: Z13`) ni peso de población, así que no tiene residentes generados.
- **Llívia (Z14)**: la semilla es el nodo del pueblo. Su celda puede ser grande y no reflejar el consell real.
- **Calles y vecindad** heredan la aproximación de los consells. La `z` de cada vía es el Voronoi de ese consell.
- **Segre**: trazado de OSM sin revisión sobre ortofoto.
- **`poblacion.json`** reparte por metros de calle de vivienda. No es un padrón ni una estimación de habitantes por consell.
- **Copias a mano**: `consells.json` y `segre.json` no los escribe ningún script. Si se regeneran los `.geojson` y no se copian, el mapa sigue usando la versión anterior.
