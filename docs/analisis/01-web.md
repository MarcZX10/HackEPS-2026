# Opciones web — «Convivència en joc» (HackEPS 2026)

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](../README.md) y en [docs/juego/](../juego/README.md).

Ángulo: aplicación web · Fecha: 2026-11-28

---

## 0. Qué pide el reto y qué nos obliga a todos

Del PDF «Repte HackEPS 2026» (Ajuntament de Lleida, Serveis Digitals):

- **Demo mínima (pág. 4):** 2 situaciones de convivència o civisme; 3 o más perfiles con intereses distintos; decisiones de la persona usuaria; efectos diferenciados por perfil o indicador; **uso real de IA**.
- **Formato:** producto funcional y demostrable. Mockups, idea conceptual, presentación o vídeo **no bastan** (pág. 2).
- **IA:** obligatoria y con función real, no decorativa. El uso concreto es libre.
- **Sin dataset ni arquitectura predefinidas.** Perfiles y situaciones serán ficticios o generados. Si se usa cualquier dato real de Lleida, debe ser público y citado; no tenemos ninguno en el workspace.
- **No es un trivial.** El reto quiere que la persona aprenda experimentando consecuencias, no que repase normas de civisme (pág. 3).

### Indicadores y perfiles comunes a todas las opciones

- **Indicadores** (el PDF da la lista como orientativa): convivència, satisfacció, seguretat percebuda, inclusió, activitat, soroll, neteja, cost, ús de l'espai. Cada propuesta usa entre 6 y 9.
- **Perfiles mínimos:** veí/veïna, jove, comerciant, dona que usa l'espai de nit, persona gran o amb mobilitat reduïda (lista del PDF, pág. 1).

### Principio de diseño compartido

Todas las opciones deberían separar dos capas:

1. **Motor de efectos:** aplica los cambios a indicadores y perfiles. Valida el JSON que llega de la IA contra un esquema, limita los deltas a un rango (por ejemplo, de −3 a +3) y deja el resultado reproducible.
2. **Capa de IA:** genera situaciones, perfiles, textos y reacciones, y propone efectos *dentro* de esos rangos.

Así la IA participa de verdad (sin ella no hay situaciones ni efectos), y un fallo puntual del modelo no rompe la demo. Es la regla que más riesgo quita en 24 h.

### Restricciones de la API de Claude que afectan al diseño

Verificado con la skill `claude-api` (tabla de modelos cacheada el 2026-11-03). **Comprobad los precios en la página oficial antes de presupuestar.**

| Modelo | ID | Entrada / salida ($/MTok, orientativo) | Cuándo encaja |
|---|---|---|---|
| Opus 5.5 | `claude-opus-5-5` | $4 / $20 | Generación de escenas y análisis final: el de mayor calidad de los tres |
| Sonnet 5.5 | `claude-sonnet-5-5` | $2 / $10 | Equilibrio entre calidad, latencia y coste; diálogos en rol |
| Haiku 5.5 | `claude-haiku-5-5` | $0,10 / $0,50 | Reacciones masivas y cortas, y generación en lote |

- **Salida estructurada:** `output_config.format` con JSON schema, o *tool use* con `strict: true`.
- **`tool_choice` forzado no se admite** en Opus 5.5 ni en Sonnet 5.5 (`any` y `tool` devuelven 400). Hay que usar `auto` con una instrucción clara, o salida estructurada.
- **Thinking:** en Opus 5.5 no se puede desactivar (400). Se controla con `output_config.effort` (por defecto `medium`). En Sonnet 5.5, `{type: "disabled"}` también da 400.
- **Streaming:** disponible; recomendable para escenas largas y para mostrar reacciones en vivo.
- **Prefill del asistente:** no admitido en la familia 4.6+ y 5.x.
- **Antes de leer `content`,** comprobar `stop_reason`; si es `refusal`, hay que tratarlo como caso aparte.

---

## 1. Plaça Viva — simulador de escena por turnos

**Concepto.** Una plaza concreta (terraza, pista deportiva, bancos, paso de carrito). En cada turno, la IA genera una situación de conflicto (por ejemplo: la terraza ocupa el paso de la persona mayor; la pista de patinaje suena hasta las 22:30; un grupo de jóvenes ocupa el banco de siempre). La persona usuaria elige una de tres medidas (horario de música, iluminación, mediador de barrio, nuevo banco, multa, etc.). El motor aplica los efectos y cada perfil reacciona con sus propias palabras.

**Flujo de juego.**
1. Pantalla de escena: texto de la situación y un plano SVG simple de la plaza.
2. Elección entre 3 medidas, cada una con una descripción breve.
3. El motor calcula los deltas por indicador y por perfil.
4. Reacciones de los 5 perfiles (una frase y un estado de ánimo cada una).
5. Gráfico de indicadores y comparativa «quién gana / quién pierde».
6. Siguiente situación. Al final, la IA escribe «lo que ha pasado en vuestra plaza».

**Stack.**
- Frontend: Next.js (App Router) + TypeScript + Tailwind; Zustand para el estado de partida; Recharts para gráficos.
- Backend: Route Handlers de Next.js (mismo proyecto).
- Base de datos: SQLite (vía Prisma o better-sqlite3) para partidas, turnos y caché de escenas generadas. Es opcional: el MVP puede funcionar con estado en memoria.
- IA: SDK oficial `@anthropic-ai/sdk`. `claude-opus-5-5` para generar la escena y los efectos propuestos (salida estructurada); `claude-haiku-5-5` para las 5 reacciones, en paralelo.

**Arquitectura y flujo de datos.**
```
UI (Next.js) ──POST /api/turn──▶ servicio de escena
                                  │ Claude Opus 5.5 → JSON: situación + 3 medidas
                                  │   (efectos por perfil e indicador, en rango)
                                  ▼
                         validador (Zod) → motor de efectos (determinista)
                                  │
                                  ├─ Claude Haiku 5.5 ×5 (reacciones, en paralelo)
                                  ▼
                         respuesta al cliente → SQLite (turno guardado)
```

**Cómo usa la IA.**
- Genera la situación y las tres medidas, con sus efectos propuestos por perfil.
- Genera las reacciones de cada perfil, coherentes con los efectos que realmente se aplicaron.
- Escribe el resumen final de la plaza.
- Sin IA no existe la situación siguiente: es uso real.

**Cobertura de la demo mínima.**
- 2 situaciones: las dos primeras escenas (o dos semillas guardadas más una generada en directo).
- 5 perfiles (el PDF pide 3 o más).
- Decisiones: elección entre 3 medidas en cada turno.
- Efectos diferenciados: tabla visible por perfil e indicador tras cada decisión.
- IA real: las escenas y las reacciones se generan en el momento.

**Esfuerzo en 24 h: medio.** Es la opción más directa de construir de punta a punta. Calculad unas 16–20 h de trabajo efectivo para dos personas, con el motor y la UI en paralelo.

**Riesgos.**
- El modelo propone efectos incoherentes. Mitigación: rangos cerrados, validación con Zod y un motor que normaliza.
- Dos llamadas por turno suman latencia. Mitigación: paralelizar las reacciones y precalentar la primera escena.
- La demo depende de la red y de la API. Mitigación: un juego de escenas de respaldo guardado en SQLite.
- Tono moralizante. Mitigación: instrucciones de estilo en el prompt y una revisión manual de las escenas de respaldo.

**Factor «wow».** El plano de la plaza que cambia en cada turno, y las reacciones de cada perfil con su propia voz.

---

## 2. Mediació — chat de mediación con perfiles en rol

**Concepto.** La persona usuaria actúa de mediadora de un conflicto de barri. Cuatro perfiles conversan con ella y entre ellos: un vecino que se queja del ruido, un joven que quiere la pista, un comerciante que depende de la terraza y una persona mayor que no puede pasar con el carrito. Cada propuesta suya se evalúa y produce efectos sobre los indicadores. La partida termina con un acuerdo o con una ruptura.

**Flujo de juego.**
1. Elección de caso (2 conflictos).
2. Chat multiperfil: cada personaje responde en rol, con *streaming*.
3. La persona usuaria escribe una propuesta libre o elige una de cuatro sugerencias.
4. La IA evalúa la propuesta llamando a una herramienta `registrar_efecto` con deltas por perfil, indicador y justificación.
5. Panel de indicadores y frase de reacción de cada perfil.
6. Cierre: acuerdo, acuerdo parcial o ruptura, con resumen.

**Stack.**
- Frontend: React + Vite + TypeScript, con Tailwind. El chat recibe el flujo por SSE.
- Backend: Node (Express o Fastify) con el SDK `@anthropic-ai/sdk`. Es la opción más clara para el streaming.
- Base de datos: no imprescindible. Estado de partida en servidor y copia en `sessionStorage`. SQLite si queréis guardar el historial de mediaciones.
- IA: `claude-sonnet-5-5` para los personajes en rol (rápido y con buen rol); `claude-opus-5-5` como juez de propuestas, si el tiempo lo permite.

**Arquitectura y flujo de datos.**
```
Chat (React) ──SSE /api/chat──▶ orquestador de rol
                                  │ 4 prompts de sistema (uno por perfil)
                                  │ historial común con etiquetas de perfil
                                  │ resumen periódico para no crecer sin límite
                                  ▼
                              Claude Sonnet 5.5 (stream)

Propuesta ──POST /api/evaluate──▶ juez
                                  │ Claude (tool `registrar_efecto`, tool_choice `auto`)
                                  ▼
                         validador → motor de indicadores → estado de partida
```

**Cómo usa la IA.**
- Mantiene cuatro personajes en rol que contestan a la persona usuaria y entre ellos.
- Evalúa cada propuesta y devuelve los efectos mediante una herramienta con `strict: true`.
- Escribe el resumen final de la mediación.

**Cobertura de la demo mínima.**
- 2 situaciones: los dos casos de conflicto.
- 4 perfiles, más si hace falta.
- Decisiones: propuestas de la persona usuaria, libres o de botón.
- Efectos diferenciados: la evaluación distingue a cada perfil y lo justifica.
- IA real: conversación en directo y evaluación de propuestas.

**Esfuerzo en 24 h: medio-alto.** El streaming multiperfil y la evaluación consistente son lo que más tiempo consume. Recomendable sólo si el equipo ha hecho ya algo de streaming con la API.

**Riesgos.**
- Los personajes se salen del rol o son demasiado complacientes. Mitigación: prompts de sistema estrictos y ejemplos.
- La evaluación de propuestas es inconsistente entre casos parecidos. Mitigación: rúbrica explícita en el prompt y rangos limitados.
- Dos llamadas por turno y historial creciente elevan la latencia y el coste. Mitigación: resumen del historial y `effort` bajo para los personajes.

**Factor «wow».** Cuatro personajes que se contestan entre ellos en directo, y que cambian de postura según lo que proponga la persona usuaria.

---

## 3. Nit al barri — seguretat percebuda amb perspectiva de gènere

**Concepto.** Un recorrido nocturno por un barrio ficticio, representado en un mapa SVG con 8–10 puntos: parada de bus, parque, paso subterráneo, bar, plaza, calle con poca luz. La persona usuaria elige intervenciones con un presupuesto limitado (iluminación, patrulla, actividad cultural nocturna, refuerzo del transporte, etc.). Cada intervención cambia la seguridad percibida de perfiles distintos y genera efectos colaterales (ruido, coste, uso por parte de jóvenes, actividad comercial). Dos escenarios: un viernes y un martes a las 23:00.

**Flujo de juego.**
1. Generación de los perfiles del barrio: biografía breve, horarios y necesidades.
2. Recorrido: se muestra el mapa con la percepción de seguridad de un perfil elegido.
3. Intervención: la persona usuaria elige en qué punto y con qué medida, dentro del presupuesto.
4. La IA genera el testimonio de cada perfil sobre ese punto y el motor aplica los efectos.
5. Cambio de perfil en el mapa: el mismo barrio se ve de forma distinta según quién lo recorre.
6. Informe final con los equilibrios entre perfiles.

**Stack.**
- Frontend: React + Vite + TypeScript. Mapa en SVG propio, accesible por teclado.
- Backend: FastAPI (Python) con el SDK oficial `anthropic` para Python.
- Base de datos: SQLite para perfiles, puntos y decisiones.
- IA: `claude-haiku-5-5` para generar testimonios en lote por punto y perfil; `claude-sonnet-5-5` para el informe final y para revisar la coherencia de los testimonios.

**Arquitectura y flujo de datos.**
```
Mapa (React) ──POST /api/intervene──▶ FastAPI
                                        │ motor de reglas: sensibilidad de cada perfil por punto
                                        │ Claude Haiku 5.5 → testimonio + matiz del impacto (JSON)
                                        ▼
                                  SQLite (decisiones) → estado del mapa
Informe ──POST /api/report──▶ Claude Sonnet 5.5 → trade-offs entre perfiles
```

**Cómo usa la IA.**
- Genera los perfiles ciudadanos iniciales.
- Genera un testimonio por punto del mapa y perfil, con un matiz del impacto dentro de límites.
- Analiza las decisiones y escribe los trade-offs entre perfiles.

**Cobertura de la demo mínima.**
- 2 situaciones: los dos escenarios (viernes y martes).
- 5 perfiles.
- Decisiones: intervenciones dentro de un presupuesto.
- Efectos diferenciados: el mapa cambia según el perfil seleccionado.
- IA real: perfiles, testimonios y análisis generados.

**Esfuerzo en 24 h: medio.** El mapa y el motor son sencillos; el cuidado del contenido y la revisión de los testimonios consumen más tiempo de lo que parece.

**Riesgos.**
- Estereotipos o descripciones de violencia explícitas. Es un tema sensible. Mitigación: los testimonios describen percepciones y experiencias generales, sin detalles de agresiones; revisión manual antes de la demo.
- Uso de datos reales de seguridad del barrio sin fuente verificada. Mitigación: barrio ficticio y ningún dato real afirmado.
- Accesibilidad del mapa SVG. Mitigación: navegación por teclado y textos alternativos.

**Factor «wow».** El mismo barrio, de noche, se ve distinto según quién lo recorre; el mapa cambia al cambiar de perfil.

---

## 4. Urbanista de plaça — sandbox de mobiliari amb accessibilitat

**Concepto.** Un plano de plaza en cuadrícula (unas 20×14 celdas). La persona usuaria coloca elementos (bancos, papeleras, pista, terraza, árboles, iluminación, rampa, zona de juegos, punto de agua). En cada ronda, la IA plantea una petición del barrio («los vecinos piden silencio», «los jóvenes piden una pista», «el comercio pide terraza»). La persona usuaria ajusta el plano y pulsa «simular». Un motor determinista calcula ruido, sombra, cobertura de iluminación y rutas accesibles. La IA interpreta esas métricas por perfil y propone mejoras.

**Flujo de juego.**
1. Petición del barrio generada por la IA.
2. Edición del plano (arrastrar y colocar elementos).
3. Simulación: métricas deterministas y heatmap por perfil.
4. La IA lee las métricas y escribe el impacto por perfil, con justificación.
5. La IA propone un cambio concreto; la persona usuaria decide si lo aplica.
6. Siguiente ronda con una petición nueva.

**Stack.**
- Frontend: React + Vite + TypeScript, con canvas o SVG para el editor.
- Motor: TypeScript, con BFS o A* para la ruta accesible. Es lógica sin IA y debe estar bien probada.
- Backend: Node/Express con `@anthropic-ai/sdk`.
- Base de datos: no necesaria; exportación del plano en JSON.
- IA: `claude-opus-5-5` para interpretar las métricas y proponer cambios; `claude-sonnet-5-5` si el coste o la latencia lo exigen.

**Arquitectura y flujo de datos.**
```
Editor (React) ──POST /api/simulate──▶ Node
   plano en JSON + petición         │
                                    ├─ motor (determinista): ruido, sombra, luz, ruta accesible
                                    └─ Claude Opus 5.5 → impacto por perfil + propuesta (JSON)
                                    ▼
                         respuesta → heatmap por perfil en la UI
```

**Cómo usa la IA.**
- Genera las peticiones del barrio.
- Interpreta las métricas y escribe el impacto por perfil.
- Propone un cambio concreto del plano.
- Stretch: enviar una captura del plano como imagen para que la IA lo describa visualmente. Esto requiere probar la entrada de imagen antes de comprometerse.

**Cobertura de la demo mínima.**
- 2 situaciones: dos peticiones del barrio.
- 5 perfiles, incluidos la persona en silla de ruedas y la persona mayor (la ruta accesible las distingue).
- Decisiones: colocación de elementos.
- Efectos diferenciados: heatmap por perfil.
- IA real: lectura de métricas y propuestas.

**Esfuerzo en 24 h: alto.** Hay que construir el editor, el motor de métricas y el heatmap. Es la opción con más superficie técnica.

**Riesgos.**
- Alcance excesivo para 24 h. Mitigación: fijar el MVP en tres elementos y una métrica por perfil.
- Cálculo de rutas y sombra mal hecho. Mitigación: probar el motor con casos pequeños antes de la UI.
- La IA valora sin base. Mitigación: que sólo interprete métricas calculadas, no que mida ella misma.

**Factor «wow».** Un heatmap de accesibilidad que cambia al mover un banco, con una propuesta de la IA que se puede aplicar con un clic.

---

## 5. Cartes del carrer — baralla de situacions (PWA mòbil)

**Concepto.** Partidas cortas de 2–5 minutos. Cada carta es una situación generada a partir de un tema del día (terraza, soroll, bicis en la acera, contenedores). Cada carta tiene tres opciones. Tras elegir, reaccionan cuatro perfiles y se actualiza el marcador de indicadores. Después de seis cartas, la IA escribe un informe de la plaza con sus equilibrios.

**Flujo de juego.**
1. Robar carta: situación y tres opciones.
2. Elegir opción: el motor aplica efectos.
3. Reacciones de cuatro perfiles y marcador.
4. Tras seis cartas, informe final con la IA.

**Stack.**
- Frontend: Next.js como PWA, o Vite + React con soporte PWA; TypeScript y Tailwind; Framer Motion para las transiciones.
- Backend: Route Handlers de Next.js.
- Base de datos: SQLite o Postgres (Supabase, si el equipo ya lo usa) para la baraja cacheada.
- IA: `claude-haiku-5-5` para generar cartas en lote (la Message Batches API va al 50 % de coste, según la skill); `claude-haiku-5-5` en vivo para el tema del día; `claude-sonnet-5-5` para el informe final.

**Arquitectura y flujo de datos.**
```
Script de lote ──Message Batches API──▶ Claude Haiku 5.5 ──▶ SQLite (baraja)
App (PWA) ──GET /api/deck──▶ cartas cacheadas
          ──POST /api/resolve──▶ motor de efectos → reacciones (Haiku 5.5)
          ──POST /api/report──▶ Claude Sonnet 5.5 (stream)
```

**Cómo usa la IA.**
- Genera la baraja en lote y, si hace falta, cartas en vivo según el tema del día.
- Genera las reacciones de cuatro perfiles.
- Escribe el informe final.

**Cobertura de la demo mínima.**
- 2 situaciones: dos cartas.
- 4 perfiles.
- Decisiones: elección de una de tres opciones por carta.
- Efectos diferenciados: marcador por perfil e indicador.
- IA real: cartas nuevas y reacciones.

**Esfuerzo en 24 h: bajo-medio.** Es la más sencilla de construir de extremo a extremo y la que menos riesgo técnico tiene.

**Riesgos.**
- Percepción de «trivial» o quiz. El PDF lo descarta expresamente (pág. 3). Mitigación: presupuesto de recursos y alianzas entre perfiles, que obligan a renunciar a algo.
- La generación en lote no está lista a tiempo. Mitigación: generar en vivo como respaldo.

**Factor «wow».** Una baraja que se genera según lo que pasa en la plaza ese día, y un informe final personalizado. Es el más modesto de los cinco.

---

## 6. Resumen comparativo

| # | Proyecto | Esfuerzo 24 h | IA principal | Mecánica central | Riesgo principal | Factor «wow» |
|---|---|---|---|---|---|---|
| 1 | Plaça Viva | Medio | Opus 5.5 (escena y efectos); Haiku 5.5 (reacciones) | Decidir entre 3 medidas en una escena generada | Efectos incoherentes | Medio-alto |
| 2 | Mediació | Medio-alto | Sonnet 5.5 (rol); Opus 5.5 (juez) | Negociar con 4 personajes en directo | Rol y evaluación inconsistentes | Alto |
| 3 | Nit al barri | Medio | Haiku 5.5 (testimonios); Sonnet 5.5 (informe) | Intervenir en un mapa nocturno con presupuesto | Tono sensible y estereotipos | Medio-alto |
| 4 | Urbanista de plaça | Alto | Opus 5.5 (lectura y propuestas) | Diseñar el mobiliario de una plaza | Alcance excesivo | Alto |
| 5 | Cartes del carrer | Bajo-medio | Haiku 5.5 (lote y reacciones); Sonnet 5.5 (informe) | Baraja de situaciones | Percepción de trivial | Medio |

---

## 7. Recomendación

- **Base recomendada: Plaça Viva (1).** Es la que mejor cubre los cinco puntos de la demo con menos riesgo, y su motor de efectos sirve de base para cualquier otra opción.
- **Añadir la mecánica de chat de Mediació (2)** si el equipo tiene experiencia con streaming. Es el mayor «wow» de IA del conjunto. Como segunda pantalla dentro de la misma app, no como producto aparte.
- **Evitar Urbanista (4)** salvo que el equipo tenga experiencia con canvas y rutas. Su alcance es el más difícil de recortar en 24 h.
- **Cartes (5)** es el plan B más seguro, pero corre el riesgo de parecer un trivial.

### Qué no sabemos (y dónde mirarlo)

- No sabemos el tamaño ni la experiencia del equipo que construirá la propuesta. Las estimaciones de esfuerzo son una valoración nuestra, no un dato medido.
- El PDF no dice si la demo debe estar desplegada en línea o puede ser local. Conviene preguntarlo a la organización (Ajuntament de Lleida / Serveis Digitals). Si la demo depende de la red, hay que tener un juego de respaldo guardado.
- No sabemos qué presupuesto de API ni qué clave tendrá el equipo. Los precios de la tabla son orientativos (cacheados el 2026-11-03); hay que consultarlos en la página oficial de precios.
- Para información del propio Ajuntament de Lleida o del Pacte per la Convivència, el reto no incluye datos. Cualquier dato externo debe comprobarse en la fuente oficial.
