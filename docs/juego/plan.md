# Plan: estado real

Estado a 29/11/2026. Lo marcado como hecho se ha comprobado en el código y en el historial de git (36 commits, del 28 y 29/11/2026). Lo que no aparece en el código figura como pendiente, aunque alguna nota anterior lo diera por hecho.

Supuesto original: **24 horas** de trabajo (de [../propuesta.md](../propuesta.md)) y **4 personas**. El plan por bloques de horas ya no se sigue. Esta página dice qué existe y qué falta.

## 1. Hecho

| Pieza | Dónde | Notas |
| --- | --- | --- |
| Datos del juego (perfiles, zonas, indicadores, situaciones, acciones, eventos, reglas, rasgos, necesidades, vecinos, situaciones infantiles, nombres, guion de demo) | `docs/datos/*.json` | Recuentos en [../datos/README.md](../datos/README.md) |
| Validador de datos | `docs/datos/validar.py` (`npm run validar`) | Pasa sin errores el 29/11/2026 |
| Motor determinista: efectos y retardos, acciones, eventos, reglas con intérprete propio, selección de situación, finales y RNG con semilla | `src/motor/*.ts` | [motor.md](motor.md) |
| Desplazamiento de sanciones a consells vecinos; reglas R003 y R006 con `desplaza` | `src/motor/simulacion.ts`, `docs/datos/mapa/vecindad.json` | [motor.md](motor.md), 6.3 y 8.3 |
| Saturación de medidas repetidas: factor 1 / (1 + 0,5·n), con n en una ventana de 6 semanas | `src/motor/simulacion.ts` (`PESO_SATURACION`, `VENTANA_SATURACION`) | [motor.md](motor.md), 6.1 |
| Condiciones de opciones (p. ej. «requiere educadores») con motivo y respaldo de no intervenir | `docs/datos/condiciones.json`, `src/motor/simulacion.ts` | [motor.md](motor.md), 6.2 |
| Aversión a la pérdida y memoria de las decisiones, en vecinos y en la gente del mapa | `src/motor/simulacion.ts` (`AVERSION_PERDIDA`, `MEMORIA_MAX`), `src/motor/vecinos.ts` | [motor.md](motor.md) |
| Vecinos: necesidades, ánimo, memoria y satisfacción por perfil | `src/motor/vecinos.ts` | [vecinos.md](vecinos.md) |
| Población de 1.240 personas: 40 vecinos protagonistas y 1.200 residentes generados (`RESIDENTES = 1200`), repartidos por consell según la calle de vivienda | `src/motor/poblacion.ts`, `src/motor/habitantes.ts`, `src/estado/poblacion.ts`, `docs/datos/mapa/poblacion.json` | L'Horta (`Z13`) no tiene residentes: ver [../datos/README.md](../datos/README.md) |
| Gente que camina por el mapa: parte de los residentes, con 1.000, 1.200, 450 y 90 personas según la franja (mañana, tarde, noche, madrugada) | `src/lib/transeuntes.ts` (`CANTIDAD`) | Cada una con ficha propia |
| Tests: 248 en 17 archivos, medidos el 29/11/2026 con `npx vitest run` | `src/**/*.test.ts`: motor, datos, población, IA, estado de la partida, mapa, rótulos y colores de consell | Pasan todos |
| Simulador sin interfaz y scripts de medida | `scripts/simular.ts` (`npm run simular`); `scripts/medir-*.ts` | Ver [interfaz.md](interfaz.md) y [motor.md](motor.md) |
| Comprobación completa | `npm run comprobar` (validar, typecheck y tests) y `npm run lint`, que también corre la CI | El 29/11/2026 pasaron las dos: validar sin errores, typecheck sin errores, 248 tests en verde y lint sin errores |
| IA: cliente, esquemas Zod, prompts, contexto y ruta `/api/ia` | `src/ia/*`, `src/app/api/ia/route.ts` | [ia.md](ia.md) |
| IA con dos modelos: `claude-opus-5-5` (`largo`: crónica e informe) y `claude-haiku-5-5` (`corto`: textos cortos) | `src/ia/cliente.ts` | **Nunca probada con una clave real** (ver pendiente 1) |
| Modo sin conexión | `src/ia/offline.ts`. Se activa sin `ANTHROPIC_API_KEY` (ni `ANTHROPIC_AUTH_TOKEN`), con `LLEIDA_VIVA_SIN_IA=1` o si falla la API | `src/ia/cliente.ts`, líneas 29–30 |
| Trazas de la IA en el panel | `Trazas` en `src/componentes/Cronica.tsx` | Muestran tokens de entrada, salida y caché; no hay precios |
| Mapa de consells con límites aproximados (OSM + Voronoi), con su generador | `docs/datos/mapa/`, `scripts/mapa/generar.mjs` | [../datos/mapa/README.md](../datos/mapa/README.md). No son límites oficiales |
| Calles, parques y plazas reales de OSM, con su generador | `docs/datos/mapa/calles.json`, `scripts/mapa/calles.mjs` | [../datos/mapa/README.md](../datos/mapa/README.md) |
| Mapa «Lleida, en vivo»: consells, calles, zoom y botones de desplazamiento, franjas, pausa, reloj a velocidad fija 5× (`VELOCIDAD = 5`), gente y coches, reacciones, flechas de desplazamiento, rótulos de las calles importantes y el bloque «Qué pasa en la calle ahora». Con un límite de error propio | `src/componentes/MapaVivo.tsx`, `src/componentes/LimiteMapa.tsx`, `src/lib/peatones.ts`, `src/lib/red-calles.ts`, `src/lib/rotulos.ts` | [interfaz.md](interfaz.md), sección 3. Probado a 360 px en el navegador, sin teléfono real |
| Elegir consell: pulsando en el mapa, con «Consell anterior» y «Consell siguiente», o con ← → en el teclado | `src/componentes/ConsellActual.tsx` | Ya no hay pestañas por consell |
| Fichas (un `<dialog>` modal) y lista de vecinos, con conversación en modo adulto | `src/componentes/Vecinos.tsx` | Panel lateral en ordenador, hoja en móvil |
| Gráficas de ánimo y evolución, en SVG propio | `src/componentes/Graficos.tsx`, `src/componentes/GraficaLineas.tsx` | Sin Recharts ni PixiJS |
| Panel de situación con reacciones, opciones no disponibles con su motivo y aviso de saturación | `src/componentes/PanelSituacion.tsx` | |
| Acciones: activar, retirar, requisitos, presupuesto, aviso de saturación y filtro «Solo disponibles» | `src/componentes/Acciones.tsx` | |
| Crónica semanal e informe final | `src/componentes/Cronica.tsx` | |
| Avisos flotantes de eventos, reglas y errores | `src/componentes/Avisos.tsx` | Los errores no se cierran solos; los demás se pausan con el ratón o el foco encima |
| Atajos 1–9 y N, con su interruptor en el menú ⋯; región de anuncios para lectores de pantalla; restauración del modo una sola vez; respuestas tardías de la IA descartadas | `src/app/page.tsx`, `src/estado/partida.ts`, `src/componentes/Cabecera.tsx` | |
| Store y flujo de partida | `src/estado/partida.ts` (Zustand) | |
| Portada: situación de la semana, ciudad (consell actual y mapa) y «Explora» con pestañas | `src/app/page.tsx`, `src/componentes/Explora.tsx`, `src/componentes/PanelSituacion.tsx`, `src/componentes/ConsellActual.tsx` | |
| Selector Adulto / Infantil en la cabecera, recordado en `localStorage` (`lleida-viva-modo`) | `src/componentes/SelectorModo.tsx` | |
| Modo infantil: 24 situaciones (K01–K24), 6 personajes (C1–C6), prompts y textos sin conexión infantiles, vista propia | `docs/datos/situaciones-infantiles.json`, `src/componentes/VistaInfantil.tsx`, `src/ia/prompts.ts`, `src/ia/offline.ts` | Textos sin revisar (`validado: false`) |
| Iconos SVG de Lucide en lugar de emojis. El validador rechaza emojis en los datos | `src/componentes/iconos.tsx` (`ICONOS_DATOS`), `docs/datos/validar.py` | |
| Visita guiada de 13 pasos (`?demo=1`). Su duración no está medida | `src/componentes/VisitaGuiada.tsx`, `src/componentes/Recorrido.tsx`, guion en `docs/datos/demo.json` | Ver [demo.md](demo.md) |

Retirado y ya no aplica: la plaza en PixiJS (`Plaza.tsx`), los mapas de cuadrícula (`MapaZonas.tsx`) y el mapa de consells sin calles (`MapaReal.tsx`), las pestañas por consell (`PestanasConsell.tsx`), la introducción y la guía de tres pasos (`Intro.tsx`, `Guia.tsx`) y la navegación móvil (`NavMovil.tsx`). Se quitaron en los commits `9001c4f`, `7c36ef0`, `617b766` y `bf0be83`. El paso a SVG y canvas está en [../lleida/diseno.md](../lleida/diseno.md), que se conserva como diseño histórico.

## 2. Pendiente

Ordenado por urgencia para la demo. El estado se ha comprobado en el código el 29/11/2026.

| # | Pendiente | Estado real | Ver |
| --- | --- | --- | --- |
| 1 | Probar la IA con una clave real (`ANTHROPIC_API_KEY`) | No probada. Sólo se ha probado el modo sin conexión | [ia.md](ia.md), [demo.md](demo.md) |
| 2 | Desplegar en Vercel | Sin desplegar. Falta iniciar sesión en Vercel (dato del equipo; no se ve en el repositorio) | [decisiones.md](../decisiones.md) (Q1) |
| 3 | Caché y precache de la IA de la demo, con modos directa, caché y sin IA | No existe. Sin `precache` en el código | [ia.md](ia.md) |
| 4 | Partida corta, semilla de texto `DEMO-1` y «Cerrar mandato» | No existen. La visita guiada sí, con semilla 2026 y el guion de `demo.json` (`S116`, `S300` y `K01`; el plan anterior citaba `S100` y `S03`) | [bucle-de-juego.md](bucle-de-juego.md), [demo.md](demo.md) |
| 5 | Ensayos cronometrados de 5 minutos, uno con la red caída (`LLEIDA_VIVA_SIN_IA=1`) | No hechos | [demo.md](demo.md) |
| 6 | Calibrar el equilibrio con `scripts/simular.ts` y simulación masiva, para que ningún final domine | No hecho | [motor.md](motor.md) |
| 7 | Ganar y perder por perfil con flechas ▲▼ antes de confirmar | Hoy hay chips «Ganan» y «Pierden» con el delta crudo (`src/componentes/PanelSituacion.tsx`, líneas 51–78) | [interfaz.md](interfaz.md), [motor.md](motor.md) |
| 8 | Decidir sobre R005: quitarla o darle efecto | Hechos: la retirada en cascada y un único criterio de vecina destino. R005 es solo explicativa (sin efecto) | [motor.md](motor.md) |
| 9 | Más validaciones de la IA: ganadores y perdedores del informe desde los datos, y un reintento si el esquema falla | No hecho. Hoy hay validación Zod, coherencia de ids y postura, y un filtro corto de términos (`src/ia/filtro.ts`) | [ia.md](ia.md) |
| 10 | Conflictos visibles en el mapa (icono de roce) y una queja con la paciencia del vecino | Parcial: los choques se ven en «El barrio» (`ConflictosBarrio`). Sin icono en el mapa ni queja | [vecinos.md](vecinos.md) |
| 11 | Diálogos entre vecinos (Haiku), cuando coinciden con tensión | No hecho. Es el recorte 3 de la lista de abajo | [ia.md](ia.md) |
| 12 | Tira de eventos en el tiempo | No hecho. Los eventos salen en los avisos y en el registro del motor. La línea temporal se descartó (ver [decisiones.md](../decisiones.md)) | [interfaz.md](interfaz.md) |
| 13 | Catalán: textos de interfaz, datos, salida de la IA y textos infantiles | No hecho. El prompt admite catalán si la voz del vecino lo indica (`src/ia/prompts.ts`) | [interfaz.md](interfaz.md), [ia.md](ia.md) |
| 14 | Modo libre: situaciones generadas por la IA y validadas | No hecho. Sólo existe el esquema `SituacionNueva` en `src/ia/esquemas.ts`, sin usar | [ia.md](ia.md), [decisiones.md](../decisiones.md) (D2) |
| 15 | Accesibilidad: navegación por teclado del mapa y zoom del 200 % | Parcial. Hay ← → para elegir consell (`ConsellActual.tsx`), contraste calculado (`src/lib/consells.ts`) y movimiento reducido en el mapa (empieza en pausa). Falta lo anterior | [interfaz.md](interfaz.md), sección 7 |
| 16 | Informe final con mapa final y momentos clave | No hecho. Ya tiene evolución del ánimo, «Jugar otra vez» y descarga del JSON | [interfaz.md](interfaz.md) |
| 17 | Medir el coste real de la IA con las trazas | Las trazas guardan tokens (`src/ia/cliente.ts`), pero no hay precios. Los precios son sin verificar (Q4) | [ia.md](ia.md), [../decisiones.md](../decisiones.md) |
| 18 | Límites oficiales de los consells, si la Paeria los publica | No hay límites oficiales. Los actuales son aproximados (OSM + Voronoi) | [../datos/mapa/README.md](../datos/mapa/README.md), decisiones Q8 |
| 19 | Revisión docente de los textos infantiles (K01–K24, C1–C6 y textos de la IA) antes de usarlos con alumnado | No hecha. `validado: false` en las 24 situaciones | [modo-infantil.md](modo-infantil.md), [interfaz.md](interfaz.md) |
| 20 | Probar el mapa «Lleida, en vivo» en un móvil real | Probado a 360 px en el navegador (captura). Sin teléfono real | [interfaz.md](interfaz.md) |
| 21 | Limpieza de código sin uso | Parcial. `MapaZonas.tsx`, `MapaReal.tsx` y `Plaza.tsx` ya no existen. `src/lib/caminantes.ts` sólo reexporta los tipos `Calle` y `Punto` de `red-calles.ts` (4 líneas); `MapaVivo.tsx` aún lo importa | [interfaz.md](interfaz.md), sección 4 |

## 2b. Pendiente solo para personas

Esto no lo puede hacer el código ni un agente: hace falta una persona del equipo o de la organización. Los números remiten a [decisiones.md](../decisiones.md) (preguntas Q1–Q8).

| Qué falta | Estado | Quién |
| --- | --- | --- |
| Probar la IA real con una clave (`ANTHROPIC_API_KEY` en `.env.local`) y comprobar la cuota | Nunca se ha llamado a la API real. Los precios son sin verificar (Q4) | Equipo |
| Desplegar en Vercel | Falta iniciar sesión en Vercel (Q1) | Equipo y organización |
| Ensayos de la presentación: al menos uno cronometrado de 5 minutos, y otro con la red caída (`LLEIDA_VIVA_SIN_IA=1`) | No hechos (pendiente 5) | Equipo |
| Revisión del modo infantil por docentes y por el ámbito legal (protección de datos de menores) | Los 24 textos infantiles tienen `validado: false` (pendiente 17; Q7) | Equipo |
| Prueba con alumnado real | No se ha hecho | Equipo |
| Verificar la fuente del padrón: el documento de la Paeria dio 403 | Sin el padrón no hay cifras de población comprobadas (ver [lleida/contexto.md](../lleida/contexto.md)) | Equipo |

## 3. Criterio general de «hecho»

Tiene test o prueba manual anotada, funciona con la semilla de demo, no rompe `npm run comprobar` y, si añade texto visible, queda claro en qué idioma está.

## 4. Orden de recorte (si vamos tarde)

Recortar de arriba abajo. Lo de abajo es intocable.

| # | Recorte | Qué se pierde |
| --- | --- | --- |
| 1 | Modo libre | Una función de IA. El resto de la IA ya funciona |
| 2 | Catalán de datos | Traducción de situaciones y acciones |
| 3 | Diálogos entre vecinos | Un uso de IA que aún no existe |
| 4 | Tira de eventos | Vista de los eventos en el tiempo. Hoy salen en los avisos y en el registro |
| 5 | Gente y coches del mapa | Vida en las calles. La simulación sigue igual |
| 6 | Modificadores de efecto y R005 | Algunos matices: los textos de condición que son modificadores, y R005, que no tiene efectos |
| — | **Intocable:** motor con S116 y S300 del guion, 5 perfiles con efectos distintos, decisiones y acciones, al menos 3 usos reales de la IA (pensamientos, reacciones, crónica), trazas y modo sin conexión |

## 5. Riesgos y mitigaciones

| Riesgo | Mitigación | Estado |
| --- | --- | --- |
| Datos incompletos (retardos sin efecto, `modifica` sin codificar) | Valores de diseño marcados. El validador rechaza retardos sin efecto. `modifica` es sólo texto | Parcial |
| Efectos incoherentes o juego desequilibrado | `scripts/simular.ts`. Parámetros como constantes en `simulacion.ts` y `vecinos.ts` | Abierto: falta calibrar (pendiente 6) |
| La IA contradice los números | Prompts que lo prohíben. El motor no admite que la IA escriba en el estado | Parcial: hay coherencia de ids y de postura; faltan las de ganadores y perdedores (pendiente 9) |
| Wifi o API caída en la sala | Modo sin conexión automático ante cualquier fallo de la API | Mitigado; falta el precache de la demo (pendiente 3) |
| Latencia de la IA | La interfaz muestra «Escribiendo la crónica…» y sigue siendo jugable | Parcial |
| Estereotipos o textos sensibles | Normas comunes en los prompts y un filtro corto de términos (`src/ia/filtro.ts`) | Parcial: falta el texto pregenerado para P8 y P9 |
| Textos infantiles sin revisión docente | Normas infantiles en los prompts. No usar con alumnado sin revisión (pendiente 19) | Abierto |
| Mapa lento o con mucha gente | Sin modo ligero | Abierto |
| Datos de Lleida mal afirmados | `validado: false`, aviso de valores ficticios y revisión de fuentes en [../lleida/contexto.md](../lleida/contexto.md) | Mitigado |
| Falta de tiempo para ensayar | Reservar el último tramo | Abierto |
| Clave o cuota de la API | Comprobar antes. Presupuesto de tokens | Abierto |
| Licencias de recursos | Solo CC0. El mapa (consells, Segre, calles y vecindad, derivados de OSM) exige atribución de OpenStreetMap (ODbL), que se muestra bajo el mapa. `ATTRIBUTIONS.md` todavía no existe | Parcial |

## Pendiente / ideas

- El reparto original por roles (motor, interfaz y mapa, plaza y vecinos, IA y datos), los contratos de la hora 0 a 3 y los hitos por horas ya no aplican. Sirven si se vuelve a planificar lo que queda.
- Rutinas de equipo: reunión corta cada 4 horas, `main` protegido con tests y lint, y registro de decisiones en [../decisiones.md](../decisiones.md). Los parámetros siguen repartidos en `simulacion.ts`, `vecinos.ts` y `peatones.ts`; no hay un archivo único.
