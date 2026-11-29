# Decisiones

Una fila por decisión. Cuando se cierre una, cambia el estado a **Decidida**, anota quién y cuándo y, si afecta a los datos, actualiza `datos/`.

Las decisiones ya tomadas tienen fecha y motivo deducidos del historial de git (`git log`, 41 commits del 28 y 29/11/2026). Cuando el motivo es una deducción y no lo dice el propio commit o un documento, se indica. «Equipo» indica que la decisión la tomó el equipo: el historial no permite saber quién la tomó.

## Abiertas

| # | Decisión | Opciones | Recomendación | Estado |
| --- | --- | --- | --- | --- |
| D1 | Proyecto base | Ver [propuesta.md](propuesta.md) y [juego/](juego/README.md) | **Lleida Viva**: simulación de vecinos con mapa de los 15 consells de barri (evolución de Plaça Viva) | Aplicada en el código. Falta que el equipo la confirme |
| D2 | ¿La IA decide números? | (a) La IA sólo escribe y da voz · (b) La IA propone deltas acotados que el motor recorta | (a) para la demo; (b) como modo libre opcional | (a) aplicada en el código. El esquema `SituacionNueva` (`src/ia/esquemas.ts`) está preparado para (b), pero sin usar. Falta confirmar |
| D3 | Idioma del juego | Catalán · castellano · ambos | Ambos, con el catalán como principal | Abierta. Hoy sólo hay castellano en la interfaz y los datos; el prompt admite catalán si la voz del vecino lo indica |
| D4 | Proveedor de IA en directo | Sólo API · API + modelo local · API + banco pregenerado | API + modo sin conexión generado por el motor | Aplicada (`src/ia/offline.ts`). Falta confirmar |
| D6 | Signo del indicador `ruido` en los datos | Un delta negativo significa menos ruido | Un delta `+` significa más ruido, como dice `indicadores.json` | Aplicada en los datos (ver I1). Falta confirmar |
| D7 | Modo infantil: ¿un segundo modo además del adulto? | (a) Solo adulto · (b) Segundo modo con el mismo motor: K01–K24, personajes C1–C6, sin presupuesto ni políticas | (b). El PDF no menciona explícitamente la infancia; lo más cercano son «jove», «persona gran» y «diversitat generacional» (pp. 1 y 3). Encaja con «reflexionar, aprendre o conscienciar sobre el civisme i la convivència» (p. 1) y con el Plenari dels Infants i Joves del Pacte. No decir al jurado que el reto lo pide. Detalle en [juego/modo-infantil.md](juego/modo-infantil.md), sección 1 | Aplicada en el código (selector en la cabecera). Falta que el equipo la confirme |

D5 (situaciones de la demo) se ha cerrado y está en [Decididas](#decididas).

## Preguntas para la organización y el equipo

| # | Pregunta | A quién |
| --- | --- | --- |
| Q1 | ¿La demo tiene que estar desplegada en línea o puede ser local? Sin desplegar: falta iniciar sesión en Vercel | Organización |
| Q2 | ¿Cómo es la wifi del recinto? ¿Hay que llevar 4G? | Organización |
| Q3 | ¿Habrá proyector o pantalla para el modo asamblea? | Organización |
| Q4 | ¿Presupuesto y clave de la API? Los precios son de una tabla del 3 de noviembre de 2026, sin verificar | Equipo |
| Q5 | ¿Experiencia del equipo con streaming, canvas y tiempo real? | Equipo |
| Q6 | ¿Texto vigente de las ordenanzas de Lleida y del Pacte per la Convivència i el Civisme? Sólo de fuentes oficiales. La ordenanza nueva no se ha leído en su texto oficial (ver [lleida/contexto.md](lleida/contexto.md)) | Equipo |
| Q7 | ¿Quién revisa los textos del modo infantil (docentes) y cuándo? Hace falta antes de usarlo con alumnado | Equipo |
| Q8 | ¿La Paeria publica los límites oficiales de los consells de barri en datos abiertos? El fichero de coordenadas con la columna CONSELL dio 404 el 28/11/2026 | Organización |

## Incidencias en los datos

| # | Dónde | Problema |
| --- | --- | --- |
| I1 | `S12` opción A | El original pone `ruido −3` en un escenario sin control, lo que choca con S05, donde `ruido −3` significa menos ruido. El JSON tiene ahora `ruido: 3` (más ruido), y la nota de la opción lo marca como pendiente de confirmar |
| I2 | `S06` opción C | El efecto sobre el coste no está cuantificado (el original dice «Coste −», es decir, ahorro). En el JSON es `coste: "ahorro"`, que vale −1 en `COSTE_PUNTOS` (`src/motor/datos.ts`) |
| I3 | `S01`-B, `S05`-C, `S10`-C | Efectos condicionados (que haya educadores, probabilidad según la confianza). Están en el campo `condicion`. Sólo los textos que casan con un patrón de `condiciones.json` restringen la opción |
| I4 | `S100`–`S329` | Generadas con ayuda de IA y ambientadas en zonas reales. Hay que revisarlas con alguien que conozca cada barrio. Prioridad: `S306`, `S307` y `S327` (discursos de odio); `S317` y `S318` (personas en situación de calle); `S304` y `S305` (personas recién llegadas) |
| I5 | `acciones.json` | El Plan 2026 tiene 14 acciones, pero la noticia sólo nombra 12 (ver [lleida/contexto.md](lleida/contexto.md)). Hay 16 con `real: true`: incluyen recursos (mediación, educadores, EstimaLleida) y la unidad de inspección y civismo |
| I6 | `situaciones.json`, campo `franja` | Usa `dia`, `tarde`, `noche`, `madrugada`, `todo el dia` y `manana`. Los vecinos usan `manana`. El motor no usa la franja de la situación; la interfaz la muestra tal cual. Unificar si se usa para algo |
| I7 | Mapa | El mapa usa límites aproximados de los 15 consells (OSM + Voronoi, `docs/datos/mapa/`), dibujados en `src/componentes/MapaVivo.tsx`. No son límites oficiales: sustituir si la Paeria los publica (Q8). `MapaReal.tsx` y `MapaZonas.tsx` ya no existen |
| I8 | Indicadores iniciales | Los valores iniciales por zona son ficticios: `ruido` empieza en 40 ± 10 y el resto en 55 ± 10, con la semilla (`src/motor/simulacion.ts`, en `crearPartida`). No representan datos reales de Lleida |
| I9 | `docs/datos/mapa/poblacion.json` | **Resuelta.** L'Horta (`Z13`) no tiene calles en `calles.json`; su peso es una estimación de diseño del 4 % (`PARTE_HORTA` en `scripts/mapa/poblacion.mjs`). Su gente tiene ficha pero no camina por el mapa |
| I10 | `docs/datos/demo.json` | **Resuelta.** `validar.py` comprueba que cada situación, opción y zona del guion de la visita guiada existe |
| I11 | `docs/datos/situaciones-infantiles.json`, `_nota` | **Resuelta.** La nota remite a `docs/datos/README.md` (estructura y validación) y a `docs/juego/modo-infantil.md` (cómo funciona el modo) |

## Decididas

| # | Decisión | Quién | Fecha | Motivo (deducido del historial salvo que se indique) |
| --- | --- | --- | --- | --- |
| D5 | Situaciones de la demo: `S116` en `Z02` (sanción y mediación), `S300` en `Z01` (mediación) y `K01` (modo infantil) | Equipo | 28/11/2026 (commit `7f5e7d6`) | El `_por_que` de `docs/datos/demo.json`: la opción equivalente de `S100` exige educadores activos, y una partida recién creada no los tiene. `S116` no tiene condición |
| — | Proyecto Lleida Viva, con los 15 consells de barri como zonas | Equipo | 28/11/2026 (commit `2e91de7`, `50d0e14`) | Ver D1. Los consells son la división de Lleida que publica la Paeria (`participacio.paeria.cat`) |
| — | Situaciones en zonas reales, pero con problemas **plausibles, no medidos**, y `validado: false` | Equipo | 28/11/2026 (commit `2e91de7`) | Ninguna fuente mide los problemas de convivencia por barrio. Ver la regla en [lleida/contexto.md](lleida/contexto.md) |
| — | Dos modos (adulto e infantil) con el mismo motor | Equipo | 28/11/2026 (commits `a248538`, `617b766`, `62bd7bb`) | D7. El motor no cambia: sólo los datos y la vista |
| — | La IA narra y no decide los números; el motor no admite que la IA escriba en el estado | Equipo | 28/11/2026 (commit `50d0e14`) | D2. Motivo deducido de la fila de riesgos de [juego/plan.md](juego/plan.md): que la IA no contradiga los números |
| — | Modo sin conexión automático ante cualquier fallo de la API o sin clave | Equipo | 28/11/2026 (commit `617b766`, que añade `src/ia/offline.ts`) | D4. Motivo: que la demo no dependa de la red |
| — | Límites aproximados de los consells (OSM + Voronoi) en lugar de esperar un fichero oficial | Equipo | 28/11/2026 (commits `9d73bb3`, `d5978f0`) | Motivo deducido de Q8: el fichero oficial dio 404 el 28/11/2026 |
| — | Desplazamiento de problemas a consells vecinos, saturación de medidas y condiciones de opciones | Equipo | 28/11/2026 (commit `e93dd3b`) | Motivo deducido de `diseno.md` y de [juego/motor.md](juego/motor.md): que las decisiones tengan efectos que se mueven |
| — | Visita guiada para el jurado, con guion fijo (antes se hablaba de «unos 3 minutos», sin medir) | Equipo | 28/11/2026 (commit `7f5e7d6`) | El commit y el título de la sección de la demo. La interfaz ya no dice «3 minutos» |
| — | Quitar elementos que no aportan (intro, guía de tres pasos, redundancias y pestañas de consell) | Equipo | 28/11/2026 y 29/11/2026 (commits `7c36ef0`, `617b766`, `d7922ae`, `bf0be83`) | Simplificar la portada. El mensaje de los commits es «quita los detalles innecesarios» y «fuera redundancias» |
| — | Sin PixiJS ni Recharts: canvas para el mapa y SVG propio para las gráficas | Equipo | 28/11/2026 (commit `9001c4f`) | Rendimiento. El mensaje del commit es «mapa con capas cacheadas, sin PixiJS ni Recharts» |
| — | El consell se elige pulsando en el mapa, no con pestañas | Equipo | 29/11/2026 (commits `d7922ae`, `bf0be83`) | Redundancia con el propio mapa. ← → en el teclado |
| — | Iconos SVG (Lucide) en lugar de emojis, y el validador rechaza emojis | Equipo | 29/11/2026 (commit `bf17bd6`) | Consistencia visual y que los datos no dependan de la plataforma |
| — | Velocidad fija 5× para el reloj del mapa | Equipo | 29/11/2026 (commit `1189936`) | Constante `VELOCIDAD = 5`, no configurable |
| — | Gente del mapa repartida según la calle de vivienda de cada consell, sin cifras por consell | Equipo | 29/11/2026 (commit `94b0469`) | No hay cifras públicas de población por consell (así lo dice `scripts/mapa/poblacion.mjs`). Ver [lleida/contexto.md](lleida/contexto.md) |
| — | Toda la gente del mapa tiene ficha propia y estadísticas del motor | Equipo | 29/11/2026 (commits `ab7c01d`, `dc5033e`) | Que la gente del mapa no sea decoración |
| — | Aversión a la pérdida (2) y memoria de las decisiones en toda la gente | Equipo | 29/11/2026 (commit `7dcc8d6`) | El mensaje del commit: «las decisiones se notan». La constante es `AVERSION_PERDIDA` en `src/motor/simulacion.ts` |
| — | Población de 1.240: 40 vecinos protagonistas y 1.200 residentes generados | Equipo | 29/11/2026 (commit `23fc051`) | `RESIDENTES = 1200` en `src/motor/poblacion.ts`. Los 40 vecinos tienen historia escrita a mano; los residentes, no |
| — | Sprites o personas animadas por fotogramas: no, se queda el dibujo vectorial (círculos y rectángulos en canvas) | Equipo | 29/11/2026 | Rendimiento del mapa y alcance. No hay recursos de terceros en el proyecto |
| — | Sonido: no | Equipo | 29/11/2026 | Fuera del alcance de la demo. No hay código de audio |
| — | Tipografías web y placeholders de Kenney: no. Tipografía del sistema y tokens propios en `globals.css`. Marca propia: símbolo de la Seu Vella, el Segre y tres personas con los colores de ánimo ([marca/README.md](marca/README.md)) | Equipo | 29/11/2026 | Sin fuentes ni recursos de terceros que cargar; el símbolo usa la misma paleta que la interfaz |
| — | Iconos de ánimo propios: no. `CaraAnimo` usa Lucide | Equipo | 29/11/2026 | Consistencia con el resto de iconos (ver la decisión de emojis) |
| — | Pantalla de título: no. La visita guiada presenta el juego | Equipo | 29/11/2026 | La portada ya es el inicio y la visita enseña el juego paso a paso |
| — | Tres alertas por turno: no. Una situación por semana | Equipo | 29/11/2026 | Con una sola situación el juego se entiende mejor en la demo. La idea queda en [juego/bucle-de-juego.md](juego/bucle-de-juego.md) como posible |
| — | Partida corta y precarga de la IA: no, por ahora | Equipo | 29/11/2026 | Tiempo. La visita guiada hace el papel de partida de demo |
| — | Modo libre (la IA genera situaciones): no, por ahora | Equipo | 29/11/2026 | Haría falta una validación determinista antes de que entre una situación. D2 sigue como está |
| — | Idioma: castellano por ahora. El catalán queda pendiente (D3 sigue abierta) | Equipo | 29/11/2026 | Prioridad de la demo. Ver D3 |
| — | Diálogos entre vecinos: no | Equipo | 29/11/2026 | Un uso de la IA que no aporta a la demo (recorte 3 del plan) |
| — | Línea temporal de semanas: no. Se muestra una gráfica de evolución del ánimo | Equipo | 29/11/2026 | La gráfica de evolución cuenta lo mismo con menos espacio |
| — | Eventos de varias semanas: no | Equipo | 29/11/2026 | Complica el motor sin ganancia visible para la demo |
