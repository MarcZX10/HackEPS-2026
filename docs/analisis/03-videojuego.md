# 03 · Propuestas de videojuego de escritorio — «Convivència en joc»

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](../README.md) y en [docs/juego/](../juego/README.md).

Reto: HackEPS 2026, Ajuntament de Lleida (Serveis Digitals), «Convivència en joc».
Documento de análisis, sin código. Cada propuesta es un videojuego ejecutable en ordenador que cumple los requisitos de la demo final (ver sección 1).

---

## 0. Resumen y recomendación

| # | Proyecto | Género | Motor / lenguaje | Esfuerzo (24 h, equipo de 3-4) | Riesgo técnico | Factor «wow» |
|---|---|---|---|---|---|---|
| P1 | **Plaça Compartida** | City-builder / sim de una plaza | Godot 4 · GDScript + servicio Python | Medio | Medio | Alto |
| P2 | **Ronda de veïns** | Novela visual con mediación | Ren'Py · Python | Bajo-medio | Bajo | Medio |
| P3 | **Cartes de barri** | Juego de cartas por rondas | Love2D · Lua + servicio Python | Medio | Bajo-medio | Medio |
| P4 | **Barri Viu** | Simulación de agentes | Unity · C# + servicio Python | Alto | Alto | Muy alto |
| P5 | **Nit al carrer** | RPG top-down con día/noche | Pygame · Python | Medio-alto | Medio | Medio |

**Recomendación: P1 (Plaça Compartida).** Es la propuesta que mejor encaja con el reto: las decisiones tienen efectos cruzados sobre varios indicadores y perfiles en un mismo espacio, que es exactamente lo que el enunciado pide visualizar. Godot 4 permite tener una interfaz funcional en poco tiempo y la IA puede integrarse en dos puntos con sentido (generar situaciones y reacciones de perfiles; analizar a posteriori las consecuencias). Si el equipo prefiere priorizar la narrativa y tiene poco margen técnico, la alternativa sensata es P2.

La decisión final es del equipo. Esta recomendación se basa en el alcance de 24 h y en la demo mínima, no en una valoración del talento del equipo.

---

## 1. Requisitos de la demo (qué debe verse sí o sí)

Según el enunciado (pág. 4), la demo debe mostrar como mínimo:

1. **Dos situaciones** de convivencia o civismo.
2. **Tres o más perfiles** con intereses o perspectivas distintas.
3. **Decisiones o acciones** de la persona usuaria.
4. **Efectos diferenciados**: cómo cada decisión afecta de forma distinta a perfiles o indicadores.
5. **Uso real de la IA**, integrada en la propuesta y no decorativa.

Además: producto funcional y demostrable (no mockups, ni solo una idea, presentación o vídeo). Las cinco propuestas siguientes se diseñan para cumplirlo con funcionalidad real.

Indicadores sugeridos por el reto (cada equipo elige): convivencia, satisfacción, seguridad percibida, inclusión, actividad, ruido, limpieza, coste, uso del espacio público.

Perfiles mínimos sugeridos: vecino/a, joven, comerciante, mujer que usa el espacio de noche, persona mayor o con movilidad reducida.

---

## 2. Propuestas

### P1 · Plaça Compartida

**Concepto y qué hace.**
Una plaza de barrio vista desde arriba. El jugador gestiona el espacio con elementos (bancos, iluminación, una pista para jóvenes, una terraza, una zona infantil, horarios de música, papeleras, un espacio de mediación) y responde a situaciones que surgen a lo largo de "semanas" de juego: quejas por ruido nocturno, una terraza que ocupa la acera, una zona oscura que genera inseguridad, un banco que no es accesible. Cada perfil (vecino, joven, comerciante, mujer de noche, persona mayor) tiene su propia barra de satisfacción y su propia lectura de cada cambio. Los indicadores globales (convivencia, ruido, limpieza, coste, uso del espacio) se muestran en un panel. Al final de cada semana, la IA redacta un "informe de consecuencias" que explica por qué cada perfil reaccionó como lo hizo.

**Motor y lenguajes.**
- Godot 4 (versión estable del día del hackathon), GDScript para la lógica, escena, UI y simulación.
- Servicio auxiliar en Python (FastAPI o similar) que sirve de proxy con la API de IA: guarda la clave, valida el JSON que devuelve el modelo y aplica caché.

**Arquitectura.**
- *Cliente (Godot):* modelo de estado (Resources con indicadores por perfil y globales), motor de reglas determinista (aplica efectos, limita rangos, calcula semanas), escena de la plaza, panel de decisiones, panel de indicadores y panel de informe.
- *Servicio de IA (Python):* recibe el estado resumido de la plaza y el historial de decisiones; llama a la API de Claude; devuelve JSON validado contra un esquema. Un único endpoint por tipo de llamada (situación, reacción de perfil, informe).
- *Comunicación:* HTTP desde Godot (nodo HTTPRequest) hacia el proxy local. El cliente nunca tiene la clave.
- *Regla de diseño clave:* la IA propone texto y, dentro de un esquema, propuestas de efecto; el motor de reglas acota esos valores (límites por decisión y por semana) para que el juego siga siendo coherente y auditable.

**Cómo usa la IA (real, en dos puntos con función en el juego).**
1. **Generación de situaciones y reacciones de perfiles.** A partir del estado de la plaza (indicadores, perfiles y decisiones previas), el modelo genera una situación nueva con sus opciones y las reacciones de cada perfil en primera persona. Llamadas cortas (reacciones) con un modelo rápido; situaciones y análisis con uno más capaz. Modelos a elegir en el momento: la familia Claude 5 incluye claude-haiku-5-5 y claude-sonnet-5-5 (confirmar IDs disponibles antes del evento).
2. **Informe de consecuencias.** Al cerrar cada semana, el modelo analiza las decisiones tomadas y explica los efectos cruzados (p. ej., "la pista mejoró la actividad juvenil pero el ruido afectó a la vecindad de la calle X"). El texto se basa en datos del estado, no en inventiva libre.

**Cobertura de la demo.**
1. *Dos situaciones:* se incluyen al menos tres en la escena (ruido nocturno y actividad juvenil; terraza frente a movilidad reducida; iluminación frente a percepción de seguridad). Dos se muestran en directo.
2. *Tres o más perfiles:* cinco perfiles con barra propia y reacción individual.
3. *Decisiones del usuario:* 3-4 opciones por situación, incluida una de mediación (consenso entre partes).
4. *Efectos diferenciados:* cada opción tiene un vector de efectos por perfil e indicador; la pantalla muestra quién gana y quién pierde.
5. *IA real:* generación de situaciones y reacciones en vivo; informe al final de semana. Se ve la llamada y la respuesta del modelo en la demo.

**Esfuerzo en 24 h (equipo de 3-4, estimación orientativa).**
- Preparación del entorno, proyecto Godot y proxy: 2 h.
- Modelo de estado y motor de reglas: 3 h.
- Escena de la plaza (arte placeholder simple, funcional) y paneles de UI: 5 h.
- Integración con la IA (prompts, esquemas JSON, validación, caché): 4 h.
- Contenido (situaciones base, perfiles, textos): 3 h.
- Pruebas, equilibrio y pulido: 3 h.
- Margen: 4 h.

**Riesgos.**
- *Alcance:* tentación de añadir más edificios o mecánicas. Mitigación: cerrar un conjunto de elementos y dos semanas jugables.
- *Salida del modelo:* JSON mal formado o efectos fuera de rango. Mitigación: esquema, validación, reintento y acotado en el motor. Si la red falla, la demo debe decirlo de forma explícita; no se debe presentar un texto escrito a mano como si fuera generado por la IA.
- *Latencia en directo:* una llamada lenta rompe el ritmo. Mitigación: modelo rápido para reacciones, y caché de respuestas reales generadas en ensayos previos, identificadas como tales.
- *Curva de aprendizaje de Godot:* para quien no lo haya usado. Mitigación: GDScript sencillo y pocas escenas.
- *Dependencia de conexión* el día de la demo. Mitigación: probar con la red del lugar y tener un punto de acceso alternativo.

**Factor «wow».** Ver cómo una decisión de iluminación cambia la barra de una persona de noche mientras la de un comerciante baja, y leer el informe de la IA explicándolo. Es un resultado visible, comprensible en 30 segundos y que se entiende sin explicación previa.

---

### P2 · Ronda de veïns

**Concepto y qué hace.**
Novela visual. La persona usuaria es la mediadora de una reunión de vecinos en un barrio con conflicto: ruido de un local, una terraza, una pista de skate y un parque poco iluminado. Cada participante (vecino, joven, comerciante, persona mayor, mujer de noche) habla con su propia voz y sus intereses. El jugador elige qué dice, qué propuesta lleva, a quién escucha primero. Al final de la reunión, las relaciones y satisfacciones de cada perfil cambian y se muestran.

**Motor y lenguajes.**
- Ren'Py (motor de novela visual, escrito en Python), scripts en su lenguaje de guion y Python para la lógica de estados.
- Servicio auxiliar en Python (opcional en la versión mínima, necesario para la IA) con la misma función de proxy que P1.

**Arquitectura.**
- *Cliente (Ren'Py):* escenas de diálogo, menús de decisión, variables de estado por perfil (satisfacción, confianza, percepción de seguridad) y pantalla de resumen.
- *Servicio de IA:* genera réplicas de los perfiles según el estado de la reunión y la última propuesta del jugador; valida la salida y la devuelve al motor de Ren'Py.

**Cómo usa la IA.**
1. **Réplicas de perfiles en vivo.** Cada perfil reacciona a lo que dice el jugador, con su propio estilo y argumentos, sin guion cerrado. Las decisiones siguen siendo las del usuario y el efecto sobre el estado lo calcula el motor de reglas.
2. **Simulación de nuevas situaciones.** Entre sesiones, la IA genera el siguiente incidente de la comunidad a partir de las decisiones tomadas.

**Cobertura de la demo.**
1. Dos situaciones: reunión por ruido y reunión por iluminación de un parque (dos capítulos).
2. Cinco perfiles con diálogo y estado propio.
3. Decisiones: opciones de diálogo y de propuesta en cada capítulo.
4. Efectos diferenciados: el resumen muestra cómo cada perfil cambia su satisfacción.
5. IA real: réplicas generadas en directo y nuevo incidente generado tras cada capítulo.

**Esfuerzo en 24 h.** Bajo-medio: escritura de guion y escenas (4-5 h), variables y resumen (3 h), integración de IA (4 h), pulido y pruebas (4 h), margen (4 h). El coste de programación es menor que en P1, pero el de escritura es alto.

**Riesgos.**
- Dependencia de la calidad del texto: las réplicas generadas pueden sonar genéricas o salir de tono. Mitigación: prompts con voz definida por perfil y revisión del tono antes de la demo.
- Tiempo de escritura: sin varios redactores, el guion se queda corto. Mitigación: dos situaciones bien escritas son suficientes para la demo mínima.
- Menor sensación de simulación que en P1; la lectura de efectos es más textual.

**Factor «wow».** Discutir con perfiles que responden de verdad a lo que dices, con voces distintas, y ver el resultado en un resumen de relaciones.

---

### P3 · Cartes de barri

**Concepto y qué hace.**
Juego de cartas por rondas, en el que cada ronda representa una situación del espacio público (una queja por ruido, un bache, un banco rompiéndose, un mercado en fiestas). El jugador tiene una mano de medidas (mediación, iluminación, horarios, limpieza, un espacio para jóvenes, rampas, bancos) y juega cartas sobre la situación. Cada carta afecta de forma distinta a los perfiles y a los indicadores. Al final, el juego muestra qué perfiles quedan satisfechos y cuáles no.

**Motor y lenguajes.**
- Love2D (Lua) para la interfaz de cartas, escena y lógica.
- Servicio auxiliar en Python con proxy a la API de IA.

**Arquitectura.**
- *Cliente (Love2D):* baraja, mano, mesa, indicadores por perfil, motor de reglas de efectos.
- *Servicio de IA:* genera situaciones nuevas (cartas de problema) y cartas de medida con efectos propuestos, con validación de esquema; el motor de reglas acota los valores.

**Cómo usa la IA.**
1. **Generación de cartas de situación.** A partir de los indicadores actuales y del historial de la partida, la IA crea la siguiente situación y su texto.
2. **Evaluación de jugadas.** Al terminar la ronda, la IA comenta por qué cada perfil reaccionó, en lenguaje cercano, con referencia a las cartas jugadas.

**Cobertura de la demo.**
1. Dos situaciones: dos rondas, con cartas generadas por la IA y una de ellas preparada para la demo.
2. Cuatro perfiles con barras propias.
3. Decisiones: elección de carta de medida en cada ronda.
4. Efectos diferenciados: cada carta tiene un vector por perfil, visible al jugar.
5. IA real: generación de situaciones y comentarios de ronda.

**Esfuerzo en 24 h.** Medio: interfaz de cartas con arrastre y selección (5 h), reglas y efectos (3 h), IA (4 h), contenido (3 h), pulido (4 h), margen (4 h). La interfaz de cartas exige cuidado con el feedback visual.

**Riesgos.**
- La mecánica de cartas puede parecer "un juego de preguntas" si los efectos son poco visibles. Mitigación: mostrar siempre los cambios de barras tras cada carta.
- Equilibrio de cartas: fácil de descompensar. Mitigación: límites de efecto por carta en el motor.

**Factor «wow».** Juego de cartas con cartas nuevas que genera la IA a partir de tu propia partida; el informe de ronda te obliga a leer las consecuencias.

---

### P4 · Barri Viu

**Concepto y qué hace.**
Simulación de agentes sobre una calle y un parque en vista isométrica o top-down. Hay ciudadanos (vecinos, jóvenes, comerciante, persona mayor, mujer que vuelve de noche) con rutinas propias: van al mercado, pasean, cruzan el parque, buscan descanso. El jugador coloca y retira elementos (bancos, farolas, pista, terraza, rampa, señalización, mediador) y observa cómo los agentes se mueven, se encuentran y reaccionan. Cuando surge un conflicto, aparece una situación que el jugador debe resolver.

**Motor y lenguajes.**
- Unity (C#). Para el prototipo se usa la escena 2D o un plano simple en 3D; el trabajo principal está en la simulación.
- Servicio auxiliar en Python para la IA.

**Arquitectura.**
- *Cliente (Unity):* mapa, agentes con máquina de estados (rutinas y necesidades), colocación de elementos, HUD con indicadores.
- *Servicio de IA:* decide reacciones de agentes en eventos concretos (conflicto, encuentro) y genera el resumen de la simulación; devuelve acciones en un conjunto cerrado que el motor ejecuta.

**Cómo usa la IA.**
1. **Decisiones de agentes en eventos.** Cuando dos agentes coinciden en un conflicto, la IA propone la reacción (por ejemplo, irse, quejarse o acercarse), dentro de acciones válidas.
2. **Situaciones emergentes.** La IA identifica a partir de la simulación qué conflicto merece una situación para el jugador.

**Cobertura de la demo.**
1. Dos situaciones generadas por la simulación.
2. Cinco tipos de agente con rutinas distintas.
3. Decisiones: colocación de elementos y respuestas a situaciones.
4. Efectos diferenciados: se ve el cambio de uso del espacio y de los agentes.
5. IA real: decisiones de agentes en eventos y resumen.

**Esfuerzo en 24 h.** Alto: simulación de agentes, pathfinding, colocación de objetos, HUD y IA, todo en un motor con setup inicial pesado. Solo viable con un equipo con experiencia previa en Unity.

**Riesgos.**
- Riesgo alto de no llegar a una demo estable: la simulación puede resultar caótica o aburrida.
- Coste de configuración de Unity para un equipo que no lo conozca.
- Latencia de la IA dentro del bucle de simulación: obliga a que las decisiones de la IA sean puntuales y no continuas.

**Factor «wow».** Máximo si funciona: ver conflictos que nacen de rutinas reales, con agentes que reaccionan distinto según su perfil.

---

### P5 · Nit al carrer

**Concepto y qué hace.**
RPG top-down en una calle y un parque que cambian entre el día y la noche. La persona usuaria recorre el barrio como una mujer que vuelve de noche, una persona mayor que necesita bancos y rampas o un joven que busca un lugar para pasar el rato. Habla con personajes no jugadores (vecino, comerciante, jóvenes, agente de mediación) y toma decisiones en diálogos y en el uso del espacio. Al final, el juego compara la experiencia de los distintos perfiles en el mismo lugar.

**Motor y lenguajes.**
- Pygame (Python) para escena, bucle de juego, colisiones y diálogos.
- Servicio auxiliar en Python (puede ser el mismo proceso, separado a nivel de módulo).

**Arquitectura.**
- *Cliente (Pygame):* mapa por tiles, sistema de día y noche con iluminación, NPCs, diálogos, panel de indicadores por perfil.
- *Servicio de IA:* genera diálogos de NPCs y el informe final de la experiencia, con validación del texto.

**Cómo usa la IA.**
1. **Diálogos de NPCs.** Cada personaje responde al jugador según su perfil y el momento del día, sin guion fijo.
2. **Análisis de la experiencia.** Al final, la IA resume cómo fue el recorrido para cada perfil y qué lo causó.

**Cobertura de la demo.**
1. Dos situaciones: un trayecto nocturno por un parque oscuro y una terraza que bloquea el paso.
2. Tres perfiles jugables o visibles en paralelo (mujer de noche, persona mayor, joven) más comerciante y vecino como NPCs.
3. Decisiones: rutas, diálogos y ubicación de elementos.
4. Efectos diferenciados: la misma situación se vive de forma distinta según el perfil.
5. IA real: diálogos de NPCs y análisis final.

**Esfuerzo en 24 h.** Medio-alto: mapa, iluminación día-noche y NPCs (8 h), diálogos y estados (4 h), IA (4 h), pulido y pruebas (4 h), margen (4 h). Hay que cuidar el alcance del mapa.

**Riesgos.**
- Tentación de hacer un mundo grande: mitigación, un único mapa pequeño.
- Arte y animación de personajes: mitigación, sprites simples o formas geométricas.
- Diálogos generados que rompen el tono de una escena de seguridad: mitigación, prompts con límites y revisión previa.

**Factor «wow».** Recorrer la misma calle de noche y de día con dos perfiles distintos, y ver la diferencia de percepción en el resumen.

---

## 3. Notas transversales

- **IA y claves.** Todas las propuestas usan un proxy local que guarda la clave de API fuera del cliente. Antes del evento hay que confirmar los modelos disponibles y su coste por llamada.
- **Respuestas en directo.** Para la demo conviene guardar en caché respuestas reales generadas en los ensayos, marcadas como tales. Nunca sustituir la IA por texto escrito a mano sin decirlo.
- **Efectos.** En todas las propuestas los efectos están acotados por el motor de reglas; la IA no decide directamente el valor final de un indicador.
- **Accesibilidad.** Los paneles deben poder leerse sin color (iconos y texto), con tamaños de fuente ajustables. Es parte del reto (accesibilidad e inclusión), no un extra.
- **Idioma.** La interfaz y los textos deben estar en catalán o castellano, según decida el equipo; el reto es en catalán.

## 4. Límites de este análisis

- No se ha probado ninguna tecnología: las estimaciones de esfuerzo son orientativas y dependen del equipo.
- No se han verificado precios, límites ni disponibilidad de modelos de IA en el momento del evento.
- No se ha comprobado la versión exacta de cada motor; hay que usar la estable disponible en el día del hackathon.
