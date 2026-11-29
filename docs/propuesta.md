# Propuesta: opciones web

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](README.md) y en [juego/](juego/README.md).

**Recomendación:** construir *Plaça Viva* (1) como base, añadir el chat de *Mediació* (2) como segunda pantalla y, si hay pantalla en la sala, el modo asamblea de *Plaça Mediadora* (6). Plan B: *Cartes del carrer* (5).

Datos estructurados de las 8 opciones: [datos/opciones-web.json](datos/opciones-web.json). Detalle completo: [analisis/01-web.md](analisis/01-web.md) y [analisis/04-hibrido.md](analisis/04-hibrido.md).

## Principios comunes

1. **La IA propone y el motor decide.** Una función pura aplica los efectos acotados (−3 a +3) y se puede probar con tests.
2. **Toda salida de la IA es JSON con esquema**, se valida con Zod y se recorta antes de aplicarla.
3. **Banco pregenerado** de 4–6 situaciones revisadas. En directo sólo se generan las reacciones, el debate, la mediación y la narración.
4. **Modo sin conexión probado:** banco pregenerado y, si cabe en el portátil, un modelo local (Ollama), todo detrás de una única interfaz de llamada.
5. **Panel de trazabilidad** con cada llamada a la IA (perfil, modelo, latencia y validación): es la prueba ante el jurado de que la IA es real.

## Las 8 opciones

| # | Nombre | Qué hace | Stack | IA | Esfuerzo | Wow |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Plaça Viva** | Plaza en SVG; la IA genera un conflicto por turno; eliges 1 de 3 medidas; 5 perfiles reaccionan; quién gana y quién pierde | Next.js, Tailwind, Zustand, Recharts, SQLite | Opus 5.5 escena · Haiku 5.5 reacciones | Medio | Medio-alto |
| 2 | **Mediació** | Haces de mediador en un chat con 4 personajes que discuten en directo; un juez IA evalúa tus propuestas | React + Vite, Fastify, SSE | Sonnet 5.5 personajes · Opus 5.5 juez | Medio-alto | Alto |
| 3 | **Nit al barri** | Mapa nocturno con presupuesto; el mapa de seguridad percibida cambia según el perfil (perspectiva de género) | React + Vite (PWA), FastAPI, SQLite | Haiku 5.5 testimonios · Sonnet 5.5 informe | Medio | Medio-alto |
| 4 | **Urbanista de plaça** | Editor de mobiliario en cuadrícula; mapa de calor de ruido, luz y accesibilidad; la IA propone cambios | React + canvas, A*, Node | Opus 5.5 | Alto | Alto |
| 5 | **Cartes del carrer** | Partidas de 2–5 min con cartas de situación y 3 opciones; informe final | Next.js PWA, Framer Motion, SQLite | Haiku 5.5 (Batches) · Sonnet 5.5 | Bajo-medio | Medio |
| 6 | **Plaça Mediadora** | Asamblea: pantalla compartida y móviles por QR que votan y proponen; un mediador IA busca el compromiso | Node + Socket.IO, React, ruta `/mando` | Sonnet 5.5 · Haiku 5.5 | ~20 h-persona | Alto |
| 7 | **Maqueta viva** | Plano táctil o proyectado; arrastras elementos y la IA explica el efecto por perfil | Konva/PixiJS, FastAPI + WebSocket | Sonnet 5.5 con visión | ~18 h-persona | Alto |
| 8 | **Quiosc de la plaça** | Kiosco de 3 min con recibo de consecuencias y QR; panel agregado anónimo | PWA en modo kiosco, Node, SQLite | Haiku 5.5 · Sonnet 5.5 | ~15 h-persona | Medio |

**Riesgos principales:** (1) efectos incoherentes; (2) personajes complacientes; (3) estereotipos en un tema sensible; (4) demasiado alcance; (5) que parezca un trivial; (6) la wifi del recinto; (7) que no haya hardware; (8) poco juego.

## Añadidos que se pueden enchufar

| Añadido | Aporta | Coste |
| --- | --- | --- |
| Voz (STT y TTS) | Hablar con los perfiles | Riesgo alto por el ruido de la sala |
| Sonòmetre viu (ESP32) | El ruido real de la sala entra en el juego | ~8 h más el hardware |
| Bot de Telegram | Plan B si falla la wifi local | ~15 h-persona |
| Recibo con QR | El jurado se lleva el resultado | Bajo |
| Modo asamblea | Cualquier opción se vuelve multijugador | ~6 h |

## Stack de la combinación recomendada

- **Lenguaje:** TypeScript en todo el proyecto.
- **Frontend y backend:** Next.js (App Router) con Tailwind y Recharts.
- **Tiempo real:** Socket.IO para el modo asamblea.
- **Datos:** SQLite con el banco pregenerado, a partir de [datos/](datos/).
- **IA:** `@anthropic-ai/sdk`. Opus 5.5 o Sonnet 5.5 para las escenas y el juez; Haiku 5.5 para las reacciones.
- **Validación:** Zod.

## Usos de la IA por prioridad

1. Salida JSON con esquema (obligatoria)
2. Motor de consecuencias híbrido (núcleo)
3. Agentes por perfil (núcleo)
4. Banco de situaciones generadas
5. Narración explicada
6. Análisis final del jugador
7. RAG con 1–3 ordenanzas oficiales
8. Mediación conversacional
9. Imagen y voz pregeneradas
10. Dificultad por reglas

Detalle en [analisis/05-ia.md](analisis/05-ia.md).

## Demo (3–5 min)

| Tiempo | Qué se ve | IA |
| --- | --- | --- |
| 0:00–0:20 | Inicio: «un barrio, cinco personas, un presupuesto» | — |
| 0:20–0:50 | S01 (botellón) desde la persona que vuelve de noche | Texto de la situación |
| 0:50–1:30 | Se elige la mediación; mapa de calor | Decisión escrita libremente |
| 1:30–2:00 | El vecino y el joven reaccionan distinto | Testimonios |
| 2:00–2:40 | S03 (patinetes) | Compromiso con su coste |
| 2:40–3:10 | Mapa de calor tras dos turnos | Resumen |
| 3:10–3:40 | Informe final y una pregunta a la sala | Informe |
| 3:40–5:00 | Cierre y cómo escalarlo | — |

## Reparto para 4 personas

| Rol | Entregable | Hora |
| --- | --- | --- |
| Diseño y contenido | Tabla de efectos cerrada (`datos/`) | h3 |
| Motor | S01 y S03 jugables sin IA | h10 |
| Interfaz | Flujo completo navegable | h16 |
| IA e integración | 3 usos de IA y plan B sin conexión | h18 |
| Todos | Código congelado y 3 ensayos cronometrados | h20–24 |

Si a las 16 h no hay flujo completo, se recorta a una sola situación completa.
