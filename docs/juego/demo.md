# Demo para el jurado

Estado: alineado con el código a 29/11/2026.

Objetivo: que el jurado entienda en 5 minutos que cada decisión tiene un precio, que no lo paga todo el mundo igual, y que la IA es parte real del juego.

Lo que pide el reto para la demo, según la nota previa de este documento (no re-verificada en esta revisión; ver [../reto.md](../reto.md)): dos situaciones, tres o más perfiles, decisiones de quien juega, efectos distintos por perfil o indicador y uso real de la IA. La sección 4 dice dónde se ve cada cosa.

Hay dos formas de presentar. La visita guiada (sección 2) lo hace sola: son 13 pasos, y su duración no está medida. El guion de 5 minutos (sección 3) lo lleva quien presenta; también es una previsión, sin ensayar.

## 1. Qué hay en la pantalla

| Zona | Qué hay | Componente |
| --- | --- | --- |
| Cabecera | Título, «Semana N de 52 · mes», selector Adulto / Infantil, botón «Visita guiada» (si no hay visita abierta), presupuesto en euros (solo en adulto), Ajustes (tema, texto, movimiento y atajos) y el menú ⋯ con «Partida de ejemplo (siempre la misma)», «Nueva partida aleatoria» y la descarga en JSON | `Cabecera.tsx`, `SelectorModo.tsx`, `Ajustes.tsx` |
| Columna izquierda | La situación de la semana con sus opciones (con chips «Ganan», «Pierden» y «Barrio»). Después, «Resultado de tu decisión» con «Cómo lo viven los vecinos» | `PanelSituacion.tsx` |
| Columna derecha | `ConsellActual` (la tarjeta de Lleida o del consell elegido, con «Consell anterior» y «Consell siguiente»; ← → y Esc) y el mapa «Lleida, en vivo» (franjas, pausa, leyenda, zoom, «Qué pasa en la calle ahora» y el selector de indicador) | `ConsellActual.tsx`, `MapaPrincipal.tsx`, `MapaVivo.tsx` |
| Debajo, «Explora» | Pestañas: **El barrio** (indicadores, ánimo por perfil y choques del barrio), **Vecinos** (lista con buscador y filtro por perfil), **Políticas**, **Evolución** y **Crónica** (crónica, informe y panel «Uso de la IA») | `Explora.tsx` |
| Ficha lateral | Al pulsar a un vecino: ánimo, necesidades, pensamiento de la semana, personalidad y rutina. Chat solo para los 40 vecinos y solo en modo adulto. Es un diálogo modal | `Vecinos.tsx` (`FichaVecino`) |

Los números que se enseñan:

- 40 vecinos con historia escrita (`docs/datos/vecinos.json`) y 1.200 residentes generados (`RESIDENTES` en `src/motor/poblacion.ts`). En total, 1.240 personas en la lista «Vecinos» de toda Lleida.
- 15 consells (`docs/datos/zonas.json`) y 17 perfiles (`docs/datos/perfiles.json`).
- 52 semanas (`TURNOS_POR_PARTIDA`).
- La gente que camina por el mapa es una parte de los residentes. `CANTIDAD` en `src/lib/transeuntes.ts` fija cuánta hay en cada franja: 1.000 de mañana, 1.200 de tarde, 450 de noche y 90 de madrugada. Es una estimación de diseño.

Una opción con condición no disponible sale deshabilitada. El motivo aparece en la tarjeta de la opción. Por ejemplo, S100 opción B pide educadores de calle activos (`condicion` en `situaciones.json`).

## 2. Visita guiada

### Cómo se abre

- Botón «Visita guiada» de la cabecera, que solo aparece si no hay visita abierta.
- O la dirección con `?demo=1` (por ejemplo `http://localhost:3000/?demo=1`). Abre el paso 1 al cargar la página (`VisitaGuiada.tsx`).

No hay introducción: la visita empieza en el paso 1 («Lleida Viva, paso a paso»).

### Controles

- → (o Intro, si el foco no está en un botón): siguiente.
- ←: atrás.
- Esc: salir.
- «Siguiente» se bloquea en los pasos 5, 8 y 11, que esperan a que quien juega decida. Esos pasos también tienen el botón «Hazlo por mí», que decide por la visita. Cuando llega el resultado, avanzan solos a los 900 ms.

### Cómo se dibuja (`src/componentes/Recorrido.tsx`)

El paso resalta un elemento con `data-demo` con un recuadro. Todo lo demás se oscurece. En escritorio la tarjeta va junto al elemento. En móvil es una hoja inferior de hasta el 52 % de la altura. Si el elemento no aparece en 1,5 segundos, la visita muestra el velo sin recuadro. El recuadro viaja al siguiente paso en 320 ms.

### Los 13 pasos

Datos de la partida en `docs/datos/demo.json`: semilla 2026. Situación de Z02 (S116, con sanción en C y mediación en B), situación de Z01 (S300, con mediación en C) y K01 en modo infantil (opción A).

| # | Paso (`id`) | Pieza resaltada | Qué hace al entrar | Espera a quien juega | IA que se lanza |
| --- | --- | --- | --- | --- | --- |
| 1 | `bienvenida` | Ninguna (velo) | `preparar()`: modo adulto, partida de demo (semilla 2026), sin zona y pestaña «El barrio» | No | No |
| 2 | `mapa` | Mapa | Quita la zona elegida para que se vea toda Lleida | No | No |
| 3 | `situacion` | Panel de situación | `forzarSituacion(S116, Z02)`: «Ribera del Segre de noche» en Noguerola | No | No |
| 4 | `opciones` | Lista de opciones | Solo explica quién gana y quién pierde | No | No |
| 5 | `sancion` | Opción C | Espera a que se elija C, o «Hazlo por mí» (`decidir("C")`) | Sí | Haiku `reacciones` |
| 6 | `dispersion` | Mapa | Si Z02 no tiene ya un desplazamiento esta semana, `forzarDesplazamiento(Z02)`, para que aparezca la flecha roja hacia la vecina más tranquila. Si ya existe, solo quita la zona | No | No |
| 7 | `resultado` | Resultado de la decisión | Solo explica | No | No |
| 8 | `mediacion` | Opción C de la nueva situación | `avanzar()` (pasa la semana) y luego `forzarSituacion(S300, Z01)`: «Pelota en la plaza a la hora de la merienda», en Centre Historic (Z01) | Sí | Opus `cronica` y Haiku `pensamientos` al pasar; Haiku `reacciones` al decidir |
| 9 | `calle` | «Qué pasa en la calle ahora» | Solo explica | No | No |
| 10 | `informe` | Informe (pestaña «Crónica») | Cambia a «Crónica» y pide el informe si no está | No | Opus `informe` |
| 11 | `infantil` | Opciones infantiles | `cambiarModo("infantil")` (partida nueva con semilla 2026) y `forzarSituacion(K01)` | Sí | Ninguna: en infantil no se pide reacción (ver [ia.md](ia.md), sección 8) |
| 12 | `sienten` | «¿Cómo se sienten?» | Solo explica | No | No |
| 13 | `fin` | Ninguna | Botón «Jugar libremente»: vuelve a modo adulto con partida nueva (semilla 2026) y avisa | No | No |

Llamadas a la IA durante la visita: dos `reacciones` (pasos 5 y 8), un pase de semana con `cronica` y `pensamientos` (paso 8) y un `informe` (paso 10). El paso 11 no pide reacción. Sin clave, todas salen del respaldo sin conexión (ver [ia.md](ia.md), sección 6).

`botellon.opcionMediacion` (B) está en `demo.json` pero la visita no lo usa.

## 3. Guion de 5 minutos (sin la visita)

Empieza desde el menú ⋯ → «Partida de ejemplo (siempre la misma)», que es la semilla 2026. La semilla fija la primera situación. Con la opción A en todas las semanas, la semana 1 es S325 (Z08), la 2 S223 (Z15), la 3 S316 (Z05) y la 4 S120 (Z06). Esto se comprobó con una simulación fuera del repositorio el 29/11/2026. Si se elige otra cosa, las situaciones siguientes pueden cambiar: solo la primera está garantizada.

| Tiempo | Qué se ve (y dónde) | Qué se dice | Requisito |
| --- | --- | --- | --- |
| 0:00-0:30 | Menú ⋯ → partida de ejemplo. Cabecera: «Semana 1 de 52 · enero» y «€ 20» | «Un barrio, 40 vecinos y más de mil residentes. Tú decides en la Paeria; ellos viven lo que decides.» | 1 |
| 0:30-1:00 | Mapa «Lleida, en vivo»: leyenda (a gusto, regular, mal) y la nota «límites aproximados». Pulsar Noguerola (Z02) y volver | «Los límites de los consells son aproximados. Las calles son reales: OpenStreetMap.» | 1 |
| 1:00-2:00 | Situación S325 «Esperar el bus al sol» (Z08). Leer los chips de cada opción | «Cada opción tiene un precio y no lo paga todo el mundo igual.» Elegir la que se quiera (B es de coste medio, C de coste bajo) | 1, 3, 4 |
| 2:00-2:45 | «Cómo lo viven los vecinos» (reacciones de Haiku). Pulsar un vecino para abrir su ficha | «Misma decisión, experiencias distintas. La IA escribe las reacciones a partir de los números del motor.» | 2, 4, 5 |
| 2:45-3:30 | «Pasar a la semana 2»: la crónica «La Veu del Barri» (Opus) y los pensamientos (Haiku). Pestaña «Crónica» | «La IA escribe la crónica a partir del registro de la semana.» | 2, 5 |
| 3:30-4:00 | Pestaña «Crónica», panel «Uso de la IA»: modelo y milisegundos de cada llamada. Pestaña «Evolución» o «El barrio»: ánimo por perfil | «Aquí están las llamadas de esta partida. Los números los pone el motor; la IA da voz.» | 3, 4, 5 |
| 4:00-4:30 | Crónica → «Pedir informe (semana N)» (Opus). Leer la pregunta final | «No hay nota. Hay un retrato.» Nombrar a quien sale peor parado en el informe | 4, 5 |
| 4:30-5:00 | Selector «Infantil» (empieza partida nueva). Primera situación K23 «Noche de Sant Joan». Elegir A o B. Mostrar «¿Cómo se sienten?» | «Mismo barrio, contado desde la infancia. Las frases de los personajes están escritas a mano, no las escribe la IA.» | 1, 2, 4 |

Si el tiempo aprieta, pasar del paso de la semana 2 directamente al informe.

## 4. Qué muestra cada requisito

| Requisito | Dónde se ve |
| --- | --- |
| Dos situaciones | Semana 1 (S325) y la siguiente que llegue al pasar de semana |
| Tres o más perfiles | Chips «Ganan» y «Pierden» con el nombre del perfil; «Ánimo por perfil» (`SatisfaccionPerfiles`, en «El barrio»); las reacciones y las fichas |
| Decisiones de quien juega | La opción elegida; las políticas en «Políticas» (con la marca «Pacte 2026» en las acciones del Pacte) |
| Efectos distintos por perfil o indicador | Chips por perfil y por indicador, con los retardos («en N sem.»); barras de ánimo por perfil; ficha de cada vecino |
| Uso real de la IA | Reacciones, pensamientos, crónica, informe y chat, con sus llamadas en el panel «Uso de la IA». Solo es real con clave: sin ella, el texto viene del motor y el panel lo marca (ver [ia.md](ia.md)) |

## 5. Plan B sin red

| Fallo | Qué hacer | Qué decir |
| --- | --- | --- |
| Sin internet o la API no responde | Nada que hacer: `pedir()` cae a los textos sin conexión de `src/ia/offline.ts`. En el panel «Uso de la IA», la tarjeta marca «sin conexión» y las líneas con error muestran el motivo al pasar el ratón | «Estos textos los hace el motor con plantillas. Con clave, los escribe Claude.» |
| Latencia alta | La crónica, las reacciones y la conversación muestran esqueletos de carga. El botón del informe dice «Escribiendo informe…» | — |
| El portátil principal falla | Un segundo equipo con el mismo código: `npm run build` y `npm start`, y un `.env.local` con la clave (no está en el repositorio) | — |
| El mapa va lento | No hay modo ligero y no se puede quitar la gente ni los coches del mapa. Cerrar otras pestañas. La partida no depende del mapa para avanzar | — |
| Hay que enseñar el modo sin IA | `LLEIDA_VIVA_SIN_IA=1` en `.env.local` | — |
| Todo falla | `npm run simular` (`tsx scripts/simular.ts`) en una consola, y explicar su salida | — |

## 6. Comprobaciones antes de presentar

- [x] `npm run validar`: medido el 29/11/2026, «Sin errores» (104 situaciones, 60 acciones, 40 vecinos, 24 situaciones infantiles y 6 personajes).
- [x] `npm test`: medido el 29/11/2026, 248 pruebas en 17 archivos, todas en verde.
- [x] `npm run typecheck`: medido el 29/11/2026, sin errores (ejecuta `next typegen` antes de `tsc`).
- [ ] `.env.local` con `ANTHROPIC_API_KEY` y con la cuota comprobada (ver [../decisiones.md](../decisiones.md)). La IA real no se ha probado (ver [ia.md](ia.md), sección 11).
- [ ] Probar también con `LLEIDA_VIVA_SIN_IA=1` y con la red cortada.
- [ ] Jugar la partida de demo antes para comprobar que la semana 1 es S325.
- [ ] Probar la visita y el mapa en el portátil de la demo. No se ha probado en móvil.

## 7. Preguntas probables del jurado

| Pregunta | Respuesta |
| --- | --- |
| ¿La IA decide los números? | No. El motor (`src/motor`) calcula todo con parámetros nombrados. La ruta de la IA devuelve solo texto y `src/estado/partida.ts` lo guarda aparte. Los tests del motor comprueban el cálculo |
| Entonces, ¿para qué la IA? | Escribe los pensamientos, las reacciones, la crónica, el informe y las respuestas de los 40 vecinos a partir del estado. Sin ella, la app usa textos con plantillas |
| ¿Son datos reales de Lleida? | No. Los consells y las calles sí son reales (ver la siguiente). Los vecinos, los perfiles, los valores iniciales y las consecuencias son ficticios o estimaciones de diseño, sin medir (`validado: false`) |
| ¿Las calles son reales? | Sí: vías, parques y plazas de OpenStreetMap (© OpenStreetMap contributors, ODbL), en `docs/datos/mapa/calles.json`. Lo que se mueve por ellas es simulado |
| ¿La gente que camina es real? | No. Los vecinos son ficticios. Sus rutas salen de reglas de rutina sobre las calles reales. Cuánta gente hay en cada franja (`CANTIDAD`) es una estimación |
| ¿Cómo evitáis estereotipos? | Los perfiles describen necesidades; los rasgos son individuales. Los prompts piden no tratar a ningún colectivo como el problema. Hay un filtro corto de términos ofensivos (`src/ia/filtro.ts`), que es solo una red de seguridad |
| ¿Qué pasa si la IA falla o dice algo inadecuado? | Si falla, salen textos sin conexión del motor. Si la salida contiene un término de la lista del filtro, se descarta y sale el texto sin conexión. El filtro no detecta todo lo inadecuado: la primera barrera son las instrucciones del prompt |
| ¿Se puede ganar? | No hay respuesta correcta. Los finales son retratos (convivial, fractura, equilibrio o vigilada) según los `FIN_*` de `docs/datos/reglas.json`. En adulto, 186 de las 434 opciones no perjudican a ningún perfil. En infantil, cada una de las 72 opciones beneficia y perjudica a algún perfil |
| ¿Cómo se relaciona con el Pacte per la Convivència i el Civisme? | Las políticas incluyen las acciones del Pacte marcadas `real: true` en `docs/datos/acciones.json`. Lo que se ha comprobado, con sus fuentes, está en [../lleida/contexto.md](../lleida/contexto.md) |
| ¿Qué se ve de nuevo frente a un trivial? | Retardos, reglas que se encadenan (`docs/datos/reglas.json`), eventos, contagio entre vecinos (`src/motor/vecinos.ts`), memoria de las decisiones, saturación de las medidas repetidas en un consell y desplazamientos entre consells |
| ¿Escala a datos reales? | El motor lee JSON. Con datos reales de los consells se sustituirían los valores iniciales. Hoy no los tenemos |
| ¿Cuánto cuesta cada partida? | Sin medir. Las trazas guardan los tokens de cada llamada y el panel «Uso de la IA» los muestra; falta el precio (ver [ia.md](ia.md), sección 7) |
| ¿Son reales los límites de los consells? | No. Son áreas de Voronoi entre puntos de OpenStreetMap, marcadas con `"aproximado": true`. El catálogo de datos abiertos revisado el 28/11/2026 no tenía límites con geometría ([../datos/mapa/README.md](../datos/mapa/README.md)) |
| ¿Cuántos vecinos hay? | 40 con historia escrita, y 1.200 residentes generados con reglas. En total, 1.240 (cifra del [README de docs](README.md)). Solo los 40 hablan con la IA, y solo en modo adulto |
| ¿Y los textos para niñas y niños? | Están sin revisar (`validado: false`) y sin revisión docente. El modo infantil no tiene chat con la IA ni reacciones suyas (ver [modo-infantil.md](modo-infantil.md), sección 6) |

## 8. Desplazamientos: lo que sale y lo que no

Esta parte explica la flecha roja del paso 6 y del guion. Es lo que más se puede preguntar.

- Una sanción con tema de botellón, ruido, ocio, fiesta, grafiti o patinete (`TEMA_DESPLAZA`) puede desplazar el problema. Hay 19 situaciones de sanción con esos temas. Pero solo desplaza si su opción de sanción sube el ruido o baja la convivencia en sus `efectos` (`partirSancion`, `src/motor/simulacion.ts`). Con los datos actuales, solo S212 (opción D) lo cumple. Las demás sanciones de esos temas no mueven nada.
- Cuando desplaza, lo hace con probabilidad 0,5 (`PROB_DESPLAZAMIENTO_SANCION`). Se lleva la mitad del efecto negativo sobre ruido y convivencia a la vecina más tranquila.
- Otras flechas salen de reglas con `desplaza` en `docs/datos/reglas.json`: R003 (tres sanciones seguidas) y R006 (botellón con la seguridad nocturna por encima de 70).
- La flecha se ve seis semanas (`MapaVivo.tsx`).
- El corrillo: alrededor de la situación abierta se forma un corrillo de vecinos que se queda parado en el consell (`src/lib/peatones.ts`, `FOCO_RADIO` de 6 a 12 metros). Tras una sanción, los que salen se van: «Tras la sanción, … se van a …». Con mediación, el corrillo se vuelve grupo mixto: «Grupo mixto en …: … hablan con la mediadora» (`resumenCalle`).

Para enseñarlo sin depender del azar, usar el paso 6 de la visita, que fuerza la flecha. Una sanción normal, como S100 con su opción A, no la dibuja: esa opción solo baja el ruido.

## Pendiente / ideas

- **Modo corto y guion:** partida de 6 turnos con semilla `DEMO-1`, inicio en mayo (E001, Festa Major de Sant Anastasi; el día no está comprobado), orden garantizado de S100, S03 y S116, 12 políticas preseleccionadas y «Cerrar mandato» desde el turno 3. Hoy no existe. Con la semilla 2026, S03 sale en la semana 34 con la opción A (en Z02), y el guion antiguo decía que no salía.
- **Precache de la IA de la demo** (`src/ia/precache/DEMO-1.json`, no existe) con salidas reales revisadas y un comando `npm run precache` (no existe). Ver [ia.md](ia.md), «Pendiente».
- **Vecinos fijos de la demo** (uno por perfil de P1 a P5 con rasgos contrastados en Z01) y valores esperados de las barras tras tres ensayos cronometrados.
- **Roce «(!)» visible** en la plaza entre vecinos con necesidades enfrentadas.
- **Gana y pierde por perfil con flechas:** hoy los chips muestran el delta, sin flechas.
- **Modo ligero del mapa**, para que el jurado juegue dos turnos con semilla aleatoria en un equipo lento.
- **Preguntas de accesibilidad:** responder solo con lo implementado. Ver [interfaz.md](interfaz.md).
- **Textos pregenerados** para temas sensibles. El filtro corto de términos ya existe (ver [ia.md](ia.md), sección 6); los textos pregenerados, no (ver [ia.md](ia.md), «Pendiente»).
- **Revisión docente y caché de los textos infantiles** antes de enseñar el modo a alumnado (ver [plan.md](plan.md) y [modo-infantil.md](modo-infantil.md), «Pendiente»).
- **Vídeo de respaldo:** solo como acompañamiento. No sustituye a la demo: el reto exige un producto que funcione.
