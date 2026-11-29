# Opciones móvil — «Convivència en joc»

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](../README.md) y en [docs/juego/](../juego/README.md).

Reto HackEPS 2026 (Ajuntament de Lleida, Serveis Digitals). Ángulo: aplicación móvil (Flutter, React Native/Expo, Kotlin, Swift, PWA).
Estado: propuesta para revisión. Ningún stack, versión o API de esta lista está probado todavía; lo que sí está medido es lo que pide el reto (ver sección 1).

---

## 0. Resumen

Propongo cinco proyectos distintos. Todos cumplen los cinco puntos de la demo y todos usan la IA de Claude en una función central, no decorativa.

| # | Nombre | Tipo de móvil | Entrada principal | Esfuerzo 24 h | Riesgo | Wow |
|---|---|---|---|---|---|---|
| 1 | Plànol viu | App nativa multiplataforma (Flutter) | Mapa de un barrio de Lleida | Alto | Medio | Alto |
| 2 | Ronda de veïns | App multiplataforma (Expo / React Native) | Chat con personajes | Medio | Bajo | Alto |
| 3 | Nit a la plaça | PWA instalable | Itinerario nocturno | Medio | Medio (sensibilidad del tema) | Medio |
| 4 | So i neteja | App nativa (Flutter) | Sensores del móvil (micrófono, cámara) | Medio-alto | Medio-alto | Alto |
| 5 | Carrer per a tothom | App nativa (Flutter) | Foto de una calle | Medio | Medio (precisión visual de la IA) | Muy alto |

**Recomendación:** la propuesta 2, *Ronda de veïns*, por ser la que más fácilmente cumple la demo con IA real visible y con menos riesgo técnico en 24 horas. Si el equipo tiene experiencia con mapas, la 1 es la más completa como producto. Si quiere el punto más memorable y acepta más riesgo, la 5.

---

## 1. Requisitos del reto que cubre cada propuesta

Los cinco puntos de la demo, tal como los pide el PDF (página 4), se cubren así en todas las propuestas:

1. **Dos situaciones de convivencia o civismo:** cada partida presenta al menos dos situaciones (una por decisión clave).
2. **Tres o más perfiles con intereses distintos:** vecino, joven, comerciante, mujer que usa el espacio de noche, persona mayor o con movilidad reducida.
3. **Decisiones de la persona usuaria:** elegir entre opciones y, en la propuesta 2, también escribir una propuesta libre.
4. **Efectos diferenciados:** cada decisión mueve indicadores globales (convivencia, satisfacción, seguridad percibida, inclusión, actividad, ruido, limpieza, coste, uso del espacio) y da una reacción distinta a cada perfil.
5. **IA real:** la IA genera o modifica algo que el jugador ve y que cambia con cada partida. Si se quita la IA, el juego deja de funcionar.

Principio de diseño común: **los indicadores los calcula el código con reglas explícitas y deterministas; la IA escribe las situaciones, las reacciones y la explicación.** Así los números son reproducibles en la demo, y la IA no puede romper el equilibrio del juego.

---

## 2. Propuestas

### Propuesta 1 — «Plànol viu» (mapa del barrio con decisiones geolocalizadas)

**Concepto.** El jugador ve un mapa de un barrio concreto de Lleida (un área acotada, no toda la ciudad) y se mueve entre cinco o seis puntos: una plaza, una calle con terrazas, un parque, una parada de autobús, un paso de peatones. En cada punto aparece una situación de convivencia. El jugador elige una intervención (instalar bancos, limitar el horario de la terraza, reforzar la iluminación, crear una zona de juego infantil, habilitar una pista de skate, poner una patrulla cívica). Cada intervención cambia el mapa: colores y iconos por indicador, y la afluencia de cada punto.

**Qué hace el producto.** Partida de 10 a 15 minutos. Al final, un resumen muestra qué perfiles han quedado satisfechos y cuáles no, y por qué.

**Stack propuesto.**
- Cliente: Flutter (Dart), con un mapa vectorial (MapLibre) sobre datos de OpenStreetMap.
- Backend: Python con FastAPI, o Node con Express. Base de datos SQLite para la demo.
- IA: Claude API (modelo previsto: `claude-opus-5-5`), llamada solo desde el backend.
- Geolocalización: opcional. La demo debe funcionar eligiendo el punto en el mapa, sin GPS.

**Arquitectura.** La app habla con una API REST. El backend guarda las fichas de los puntos (tipo de espacio, horarios, uso previsto), los perfiles y el estado de la partida. Para cada situación, el backend pide a Claude una respuesta en formato estructurado (JSON con esquema validado), y el cliente solo la pinta.

**Cómo usa la IA.**
- Genera la situación a partir de la ficha del punto y del estado actual de la partida; así no hay dos partidas iguales.
- Simula la reacción de cada perfil a la decisión, en lenguaje natural y coherente con sus intereses.
- Al final, analiza el patrón de decisiones del jugador y señala los compromisos que ha asumido.

**Cobertura de la demo.** Dos puntos del mapa con situaciones; cinco perfiles; decisiones con opciones; indicadores que cambian por perfil; reacciones generadas en directo.

**Esfuerzo en 24 h: alto.** Mapa, backend, generación de situaciones, perfiles y resumen final. Para llegar, conviene limitar el área a un barrio y usar seis puntos fijos.

**Riesgos.**
- Integración de mapas en Flutter (teselas, rendimiento, modo sin conexión). No está probada en este proyecto.
- Latencia de la IA en directo: mitigar precargando la siguiente situación mientras el jugador lee la actual.
- Datos reales de Lleida: no los he verificado. Usar fichas ficticias, marcadas como ilustrativas.

**Factor «wow».** El mapa cambia en tiempo real con cada decisión, y el jugador ve de un vistazo cómo se reparte el efecto por el barrio.

---

### Propuesta 2 — «Ronda de veïns» (asamblea de vecinos en el móvil, con personajes)

**Concepto.** El jugador es la persona mediadora de una asamblea de vecinos que se desarrolla en un chat. Cinco personajes (vecino, joven, comerciante, mujer que vuelve a casa de noche, persona mayor) escriben, discuten y negocian. El jugador puede elegir una de las propuestas que aparecen en pantalla o escribir la suya con sus palabras. Los indicadores se actualizan después de cada intervención.

**Qué hace el producto.** Dos situaciones encadenadas (por ejemplo: terraza que molesta por la noche, y un partido de pelota en una plaza donde también juegan niños). Cada situación termina con un acuerdo imperfecto, y el resumen muestra quién ha salido ganando y quién ha salido perdiendo.

**Stack propuesto.**
- Cliente: Expo (React Native) con TypeScript. Notificaciones push para avisar de nuevos incidentes o quejas.
- Backend: Node con Fastify (o Express), o funciones serverless si el equipo ya las conoce.
- IA: Claude API (modelo previsto: `claude-opus-5-5`), solo desde el backend.
- Almacenamiento: en memoria o SQLite para la demo.

**Arquitectura.**
- Un agente por perfil, con un mensaje de sistema que describe sus intereses, su historial en la partida y el tono que usa.
- Un agente moderador que resume la asamblea y propone opciones.
- Motor de reglas en código: calcula cada indicador a partir de la decisión, sin pasar por la IA.
- La IA narra y justifica; el código decide los números.

**Cómo usa la IA.**
- Diálogo entre personajes que reaccionan unos a otros, no solo a la decisión del jugador.
- Interpretación de texto libre: el jugador escribe su propuesta, Claude la clasifica en acciones del catálogo y valora su impacto según las reglas. Así la entrada es libre y el resultado es controlable.
- Resumen final y explicación de los compromisos.

**Cobertura de la demo.** Dos situaciones, cinco perfiles, decisiones por opciones o por texto libre, indicadores diferenciados por perfil, y diálogo generado en directo.

**Esfuerzo en 24 h: medio-alto.** La parte de chat es sencilla; lo que cuesta es el motor de reglas y la coherencia entre personajes. Conviene fijar un guion de demo y dos situaciones cerradas para la presentación.

**Riesgos.**
- Respuestas incoherentes o demasiado largas: limitar la longitud y validar la salida con esquema.
- Coste de tokens si hay muchas llamadas: agrupar los turnos de los personajes en una sola llamada por ronda.
- Texto libre fuera de tema: el clasificador debe poder responder «no aplicable» y pedir otra propuesta.

**Factor «wow».** Los personajes reaccionan entre ellos. El jugador ve el conflicto desde dentro y nota el enfado de un perfil en tiempo real.

---

### Propuesta 3 — «Nit a la plaça» (mirada de género y seguridad percibida, PWA)

**Concepto.** Experiencia de caminada nocturna por un itinerario corto de seis a ocho puntos. En cada punto, el jugador decide qué medida aplicar: iluminación, horario de una actividad, patrulla, poda de arbustos, presencia de terrazas o un punto de atención. El perfil principal es una mujer que vuelve de noche; la experiencia muestra también cómo la misma medida puede tranquilizar a unos perfiles y molestar a otros (por ejemplo, más vigilancia da sensación de control a algunos, pero presiona a los jóvenes que usan el espacio).

**Qué hace el producto.** Partida de 10 minutos. Un panel muestra la seguridad percibida por cada perfil, y la conversación final explica el porqué.

**Stack propuesto.**
- Cliente: PWA con React y Vite (o SvelteKit), instalable en la pantalla de inicio, con service worker para la carga sin conexión de la escena.
- Geolocalización: opcional, con el API del navegador. No se guarda ningún dato de ubicación real.
- Backend: Node o Python, pequeño.
- IA: Claude API (modelo previsto: `claude-opus-5-5`), desde el backend.

**Arquitectura.** La PWA descarga una escena en JSON (generada por la IA y validada). El backend guarda la escena, aplica las reglas de los indicadores y devuelve el resultado. La IA no calcula nada, solo escribe.

**Cómo usa la IA.**
- Genera las escenas nocturnas (puntos, descripciones, situaciones) a partir de un catálogo de tipos de espacio.
- Simula cómo percibe cada perfil la medida elegida.
- Escribe la explicación final y, opcionalmente, una narración en primera persona de la caminada.

**Cobertura de la demo.** Dos situaciones (dos puntos del itinerario), tres o más perfiles, decisiones con opciones, efectos diferenciados en la percepción de seguridad, e IA generando escenas y reacciones.

**Esfuerzo en 24 h: medio.** Es la opción más barata de publicar, porque no hay tiendas de aplicaciones de por medio. La parte delicada es el diseño de contenido.

**Riesgos.**
- Tema sensible: el juego debe centrarse en el espacio, no en las personas. Los prompts deben evitar estereotipos sobre grupos (jóvenes, personas migrantes, etc.) y el equipo debe revisar las escenas antes de la demo.
- En iOS, la geolocalización desde una PWA es limitada: la demo no debe depender de ella.
- Sin tiendas de aplicaciones, la instalación depende del navegador. Hay que comprobar cómo se ve la instalación en el dispositivo de la demo.

**Factor «wow».** Una linterna en pantalla que ilumina cada punto del recorrido y muestra cómo cambia la sensación de seguridad al cambiar la luz.

---

### Propuesta 4 — «So i neteja» (sensores del móvil como entrada del juego)

**Concepto.** El jugador usa el móvil para medir el entorno real de su calle, o de un lugar que elija: el micrófono da un nivel de ruido aproximado y la cámara puede fotografiar el estado de limpieza de un espacio. Esos datos alimentan la situación que la IA genera y las decisiones posteriores (horarios de carga y descarga, limpieza, señalización, medidas de ruido). El juego se apoya en la realidad del lugar, no solo en una ficción.

**Qué hace el producto.** Primero, un paso de medición (30 segundos de micrófono y, opcionalmente, una foto). Después, dos situaciones basadas en esos datos, con decisiones y efectos por perfil.

**Stack propuesto.**
- Cliente: Flutter, con los paquetes de micrófono y cámara.
- Backend: Python con FastAPI.
- IA: Claude API (modelo previsto: `claude-opus-5-5`); para la foto, el mismo modelo con entrada de imagen.

**Arquitectura.** El cliente calcula el nivel de ruido localmente y no envía audio, solo un valor. La foto, si se usa, se envía al backend sin metadatos de ubicación y se descarta después del análisis. El backend genera la situación con esos datos y devuelve decisiones y efectos.

**Cómo usa la IA.**
- Interpreta la foto de limpieza (residuos, contenedores, grafitis) y la traduce en un nivel de limpieza.
- Genera la situación a partir de las medidas.
- Simula la reacción de cada perfil y explica los efectos.

**Cobertura de la demo.** Dos situaciones basadas en datos del entorno, tres o más perfiles, decisiones, efectos diferenciados, e IA en la interpretación de imagen y en la generación.

**Esfuerzo en 24 h: medio-alto.** Permisos, medición, fallback y análisis de imagen. Hay que tener un plan B con valores de ejemplo si el sensor no responde.

**Riesgos.**
- Precisión del micrófono: el valor no está calibrado y no es un nivel de decibelios oficial. El juego debe usarlo solo como nivel relativo (bajo, medio, alto) y decirlo en pantalla.
- Privacidad: no grabar voz, no guardar fotos con personas ni matrículas, y pedir permiso explícito.
- Diferencias entre Android e iOS en permisos y acceso al micrófono: probar en los dos antes de la demo, si es posible.

**Factor «wow».** El jugador mide su propia calle con el móvil y la partida se construye con esos datos. El resultado se siente real.

---

### Propuesta 5 — «Carrer per a tothom» (accesibilidad y movilidad a partir de una foto)

**Concepto.** El jugador fotografía un tramo de calle real (o elige una de las seis imágenes de ejemplo que incluye la app) con obstáculos: vehículos en la acera, terrazas que cortan el paso, un bordillo sin rebaje, un contenedor en mitad de la acera. La IA analiza la imagen, identifica los obstáculos y genera una situación jugable. El jugador decide qué hacer y ve el efecto sobre cinco perfiles: persona mayor, persona con cochecito, persona en silla de ruedas, persona con visión reducida, comerciante.

**Qué hace el producto.** Partida de 10 minutos a partir de una foto o un ejemplo. Al final, una tabla muestra quién puede pasar por el tramo y quién no, según cada decisión.

**Stack propuesto.**
- Cliente: Flutter, con cámara y selector de imágenes.
- Backend: Python con FastAPI, para llamadas a la IA y almacenamiento temporal.
- IA: Claude API con entrada de imagen (modelo previsto: `claude-opus-5-5`).

**Arquitectura.** La imagen se envía al backend, se analiza y se descarta. Claude devuelve una lista de obstáculos con su posición relativa, y un esquema de situación. El motor de reglas calcula los efectos por perfil.

**Cómo usa la IA.**
- Análisis visual de la foto: identifica obstáculos y su tipo.
- Genera la situación y las opciones a partir de lo que ve.
- Explica el efecto sobre cada perfil desde su propia experiencia del espacio.

**Cobertura de la demo.** Dos situaciones (dos fotos o una foto y una de ejemplo), cinco perfiles, decisiones, efectos diferenciados e IA de imagen real.

**Esfuerzo en 24 h: medio.** La parte de cámara es sencilla. Lo que hay que cuidar es el contenido de las reglas y la interfaz de accesibilidad.

**Riesgos.**
- Precisión visual: la IA no mide centímetros ni anchura de aceras. El juego debe decirlo y no usarse como herramienta de decisión urbanística.
- Privacidad: avisar al usuario de que no debe fotografiar personas; no guardar las fotos; difuminar caras antes de enviarlas si el tiempo lo permite.
- Dependencia de conexión: tener las seis imágenes de ejemplo ya cargadas en la app como plan B.

**Factor «wow».** La foto del propio jugador se convierte en el tablero de juego. Es la propuesta más memorable de la lista.

---

## 3. Comparativa de la IA en cada propuesta

| Propuesta | Función de la IA | Tipo de entrada | Salida que ve el jugador |
|---|---|---|---|
| 1 Plànol viu | Situaciones por punto, reacciones, resumen | Texto (ficha del punto) | Tarjetas de situación y resumen |
| 2 Ronda de veïns | Diálogo entre personajes, interpretación de texto libre | Texto libre del jugador | Chat de la asamblea |
| 3 Nit a la plaça | Escenas nocturnas, percepción por perfil | Catálogo de tipos de espacio | Escena y panel de seguridad |
| 4 So i neteja | Análisis de imagen, generación de situación | Imagen y nivel de ruido | Situación y efectos |
| 5 Carrer per a tothom | Análisis de imagen, obstáculos, efectos por perfil | Imagen | Situación y tabla de accesibilidad |

---

## 4. Supuestos y puntos no verificados

- **No he probado ningún SDK, framework ni API.** Las versiones y nombres de paquetes de cada stack hay que comprobarlos antes de empezar.
- **Modelo de Claude:** la propuesta usa `claude-opus-5-5` por ser el modelo por defecto indicado para este proyecto. No he medido coste ni latencia por llamada; hay que medirlos con la primera demo.
- **Datos de Lleida:** no he verificado si el Ajuntament publica datos abiertos utilizables para los puntos del mapa o las fichas de espacio. Esa comprobación la hace el equipo, o se usan datos ficticios etiquetados como ilustrativos.
- **Calibración del micrófono (propuesta 4):** el valor de ruido es aproximado y no está calibrado.
- **Permisos de móvil:** el comportamiento de micrófono, cámara y geolocalización en iOS y Android no está probado.
- **Equipo:** la elección depende de la experiencia del equipo con cada stack, que no conozco.

## 5. Decisiones que dejo abiertas

- Qué barrio o ciudad usar como escenario (propuesta 1), o si basta con un escenario genérico.
- Si la demo se presenta en un solo móvil o en un proyector con el móvil conectado.
- Si la propuesta 5 se hace con fotos reales o solo con las de ejemplo para la demo.
