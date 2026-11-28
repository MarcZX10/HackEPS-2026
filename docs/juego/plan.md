# Plan de hackathon

Estado: alineado con el código a 28/11/2026

Supuesto original: **24 horas** de trabajo (de [../propuesta.md](../propuesta.md)) y **4 personas**. El plan por bloques de horas ya no se sigue al pie de la letra: esta página marca qué existe y qué falta.

## 1. Hecho

| Bloque | Estado | Dónde |
| --- | --- | --- |
| Datos (perfiles, zonas, indicadores, situaciones, acciones, eventos, reglas, rasgos, necesidades, 40 vecinos) | Hecho | `docs/datos/*.json` |
| Validador de datos | Hecho | `docs/datos/validar.py` (`npm run validar`) |
| Motor determinista (efectos, retardos, acciones, eventos, reglas con intérprete propio, selección de situación, finales, RNG con semilla) | Hecho | `src/motor/*.ts` ([motor.md](motor.md)) |
| Vecindad entre consells (`vecindad.json`), desplazamiento de sanciones y reglas R003 y R006 con `desplaza` | Hecho | `src/motor/simulacion.ts`, `docs/datos/mapa/vecindad.json` ([motor.md](motor.md), 6.3 y 8.3) |
| Saturación de medidas repetidas en la misma zona (1 / (1 + 0,5·n) en 6 semanas) | Hecho | `src/motor/simulacion.ts` ([motor.md](motor.md), 6.1) |
| Condiciones de las opciones (p. ej. «requiere educadores») con motivo y respaldo de no intervenir | Hecho | `docs/datos/condiciones.json`, `src/motor/simulacion.ts` ([motor.md](motor.md), 6.2) |
| Vecinos: necesidades, ánimo, memoria, contagio, conflictos, satisfacción por perfil | Hecho | `src/motor/vecinos.ts` ([vecinos.md](vecinos.md)) |
| Tests (92 en 5 archivos, `npm test`, medido el 28/11/2026) | Hecho | `src/motor/motor.test.ts`, `src/lib/peatones.test.ts`, `src/lib/red-calles.test.ts`, `src/lib/caminantes.test.ts`, `src/ia/ia.test.ts` |
| Simulador sin interfaz | Hecho | `scripts/simular.ts` (`npm run simular`); `scripts/medir-desplazamientos.ts` |
| Comprobación completa | Hecho | `npm run comprobar` (validar + typecheck + tests) |
| IA: cliente, esquemas Zod, prompts, contexto, ruta `/api/ia` | Hecho | `src/ia/*`, `src/app/api/ia/route.ts` ([ia.md](ia.md)) |
| IA real: pensamientos, reacciones, conversación (Haiku); crónica e informe (Opus) | Hecho | `src/ia/cliente.ts` |
| Modo sin conexión y plan B | Hecho | `src/ia/offline.ts`, `LLEIDA_VIVA_SIN_IA=1` |
| Trazas de la IA en el panel | Hecho | `Trazas` en `src/componentes/Cronica.tsx` |
| Mapa de consells con límites aproximados (OSM + Voronoi): datos y generador | Hecho | `docs/datos/mapa/`, `scripts/mapa/generar.mjs` ([../datos/mapa/README.md](../datos/mapa/README.md)) |
| Calles, parques y plazas reales de OSM (`calles.json`) y generador | Hecho | `docs/datos/mapa/calles.json`, `scripts/mapa/calles.mjs` ([../datos/mapa/README.md](../datos/mapa/README.md)) |
| Mapa «Lleida, en vivo»: consells, calles con anchura real, zoom, franjas, reloj y velocidades, gente y coches, foco, reacciones, flechas de desplazamiento y panel «Qué pasa en la calle» | Hecho (sin probar en móvil) | `src/componentes/MapaVivo.tsx`, `src/lib/peatones.ts`, `src/lib/red-calles.ts` ([interfaz.md](interfaz.md), sección 3) |
| Plaza PixiJS con vecinos y selector de franja (en «Explora › Vecinos») | Hecho (arte provisional) | `src/componentes/Plaza.tsx` |
| Fichas y lista de vecinos, conversación (ficha como panel lateral; hoja en móvil) | Hecho | `src/componentes/Vecinos.tsx` |
| Gráficos (ánimo por perfil, evolución) | Hecho | `src/componentes/Graficos.tsx` |
| Panel de situación con reacciones, opciones no disponibles con motivo y aviso de saturación | Hecho | `src/componentes/PanelSituacion.tsx` |
| Acciones (activar, retirar, requisitos, presupuesto, aviso de saturación, «Solo disponibles») | Hecho | `src/componentes/Acciones.tsx` |
| Crónica semanal e informe final | Hecho | `src/componentes/Cronica.tsx` |
| Store y flujo de partida | Hecho | `src/estado/partida.ts` |
| Portada simplificada: guía de 3 pasos, «Esta semana», «Tu ciudad» y «Explora» con pestañas; sin navegación inferior en móvil | Hecho | `src/app/page.tsx`, `src/componentes/Guia.tsx`, `Explora.tsx`, `PanelSituacion.tsx`, `PestanasConsell.tsx` |
| Selector Adulto / Infantil en la cabecera, recordado en `localStorage` | Hecho | `src/componentes/SelectorModo.tsx`, `src/estado/partida.ts` |
| Modo infantil: 24 situaciones (K01–K24), 6 personajes (C1–C6), prompts y textos sin conexión infantiles, vista propia. Textos sin revisar (`validado: false`) | Hecho | `docs/datos/situaciones-infantiles.json`, `src/componentes/VistaInfantil.tsx`, `src/ia/prompts.ts`, `src/ia/offline.ts` |
| Introducción de cuatro pasos (incluye los dos modos) | Hecho | `src/componentes/Intro.tsx` |

## 2. Tareas pendientes

Ordenadas de más a menos urgente para la demo. Detalles en la sección «Pendiente / ideas» de cada documento.

| # | Tarea | Ver |
| --- | --- | --- |
| 1 | Partida corta y modo demo guionado (S100, S03, S116), semilla de texto `DEMO-1`, «Cerrar mandato» | [bucle-de-juego.md](bucle-de-juego.md), [demo.md](demo.md) |
| 2 | Caché y precache de la IA de la demo; modos directa/caché/off seleccionables | [ia.md](ia.md) |
| 3 | Ensayos cronometrados de 5 minutos, uno con la red caída (`LLEIDA_VIVA_SIN_IA=1`) | [demo.md](demo.md) |
| 4 | Calibrar el equilibrio con `scripts/simular.ts` y simulación masiva (que ningún final domine) | [motor.md](motor.md) |
| 5 | Gana/pierde por perfil con flechas ▲▼ antes de confirmar (hoy: chips «Ganan» y «Pierden» con el delta crudo) | [interfaz.md](interfaz.md), [motor.md](motor.md) |
| 6 | Retirada en cascada; unificar el criterio de la vecina destino (el motor usa la de menor malestar y la calle, la de mayor convivencia); dar efecto a R005 o quitarlo | [motor.md](motor.md) |
| 7 | Tres alertas por turno y opción `no_intervenir` automática | [motor.md](motor.md) |
| 8 | Rasgos sin efecto (`paciencia`, `confianza_institucional`, `apertura`) y conflictos visibles | [vecinos.md](vecinos.md) |
| 9 | Diálogos entre vecinos, validaciones de coherencia de la IA, filtro de salida | [ia.md](ia.md) |
| 10 | Pantalla de título, línea temporal, tira de eventos, informe con gráfico y descarga de JSON | [interfaz.md](interfaz.md) |
| 11 | Plaza: sprites propios, bocadillos, roces, modo ligero | [interfaz.md](interfaz.md), [arte-y-sonido.md](arte-y-sonido.md) |
| 12 | Catalán: textos de interfaz, datos, salida de la IA y textos infantiles | [interfaz.md](interfaz.md), [ia.md](ia.md) |
| 13 | Modo libre (situaciones generadas por la IA con validación) | [ia.md](ia.md) |
| 14 | Accesibilidad: contraste, teclado en la plaza y en el mapa, zoom 200 %, movimiento reducido | [interfaz.md](interfaz.md) |
| 15 | Sonido (opcional) | [arte-y-sonido.md](arte-y-sonido.md) |
| 16 | Medir coste real de la IA con las trazas (precios sin verificar, Q4) | [ia.md](ia.md) |
| 17 | Límites oficiales de los consells, si la Paeria los publica (hoy: aproximados, OSM + Voronoi; el catálogo revisado el 28/11/2026 no tenía geometría) | [../datos/mapa/README.md](../datos/mapa/README.md) |
| 18 | Revisión de los textos infantiles por docentes (K01–K24, personajes C1–C6 y textos de la IA) antes de usarlos con alumnado | [modo-infantil.md](modo-infantil.md), [interfaz.md](interfaz.md) |
| 19 | Probar la IA con una clave real (`ANTHROPIC_API_KEY`). En la revisión del 28/11/2026 no se ha probado con una clave real | [ia.md](ia.md), [demo.md](demo.md) |
| 20 | Probar el mapa «Lleida, en vivo» en móvil: no se ha probado | [interfaz.md](interfaz.md) |
| 21 | Borrar código sin uso. `src/componentes/MapaZonas.tsx` y `MapaReal.tsx` no los importa ningún archivo: se pueden borrar (revisar antes `docs/decisiones.md`, que también los menciona). `src/lib/caminantes.ts` **no** se puede borrar hoy: `MapaVivo.tsx` importa de él los tipos `Calle` y `Punto`, y tiene su test. Hay que moverlos antes | [interfaz.md](interfaz.md), sección 4 |

## 3. Criterio general de «hecho» para lo que queda

Tiene test o prueba manual anotada, funciona con la semilla de demo, no rompe `npm run comprobar` y, si añade texto visible, queda claro en qué idioma está.

## 4. Orden de recorte (si vamos tarde)

Recortar de arriba abajo. Lo de abajo es intocable.

| # | Recorte | Qué se pierde |
| --- | --- | --- |
| 1 | Modo libre | Una función de IA (el resto de la IA ya funciona) |
| 2 | Catalán de datos | Traducción de situaciones y acciones |
| 3 | Diálogos entre vecinos | Un uso de IA que aún no existe |
| 4 | Sonido | Ambiente |
| 5 | Plaza más pulida | Solo se mantiene el arte provisional |
| 6 | Modificadores y R005 | Algunos matices: los modificadores de efecto que el motor no lee, y R005, que se dispara sin efecto |
| — | **Intocable:** motor con S100 y S03, 5 perfiles con efectos distintos, decisiones y acciones, al menos 3 usos de IA reales (pensamientos, reacciones, crónica), trazas y modo sin conexión |

## 5. Riesgos y mitigaciones

| Riesgo | Mitigación | Estado |
| --- | --- | --- |
| Datos incompletos (retardos huérfanos, `modifica` sin codificar) | Valores de diseño marcados; el motor ignora lo que no entiende | Abierto |
| Efectos incoherentes o juego desequilibrado | `scripts/simular.ts`; parámetros como constantes en `simulacion.ts` y `vecinos.ts` | Abierto: falta calibrar |
| La IA contradice los números | Prompts que lo prohíben; el motor no admite que la IA escriba en el estado | Parcial: faltan validaciones deterministas |
| Wifi o API caída en la sala | Modo sin conexión automático ante cualquier fallo | Mitigado; falta precache de la demo |
| Latencia de IA | La UI muestra «Imprimiendo…» y sigue jugable | Parcial |
| Estereotipos o textos sensibles | Normas comunes en los prompts | Parcial: faltan filtro y texto pregenerado para P8/P9 |
| Textos del modo infantil sin revisión docente | Normas infantiles en los prompts; no usar con alumnado sin revisión (pendiente 18) | Abierto |
| PixiJS lento o con errores (plaza) | Formas simples con `Graphics` | Mitigado; falta modo ligero |
| Mapa lento o con mucha gente | Desmarcar «Gente» y «Coches» en el mapa; la simulación sigue igual | Mitigado; falta modo ligero |
| Datos de Lleida mal afirmados | «Valores iniciales ficticios», `validado: false`, pie de página | Mitigado |
| Falta de tiempo para ensayar | Reservar el último tramo | Abierto |
| Clave o cuota de API | Comprobar antes; presupuesto de tokens | Abierto |
| Parecer un clon de un simulador comercial | Guía de [arte-y-sonido.md](arte-y-sonido.md) | Revisar |
| Licencias de recursos | Solo CC0; `ATTRIBUTIONS.md` todavía no existe. El mapa (consells, Segre, calles y vecindad, derivados de OSM) exige atribución de OpenStreetMap (ODbL), que se muestra bajo el mapa | Sin recursos externos por ahora, salvo OSM |

## Pendiente / ideas

- Reparto original por roles (motor, UI y mapa, plaza y vecinos, IA y datos), contratos de la hora 0 a 3, bloques de horas y hitos (hora 3 contratos, 8 motor sin IA, 10 plaza viva, 12 paneles, 16 flujo completo, 18 IA con respaldo, 20 congelación, 22 ensayos). Ya no aplican tal cual, pero sirven si se vuelve a planificar lo que queda.
- Rutinas de equipo: reunión corta cada 4 horas, `main` protegido con tests y lint, un único archivo de parámetros (hoy están repartidos como constantes en `simulacion.ts`, `vecinos.ts` y `peatones.ts`) y registro de decisiones en [../decisiones.md](../decisiones.md).
