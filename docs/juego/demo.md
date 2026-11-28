# Demo de 5 minutos

Estado: alineado con el código a 28/11/2026

Objetivo: que el jurado entienda en 5 minutos que **cada decisión tiene un precio y que no lo paga todo el mundo igual**, y que la IA es parte real del juego.

El PDF pide ver como mínimo: (1) dos situaciones, (2) tres o más perfiles, (3) decisiones del usuario, (4) efectos distintos por perfil o indicador, (5) uso real de la IA.

## 1. Qué hay hoy para la demo

| Elemento | Realidad en el código |
| --- | --- |
| Partida | Botón «Partida de demo»: semilla 2026, 52 semanas desde enero. Es determinista: si no se cambia nada, las situaciones son siempre las mismas |
| Primeras situaciones con la semilla 2026 y la primera opción cada vez | S325 (Z08), S223 (Z15), S316 (Z05), S120 (Z06). **No salen S100, S03 ni S116**: no hay modo guion todavía |
| IA | Directa si hay `ANTHROPIC_API_KEY` en el servidor; sin clave o con `LLEIDA_VIVA_SIN_IA=1`, textos sin conexión del motor. No hay caché de la partida de demo |
| Trazas | Panel «Uso de la IA (trazabilidad)» siempre visible, con modelo, latencia, tokens, caché y «sin conexión» si procede |
| Vecinos de la demo | Los marcados `demo: true` en `vecinos.json` (los pensamientos de la semana se piden para ellos si no hay zona elegida) |
| Plaza | Vecinos con rutina en Z01 según la franja elegida; en «Explora › Vecinos»; arte provisional |
| Mapa | Los 15 consells con límites aproximados (OSM + Voronoi, no oficiales), en «Tu ciudad». Al pasar el ratón sale el nombre y el valor; con un clic se elige el consell ([interfaz.md](interfaz.md)) |
| Modo infantil | Selector Adulto / Infantil en la cabecera. K01–K24 y C1–C6; textos sin revisar (`validado: false`). Ver la sección 2b |

## 2. Guion de 5 minutos con lo que existe

Los vecinos y las situaciones concretas dependen de la semilla. Antes de presentar, jugar la partida de demo y anotar qué situaciones salen y qué vecinos llevan pensamiento.

| Tiempo | Qué se ve | Qué se dice | PDF | IA |
| --- | --- | --- | --- | --- |
| 0:00 a 0:30 | Pantalla de juego, «Partida de demo», mapa de los 15 consells, con límites aproximados, con la capa de convivencia y la marca ! en el consell de la situación | «Un barrio, 40 vecinos, un presupuesto. Tú decides en la Paeria; ellos viven lo que decides.» Se señala «límites aproximados, no oficiales» | 1 | |
| 0:30 a 1:00 | Cambio de capa (ruido, seguridad de noche); en «Explora › Vecinos», la plaza del Centre Històric con el selector de franja | «Cada zona es un consell de barri. En la plaza, quien tiene la plaza en su rutina a esa hora.» | 2 | |
| 1:00 a 1:30 | Clic en un vecino: ficha lateral con barras de necesidades; pregunta escrita («¿Cómo estás?») | «Su estado sale de los indicadores de las zonas por donde pasa y de sus rasgos. Su respuesta la escribe la IA a partir de esos números.» | 5 | Haiku: `conversacion` |
| 1:30 a 2:15 | Primera situación: opciones con coste y efectos; se abre «Explora › Políticas» y se activa una política real del Pacte (marca «Pacte») | «Esta opción tiene retardo y esta cuesta dinero cada semana. Las políticas del Pacte cuestan cada semana.» Se ve el presupuesto | 1, 3 | |
| 2:15 a 2:45 | Se elige una opción; aparecen las reacciones de los vecinos con su postura | «Misma decisión, experiencias distintas.» Leer una reacción | 3, 4, 5 | Haiku: `reacciones` |
| 2:45 a 3:30 | «Pasar a la semana»: en «Explora › Crónica», la crónica de «La Veu del Barri» y el registro del motor (reglas y eventos); en «Explora › El barrio» y «Evolución», el ánimo por perfil y la evolución | «Ha saltado una regla encadenada.» Mostrar cómo divergen las barras por perfil | 2, 4, 5 | Opus: `cronica`; Haiku: `pensamientos` |
| 3:30 a 4:00 | Segunda situación en otra zona, otra decisión | «Segunda situación. Cada medida mueve indicadores y perfiles de forma distinta.» | 1, 4 | |
| 4:00 a 4:30 | Panel de trazas, al final de «Explora › Crónica» | «Aquí están las llamadas de IA de esta partida: modelo, latencia y tokens. Los números los pone el motor; la IA da voz.» | 5 | Muestra la traza |
| 4:30 a 5:00 | «Pedir informe de la partida» (en «Explora › Crónica»): retrato, han ganado, han perdido, desplazado y pregunta final | «No hay nota. Hay un retrato.» Leer la pregunta final y cerrar nombrando a quien sale perdiendo | 4, 5 | Opus: `informe` |

Si algo se retrasa, saltar el tramo de la segunda situación.

## 2b. Guion del cambio a modo infantil (60-90 s)

Resumen de [`modo-infantil.md`](modo-infantil.md) con lo que hay en el código. Ese documento sigue diciendo que nada está implementado, así que este guion no se fía de él. Va después del guion adulto si hay tiempo.

| Tiempo | Qué se ve | Qué se dice | Punto del PDF |
| --- | --- | --- | --- |
| 0:00-0:10 | Selector de la cabecera: de «Adulto» a «Infantil». Empieza una partida nueva | «Mismo barrio, contado desde la infancia.» | - |
| 0:10-0:35 | «Quién soy» (Nil) y la situación con tres opciones grandes; se elige una | «Tres opciones, y ninguna deja a todo el mundo contento. Aquí no hay presupuesto ni políticas.» | 1, 3 |
| 0:35-1:00 | «¿Cómo se sienten?»: cada personaje con su gesto y su frase, en verde o en rojo | «Misma decisión, distintas experiencias.» | 2, 4 |
| 1:00-1:20 | Termómetro del barrio (Diversión, Seguro, Limpio, Amigos, Todos caben) y el mapa: tocar un barrio lo elige | «Los números son los del motor. El mapa es el mismo.» | 4 |
| 1:20-1:30 | «Siguiente semana» y «El Diari dels Petits» | «La IA escribe el titular a partir de estos números.» | 5 |

Antes de presentarlo:
- Anotar qué situación K sale con la semilla 2026 en modo infantil. No está comprobado: la primera situación puede no ser la de la tabla.
- Los textos de los personajes y del periódico **no están revisados** (`validado: false`). Todavía no hay caché revisada: salen de la IA en directo o de los textos sin conexión de `src/ia/offline.ts`. Decirlo si preguntan.
- Si el tiempo aprieta, el tramo 0:35-1:00 es el que se puede saltar.

## 3. Qué muestra cada requisito

| Requisito del PDF | Evidencia |
| --- | --- |
| Dos situaciones | Las dos primeras semanas jugadas |
| Tres o más perfiles | Gráfico «Ánimo por perfil» (17 perfiles), reacciones y fichas |
| Decisiones | Opción elegida y política activada |
| Efectos diferentes | Barras de perfil divergentes, indicadores por zona y ánimo individual |
| IA real | Conversación, reacciones, pensamientos, crónica, informe y panel de trazas |

## 4. Plan B sin red

| Fallo | Respuesta |
| --- | --- |
| Sin internet o API caída | Hecho: el juego cae solo a los textos sin conexión de `offline.ts` y la traza lo marca «sin conexión» con la causa. También se puede ensayar con `LLEIDA_VIVA_SIN_IA=1`. Hay que decirlo con honestidad: esos textos los genera el motor, no la IA |
| Latencia alta | La interfaz muestra «Imprimiendo…» y «Los vecinos están reaccionando…» mientras llega la respuesta |
| El portátil principal falla | Segundo portátil con el mismo build (`npm run build && npm start`) y `.env.local` con la clave |
| PixiJS lento | Hoy no hay modo ligero (ver Pendiente) |
| Todo falla | Ejecutar `npm run simular` en una consola y explicar sobre su salida |

Comprobaciones previas:

- [ ] `npm run comprobar` en verde (validar datos, typecheck y 19 tests (14 del motor y 5 de la IA)).
- [ ] `.env.local` con `ANTHROPIC_API_KEY` y cuota comprobada (Q4 de [../decisiones.md](../decisiones.md)).
- [ ] Probado también con `LLEIDA_VIVA_SIN_IA=1` y con wifi desconectado.
- [ ] Partida de demo jugada antes para anotar qué sale y comprobar los valores.

## 5. Preguntas probables del jurado

| Pregunta | Respuesta |
| --- | --- |
| ¿La IA decide los números? | No. El motor determinista los calcula con parámetros auditables y la IA da voz y escribe la crónica y el informe. Se puede probar con tests |
| Entonces, ¿para qué la IA? | Cada pensamiento, reacción y crónica depende del estado de los vecinos y de lo que has decidido; no son textos fijos. También responde a las preguntas que se le hacen a un vecino |
| ¿Son datos reales de Lleida? | No. Las zonas y algunos espacios son reales (consells de barri y espacios comprobados); los problemas son plausibles, no medidos (`validado: false`), y los valores iniciales son ficticios. Los vecinos y perfiles son ficticios |
| ¿Cómo evitáis estereotipos? | Los perfiles describen necesidades; los rasgos son individuales; los prompts prohíben atribuir conductas a colectivos y tratar a nadie como «el problema» |
| ¿Qué pasa si la IA falla o dice algo inadecuado? | Si falla, se muestra el texto sin conexión del motor. Hoy no hay filtro de salida ni validación de coherencia de los textos (ver Pendiente) |
| ¿Se puede ganar? | No hay respuesta correcta. Los finales son retratos (convivial, fractura, equilibrio, vigilada) y toda decisión tiene perdedores |
| ¿Cómo se relaciona con el Pacte per la Convivència i el Civisme? | Las políticas incluyen las acciones y recursos del Pacte comprobados en `contexto.md` (marcadas `real: true`) |
| ¿Qué se ve de nuevo frente a un trivial? | Las decisiones cambian el sistema: retardos, reglas encadenadas, eventos, contagio entre vecinos y memoria de decisiones |
| ¿Escala a datos reales? | El motor lee JSON. Con datos de los consells de barri se sustituirían los valores iniciales. No prometemos que ya los tengamos |
| ¿Cuánto cuesta cada partida? | Sin medir. Las trazas guardan los tokens reales de cada llamada para calcularlo (ver [ia.md](ia.md)) |
| ¿Son reales los límites de los consells? | No son oficiales. Son polígonos de OpenStreetMap repartidos por Voronoi, y se marcan como aproximados. El catálogo de datos abiertos revisado el 28/11/2026 no tenía límites con geometría ([../datos/mapa/README.md](../datos/mapa/README.md)) |
| ¿Y los textos para niñas y niños? | No están revisados por docentes todavía: llevan `validado: false`. Ver [modo-infantil.md](modo-infantil.md) y [plan.md](plan.md), pendiente 18 |

## Pendiente / ideas

- **Modo corta y guion:** partida de 6 turnos con semilla `DEMO-1`, inicio en mayo (E001, Festa Major de Sant Anastasi; el día no está comprobado), orden garantizado S100, S03 y S116, 12 políticas preseleccionadas y «Cerrar mandato» desde el turno 3. El guion original de 5 minutos (con S100 «vasos y música», A021 y A020, regla «Educadores y mediación en equipo», S03 de patinetes y S116 en Z02 encadenada de S100) depende de esto.
- **Precache de la IA de la demo** (`src/ia/precache/DEMO-1.json`, todavía no existe; `config.ia = "cache"`) con salidas reales revisadas y `npm run precache`.
- **Vecinos fijos de la demo** (uno por perfil P1 a P5 con rasgos contrastados en Z01) y valores esperados de las barras tras tres ensayos cronometrados.
- **Roce `(!)` visible** en la plaza entre vecinos con necesidades enfrentadas.
- **Opción B de S100 deshabilitada** («requiere educadores») y **gana/pierde por perfil** al pasar el cursor.
- **Modo ligero** de la plaza y **descarga del JSON de la partida** para ofrecer al jurado que juegue dos turnos con semilla aleatoria.
- **Preguntas sobre accesibilidad** (teclado completo en toda la interfaz, tamaño de letra, movimiento reducido, lista alternativa del mapa): se responde solo con lo implementado (ver [interfaz.md](interfaz.md)).
- **Respuesta sobre filtros de IA y textos pregenerados** para temas sensibles, cuando existan.
- **Revisión docente y caché de los textos infantiles** antes de enseñar el modo a alumnado ([plan.md](plan.md), pendiente 18).
- Vídeo de respaldo: solo como acompañamiento; no sustituye a la demo (el reto exige un producto funcional).
