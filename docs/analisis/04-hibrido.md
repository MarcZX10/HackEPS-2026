# 04 — Opciones híbridas y físicas

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](../README.md) y en [docs/juego/](../juego/README.md).

Reto: «Convivència en joc» (Ajuntament de Lleida, Serveis Digitals, HackEPS 2026).
Ángulo de este análisis: soluciones híbridas y poco convencionales (multijugador en tiempo real, mesa o pantalla táctil, bots de mensajería, voz, hardware, kiosco).

Las horas son estimaciones de este análisis, no medidas. Suponen un equipo de 3 o 4 personas en unas 24 h con paradas.

---

## 1. Resumen y recomendación

Propongo seis proyectos (A–F). Todos cumplen los cinco puntos de la demo del PDF y usan IA en un papel real: convertir decisiones libres en consecuencias sobre perfiles e indicadores.

- **Recomendación principal: Proyecto A, «Plaça Mediadora».** Una pantalla compartida (proyector o TV) más los móviles del público como mandos, tipo asamblea vecinal. Es el que mejor muestra el objetivo del reto (ver las consecuencias de la decisión de cada uno sobre el resto), con menos piezas que puedan fallar.
- **Añadido opcional: Proyecto E, «Sonòmetre viu».** Un ESP32 con micrófono mide el ruido real de la sala y lo mete en el juego. Solo tiene sentido si el hardware está en mano el primer día.
- **Plan B si falla la red del recinto: Proyecto C, «Veïnatge».** Un bot de Telegram funciona por internet y no depende de la Wi-Fi local. Pierde el componente de sala compartida.

---

## 2. Lo que la demo debe mostrar y cómo lo cubre cada proyecto

Requisitos del PDF (apartado «Avaluació: Demo final»):

| # | Requisito | Qué se verá en la demo (común a todos los proyectos) |
|---|-----------|------------------------------------------------------|
| 1 | Dos situaciones de convivencia o civismo | S1: terraza de bar en una plaza estrecha. S2: pista de skate junto a un parque con banco e iluminación deficiente (ver sección 3). |
| 2 | Tres o más perfiles con intereses distintos | Cinco perfiles con intereses y sensibilidades propias. |
| 3 | Decisiones o acciones de la persona usuaria | El público elige o propone medidas (votación, chat, voz, arrastre en plano, pulsación en kiosco). |
| 4 | Efectos diferentes sobre perfiles e indicadores | Tras cada decisión, cada perfil cambia de forma distinta y los indicadores se mueven. Siempre hay ganadores y perdedores parciales. |
| 5 | Uso real de la IA | Un motor de consecuencias con un LLM genera los impactos a partir de la decisión, y el estado del juego cambia con esos resultados. No es decorativo. |

---

## 3. Modelo común (lo comparten todos los proyectos)

**Perfiles (5):**
- **Vecino/a de la plaza:** quiere tranquilidad y limpieza; le molestan el ruido y las aglomeraciones.
- **Joven:** quiere espacio para encontrarse y actividad; le molesta que le echen sin alternativa.
- **Comerciante:** quiere clientela y terraza; le preocupan los costes y las restricciones de horario.
- **Mujer que usa el espacio de noche:** quiere sentirse segura; le importan la iluminación, la visibilidad y la presencia de otras personas.
- **Persona mayor o con movilidad reducida:** quiere pasos libres, bancos y accesibilidad; le afectan los obstáculos y el ruido nocturno.

**Indicadores (9):** convivencia, satisfacción, seguridad percibida, inclusión, actividad, ruido, limpieza, coste, uso del espacio.

**Situaciones de la demo (propuesta):**
- **S1, terraza en plaza estrecha:** el bar pide ampliar la terraza; hay vecinos que duermen mal, jóvenes sin sitio para estar y un paso peatonal que la terraza reduce.
- **S2, pista de skate y parque de noche:** la pista atrae actividad y ruido; hay un banco mal iluminado y una persona mayor que pide un camino accesible.

Las dos situaciones son ficticias. No las presento como datos de Lleida.

**Modelo de consecuencias (común):**
- Cada decisión se envía a un LLM junto con el estado de la escena. El modelo devuelve JSON: impacto por perfil, delta por indicador (acotado, p. ej. entre −10 y +10), una frase en primera persona de cada perfil y una justificación breve.
- El servidor valida el JSON con un esquema y limita los rangos antes de aplicar nada. Si la respuesta no es válida, se reintenta.
- Los números son parámetros de simulación didáctica, no datos reales. **Hay que decirlo en la demo** para no vender el simulador como predicción.

---

## 4. Proyectos

### A. «Plaça Mediadora» — asamblea vecinal en tiempo real (recomendado)

**Concepto.** Una pantalla compartida muestra la plaza, la situación y los cinco perfiles con sus indicadores. Cada persona entra desde el móvil escaneando un QR, toma un perfil o vota en nombre de uno, y propone o vota una medida. Un agente mediador recoge los argumentos en texto libre, los convierte en efectos y, al final, propone un compromiso que intenta minimizar el daño al peor perfil afectado.

**Stack.**
- Servidor: Node.js LTS con Socket.IO y el SDK oficial de Anthropic (TypeScript).
- Pantalla: web React + Vite con gráficos SVG o Chart.js.
- Mando: la misma app como PWA en la ruta `/mando`, sin instalación.
- Modelos: `claude-sonnet-5-5` para consecuencias y mediación; `claude-haiku-5-5` para frases de perfil (menos latencia).

**Arquitectura (realtime).**
- Servidor autoritativo: el estado de la partida (situación, ronda, propuestas, votos, indicadores) vive solo en el servidor.
- Salas con código corto. Eventos principales: unirse a sala, proponer, votar, resultado de ronda, siguiente situación.
- La pantalla y los móviles son clientes suscritos por WebSocket (Socket.IO reconecta solo).
- La clave de la API nunca llega al cliente: todas las llamadas al LLM salen del servidor.
- Flujo de una propuesta: texto → LLM (salida en JSON) → validación → aplicar al estado → difusión a todos los clientes.

**Uso de la IA.**
1. **Motor de consecuencias:** interpreta una propuesta libre ("cerramos la pista a las 22 h y ponemos luz") y devuelve impactos por perfil e indicador.
2. **Voces de perfil:** cada perfil reacciona en primera persona tras cada resultado.
3. **Mediador:** resume el debate de la sala y propone un compromiso con su coste estimado para cada perfil.

**Cobertura de la demo.**
- Situaciones S1 y S2 pregrabadas en el guion y, si hay tiempo, variaciones generadas por IA.
- Cinco perfiles con indicadores propios; los móviles permiten jugar con 3 o más personas.
- Decisiones por votación en móvil; efectos visibles en barras y en las frases de los perfiles.
- IA real: cada respuesta del LLM cambia el estado de la partida.

**Esfuerzo estimado.** Unas 20 h-persona: realtime 6, pantalla 6, mando móvil 4, prompts y validación del motor 4.

**Riesgos.**
- Wi-Fi del recinto. Mitigación: router 4G o punto de acceso del portátil, y servidor accesible también por internet.
- Latencia del LLM. Mitigación: frases de perfil con Haiku y mensajes de espera en pantalla.
- JSON mal formado. Mitigación: esquema estricto, validación y reintento.
- Texto libre ofensivo en el móvil. Mitigación: filtro simple antes de enviar al LLM.
- Demasiados jugadores a la vez. Mitigación: límite de votantes por sala.

**Factor «wow».** El público vota con el móvil y ve en la pantalla cómo se reparten las consecuencias. Los perfiles reaccionan en primera persona.

---

### B. «Maqueta viva» — mesa o pantalla táctil con proyector

**Concepto.** Una pantalla táctil grande, o un proyector sobre una superficie, muestra un plano de la plaza con elementos: bancos, terraza, iluminación, fuente, pista de skate, parada de bus y parque infantil. El usuario arrastra elementos, cambia horarios con deslizadores y pulsa «simular». La IA lee el plano y los cambios y explica el efecto sobre cada perfil, que aparece como iconos sobre el mapa.

**Stack.**
- Interfaz: navegador a pantalla completa con Konva.js o PixiJS para el plano y arrastre táctil.
- Backend: Python con FastAPI y WebSocket.
- Modelo: `claude-sonnet-5-5` con visión, recibiendo la escena en JSON y una captura del plano.

**Arquitectura (realtime).**
- El plano es un JSON de elementos (tipo, posición, horario, estado). Cada cambio viaja por WebSocket al servidor y de ahí a la vista del proyector, para que la tableta y el proyector estén sincronizados.
- Al pulsar «simular», el servidor manda a la IA el JSON y la captura. La respuesta JSON se convierte en efectos (iconos y colores) sobre el plano.
- Sin visión por cámara en la base. Las fichas físicas con marcadores quedan como ampliación.

**Uso de la IA.** Razonamiento espacial y de contexto: detecta conflictos entre elementos (una terraza que deja un paso libre por debajo de un umbral configurable, luz insuficiente junto al banco) y explica el efecto sobre el perfil de movilidad reducida o sobre la seguridad percibida. El umbral de paso libre es un parámetro del juego, no una norma citada.

**Cobertura de la demo.** S1 y S2 como dos plantillas de plano; los cinco perfiles aparecen como iconos con su indicador; la decisión es el arrastre y el horario; los efectos se muestran diferenciados por perfil; la IA interpreta el plano.

**Esfuerzo estimado.** Unas 18 h-persona: plano interactivo 7, backend y sincronización 4, prompts y visión 4, pulido visual 3.

**Riesgos.**
- Proyector o mesa no disponibles el día de la demo. Mitigación: pantalla táctil de sobremesa como plan B.
- Calibración del proyector sobre la superficie.
- El modelo se equivoca al leer posiciones de la captura. Mitigación: que el JSON sea la fuente principal y la imagen solo complemento.
- Interfaz táctil incómoda en pantallas pequeñas.

**Factor «wow».** Arrastrar un banco al lado de la pista y ver cómo cambia la seguridad percibida de una mujer que usa el espacio de noche, o cómo se corta el paso accesible.

---

### C. «Veïnatge» — bots de mensajería con agentes ciudadanos

**Concepto.** El público habla por Telegram con cinco personajes-IA del barrio. Cada uno tiene personalidad, intereses y memoria de la conversación. El jugador propone medidas en el chat ("pondré bancos y cerraré la pista a las 22 h"), la IA traduce la propuesta en efectos y un tablero web muestra los indicadores en directo.

**Stack.**
- Python 3.12 con python-telegram-bot (Discord con discord.py como alternativa).
- Claude API: un prompt de sistema por perfil.
- SQLite para partidas y memoria de conversación.
- Tablero: FastAPI con WebSocket y Chart.js, o HTMX.

**Arquitectura (realtime).** El bot recibe mensajes por long polling, así que no hace falta dominio público. Un orquestador recibe el mensaje, decide qué perfiles responden (router), genera cada respuesta con el contexto de ese perfil y el motor de consecuencias actualiza los indicadores. El WebSocket solo sirve para empujar cambios al tablero.

**Uso de la IA.** Cinco agentes con estado propio; un router que decide quién responde; un motor de consecuencias en JSON; un narrador que resume cada ronda.

**Cobertura de la demo.** Dos situaciones con eventos de inicio y eventos aleatorios; cinco perfiles diferenciados; decisiones libres escritas en el chat; efectos visibles en el tablero.

**Esfuerzo estimado.** Unas 15 h-persona: bot y router 5, agentes y prompts 5, tablero 3, pruebas 2.

**Riesgos.**
- Fricción: el público tiene que tener Telegram. Mitigación: QR al bot y varios móviles del equipo para la demo.
- Coste de API por mensaje. Mitigación: límite de mensajes por jugador y modelo Haiku para la mayoría de respuestas.
- Los agentes se salen del personaje. Mitigación: prompts cerrados y validación de la salida.
- El texto es el único medio de entrada, así que hay menos sensación de juego físico.
- **WhatsApp no es viable** en 24 h: la API oficial exige cuenta de empresa verificada.

**Factor «wow».** Conversaciones con personajes que se enfadan, se ponen de acuerdo o piden algo distinto al jugador.

---

### D. «Parla amb la ciutat» — voz (STT y TTS)

**Concepto.** Un portátil o kiosco con micrófono. El público habla con un «mediador de la plaza» y con dos o tres vecinos. Plantea medidas de viva voz, los vecinos responden en voz alta y la pantalla muestra los indicadores. Ejemplo de escena: un vecino se queja del ruido y el jugador tiene que mediar.

**Stack.**
- Captura y reconocimiento: Web Speech API en el navegador para prototipo rápido, o Whisper (faster-whisper en local) si hace falta más robustez.
- Diálogo y decisiones: `claude-haiku-5-5` para latencia baja, `claude-sonnet-5-5` para interpretar la decisión.
- Síntesis: Piper en local, o voz del navegador. Hay que comprobar si Piper tiene voz catalana; si no, usar castellano.
- Backend: Node.js o Python con WebSocket para audio y estado.

**Arquitectura (realtime).** El navegador capta el audio y lo envía por WebSocket al servidor (o se usa Web Speech en el cliente). El texto va al LLM con el estado de la escena. La respuesta trae el diálogo y el JSON de efectos. El diálogo pasa a TTS, el audio vuelve al navegador y la pantalla actualiza los indicadores.

**Uso de la IA.** Reconocimiento de voz (Whisper o Web Speech), diálogo de personajes, interpretación de la decisión en lenguaje hablado y síntesis de voz. La decisión llega de voz, no de un menú.

**Cobertura de la demo.** Dos situaciones; tres o más voces diferenciadas por perfil; decisiones habladas; efectos en pantalla; IA real en cada paso.

**Esfuerzo estimado.** Unas 20 h-persona: cadena de audio 7, diálogo y prompts 6, interfaz e indicadores 5, pruebas 2.

**Riesgos.**
- Ruido de sala. Whisper incluye catalán, pero la calidad hay que medirla con audio del recinto, no darla por supuesta.
- Latencia de la cadena reconocimiento, LLM y síntesis. Hay que medirla en la demo antes de fijar un objetivo.
- Privacidad: grabar la voz de asistentes. Decisión de equipo: procesar sin almacenar el audio, y decirlo.
- Acentos y voces de TTS poco naturales.

**Factor «wow».** Hablarle a la plaza y que un vecino te conteste con voz y con su indicador subiendo o bajando.

---

### E. «Sonòmetre viu» — sensor de ruido con ESP32 (añadido a A o C)

**Concepto.** Un ESP32 con micrófono MEMS I2S (INMP441 u otro similar) mide el nivel sonoro de la sala en tiempo real. Ese nivel alimenta el indicador de ruido del juego: si la sala se pone ruidosa, el vecino de la plaza protesta y la plaza se «desborda». Sirve para que el público vea que el propio ruido de la sala cambia la partida.

**Stack.**
- Placa: ESP32 con Arduino o ESP-IDF; micrófono I2S.
- Transporte: MQTT (broker Mosquitto) o WebSocket hacia el backend de A.
- Backend: el mismo de A, con un canal extra para el sensor.
- Modelo: el LLM de A recibe ventanas de nivel y picos, no audio.

**Arquitectura.** El ESP32 calcula un nivel relativo (RMS en dBFS) y publica cada medio segundo. El backend lo agrega y lo empuja a la pantalla por WebSocket. Cuando se cruza un umbral, el motor de consecuencias genera una reacción de perfil.

**Uso de la IA.** El LLM convierte picos de ruido en consecuencias para perfiles (vecino, persona que duerme cerca, comercio) y decide cuándo se queja cada uno. Opcionalmente, un clasificador ligero distingue voces de ruido de tráfico; no lo daría por hecho en 24 h.

**Cobertura de la demo.** Por sí solo no cubre las dos situaciones ni las decisiones. Combinado con A aporta el indicador de ruido real y un efecto visible.

**Esfuerzo estimado.** Unas 8 h-persona si el hardware ya está en mano. Si hay que comprarlo, el plazo de envío puede ser el mayor riesgo.

**Riesgos.**
- Calibración: un micrófono de bajo coste da valores relativos, no un nivel en dB(A) homologado. Hay que presentarlo como indicativo.
- Falsos disparos por golpes o por la propia pantalla.
- Wi-Fi del recinto, igual que en A.

**Factor «wow».** Aplaudir en la sala y ver cómo el vecino de la plaza se queja en pantalla.

---

### F. «Quiosc de la plaça» — kiosco táctil para el público

**Concepto.** Una pantalla vertical táctil en un equipamiento, en modo kiosco a pantalla completa. Cada persona juega unos tres minutos con una situación, decide con botones y luego recibe un «recibo de consecuencias» con un QR para llevarse la partida al móvil. Los datos son agregados y anónimos: cómo han decidido las personas en conjunto.

**Stack.**
- Interfaz: PWA en Chromium en modo kiosco, con la base de A o B.
- Backend: Node.js con API REST y SQLite para decisiones agregadas.
- Modelo: `claude-haiku-5-5` para el recibo personal y `claude-sonnet-5-5` para el análisis agregado.

**Arquitectura.** El cliente táctil llama a la API. El servidor llama al LLM, guarda la decisión agregada y responde con el recibo. El análisis agregado del panel de la ciudad se genera a demanda con el LLM a partir de los recuentos. El realtime es opcional: sirve para mostrar el contador de decisiones en vivo.

**Uso de la IA.** Consecuencias por decisión, recibo personalizado en texto y resumen agregado de tendencias (qué medidas prefiere el público y a qué perfiles perjudica más cada una).

**Cobertura de la demo.** Dos situaciones; cinco perfiles con su efecto; decisión táctil; efectos diferenciados en el recibo; IA en cada paso.

**Esfuerzo estimado.** Unas 15 h-persona: interfaz táctil 6, backend y agregados 4, prompts 3, pulido 2.

**Riesgos.**
- Hardware táctil y soporte no disponibles. Mitigación: tablet en soporte o pantalla de sobremesa.
- Datos personales: no recoger nombre, correo ni imagen. Solo decisiones anónimas.
- Modo kiosco fácil de romper en un espacio público. Mitigación: bloqueo de navegación.
- Uso sin supervisión: dejar claro en pantalla que es un simulador.

**Factor «wow».** El recibo final con las consecuencias de tu decisión sobre cada perfil, y el panel con cómo ha decidido todo el público.

---

## 5. Comparativa

| Proyecto | Esfuerzo (h-persona, estimado) | Riesgo técnico | Dependencia de red local | Factor wow | Cobertura de la demo |
|----------|-------------------------------|----------------|--------------------------|------------|----------------------|
| A. Plaça Mediadora | ~20 | Medio | Sí (o servidor en internet) | Alto | Completa |
| B. Maqueta viva | ~18 | Medio-alto (proyector) | Sí | Alto | Completa |
| C. Veïnatge (Telegram) | ~15 | Bajo | No | Medio | Completa |
| D. Parla amb la ciutat (voz) | ~20 | Alto (ruido, latencia) | Parcial | Muy alto | Completa |
| E. Sonòmetre viu (ESP32) | ~8 + hardware | Medio-alto (hardware) | Sí | Alto | Parcial (añadido) |
| F. Quiosc de la plaça | ~15 | Bajo-medio | Sí | Medio | Completa |

**Recomendación:** A como base; E como añadido si el hardware está listo el primer día; C como plan B si falla la red.

---

## 6. Descartados

- **Realidad aumentada sobre la plaza real (AR).** Necesita un escenario o marcadores calibrados y no es reproducible en 24 h.
- **WhatsApp Business API.** Exige verificación de cuenta de empresa; no es viable en el plazo.
- **Mesa de arena con proyección y visión por cámara.** La calibración consume buena parte del tiempo. Se puede retomar como ampliación de B.

---

## 7. Preguntas abiertas

- Presupuesto y límites de la API del LLM para el evento.
- Hardware disponible: proyector, pantalla táctil, mesa, ESP32 y micrófonos.
- Wi-Fi del recinto: si es fiable o hay que llevar 4G o un punto de acceso propio.
- Si el público puede usar sus propios móviles y Telegram.
- Idioma de la demo: el reto está en catalán, pero este análisis está en castellano. Hay que decidir el idioma de la interfaz y de las voces.
- Reglas de privacidad para voz y datos de la demo: el equipo decide qué se guarda y qué no.
