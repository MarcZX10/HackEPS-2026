# Decisiones

Una fila por decisión. Cuando se cierre una, cambia el estado a **Decidida**, anota quién y cuándo y, si afecta a los datos, actualiza `datos/`.

## Abiertas

| # | Decisión | Opciones | Recomendación | Estado |
| --- | --- | --- | --- | --- |
| D1 | Proyecto base | Ver [propuesta.md](propuesta.md) y [juego/](juego/README.md) | **Lleida Viva**: simulación de vecinos con mapa de los 15 consells de barri (evolución de Plaça Viva) | Aplicada en el código, falta que el equipo la confirme |
| D2 | ¿La IA decide números? | (a) La IA sólo escribe y da voz · (b) La IA propone deltas acotados que el motor recorta | (a) para la demo; (b) como modo libre opcional (esquema `SituacionNueva` ya preparado) | (a) aplicada en el código, falta confirmar |
| D3 | Idioma del juego | Catalán · castellano · ambos | Ambos, con el catalán como principal | Abierta |
| D4 | Proveedor de IA en directo | Sólo API · API + modelo local · API + banco pregenerado | API + modo sin conexión generado por el motor | Aplicada (`src/ia/offline.ts`), falta confirmar |
| D5 | Situaciones de la demo | 2 de las 104 de [datos/situaciones.json](datos/situaciones.json) | Ver [juego/demo.md](juego/demo.md); una en Z01 (Centre Històric) y otra en otra zona | Abierta |
| D6 | Signo del indicador `ruido` en los datos | Un delta negativo significa menos ruido | Unificar; ver la incidencia I1 | Abierta |

## Preguntas para la organización y el equipo

| # | Pregunta | A quién |
| --- | --- | --- |
| Q1 | ¿La demo tiene que estar desplegada en línea o puede ser local? | Organización |
| Q2 | ¿Cómo es la wifi del recinto? ¿Hay que llevar 4G? | Organización |
| Q3 | ¿Habrá proyector o pantalla para el modo asamblea? | Organización |
| Q4 | ¿Presupuesto y clave de la API? Los precios son de una tabla del 3 de noviembre de 2026, sin verificar | Equipo |
| Q5 | ¿Experiencia del equipo con streaming, canvas y tiempo real? | Equipo |
| Q6 | ¿Texto vigente de las ordenanzas de Lleida y del Pacte per la Convivència i el Civisme? Sólo de fuentes oficiales | Equipo |

## Incidencias en los datos

| # | Dónde | Problema |
| --- | --- | --- |
| I1 | S12 opción A | Pone `ruido −3` para un escenario sin control, lo que choca con S05, donde `ruido −3` significa menos ruido. En el JSON se ha guardado como `+3` (más ruido), pendiente de confirmar |
| I2 | S06 opción C | El efecto sobre el coste no está cuantificado (pone «Coste −», es decir, ahorro). En el JSON se ha guardado como `coste: "ahorro"` |
| I3 | S01-B, S05-C, S10-C | Efectos condicionados (que haya educadores, la probabilidad según la confianza). Están en el campo `condicion` |
| I4 | S100–S329 | Generadas por IA y ambientadas en zonas reales. Hay que revisarlas con alguien que conozca cada barrio. Prioridad: S304–S307 y S327 (discursos de odio) y S317–S318 y S119 (personas en situación de calle) |
| I5 | acciones.json | Las 14 acciones del Pacte: la fuente solo nombra 12. Las marcadas `real: true` incluyen además los recursos (mediación, educadores, EstimaLleida) y la unidad de civismo |
| I6 | situaciones.json `franja` | Usa `dia`, `tarde`, `noche`, `madrugada` (y algún `manana`); los vecinos usan `manana`. El motor no usa la franja de la situación; la interfaz la muestra tal cual. Unificar si se usa para algo |
| I7 | Mapa | El mapa es una cuadrícula esquemática, no geográfica (`src/componentes/MapaZonas.tsx`). Sustituir por un GeoJSON de los barrios con licencia abierta si se encuentra |
| I8 | Indicadores iniciales | Los valores iniciales por zona son ficticios (50 ± 10, semilla). No representan datos reales de Lleida |

## Decididas

| # | Decisión | Quién | Fecha |
| --- | --- | --- | --- |
| — | — | — | — |
