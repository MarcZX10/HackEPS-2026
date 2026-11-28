# Plan de hackathon

Estado: alineado con el código a 28/11/2026

Supuesto original: **24 horas** de trabajo (de [../propuesta.md](../propuesta.md)) y **4 personas**. El plan por bloques de horas ya no se sigue al pie de la letra: esta página marca qué existe y qué falta.

## 1. Hecho

| Bloque | Estado | Dónde |
| --- | --- | --- |
| Datos (perfiles, zonas, indicadores, situaciones, acciones, eventos, reglas, rasgos, necesidades, 40 vecinos) | Hecho | `docs/datos/*.json` |
| Validador de datos | Hecho | `docs/datos/validar.py` (`npm run validar`) |
| Motor determinista (efectos, retardos, acciones, eventos, reglas con intérprete propio, selección de situación, finales, RNG con semilla) | Hecho | `src/motor/*.ts` ([motor.md](motor.md)) |
| Vecinos: necesidades, ánimo, memoria, contagio, conflictos, satisfacción por perfil | Hecho | `src/motor/vecinos.ts` ([vecinos.md](vecinos.md)) |
| Tests del motor (8) | Hecho | `src/motor/motor.test.ts` (`npm test`) |
| Simulador sin interfaz | Hecho | `scripts/simular.ts` (`npm run simular`) |
| Comprobación completa | Hecho | `npm run comprobar` (validar + typecheck + tests) |
| IA: cliente, esquemas Zod, prompts, contexto, ruta `/api/ia` | Hecho | `src/ia/*`, `src/app/api/ia/route.ts` ([ia.md](ia.md)) |
| IA real: pensamientos, reacciones, conversación (Haiku); crónica e informe (Opus) | Hecho | `src/ia/cliente.ts` |
| Modo sin conexión y plan B | Hecho | `src/ia/offline.ts`, `LLEIDA_VIVA_SIN_IA=1` |
| Trazas de la IA en el panel | Hecho | `Trazas` en `src/componentes/Cronica.tsx` |
| Mapa esquemático de zonas con capas | Hecho | `src/componentes/MapaZonas.tsx` |
| Plaza PixiJS con vecinos y selector de franja | Hecho (arte provisional) | `src/componentes/Plaza.tsx` |
| Fichas y lista de vecinos, conversación | Hecho | `src/componentes/Vecinos.tsx` |
| Gráficos (ánimo por perfil, evolución) | Hecho | `src/componentes/Graficos.tsx` |
| Panel de situación con reacciones | Hecho | `src/componentes/PanelSituacion.tsx` |
| Acciones (activar, retirar, requisitos, presupuesto) | Hecho | `src/componentes/Acciones.tsx` |
| Crónica semanal e informe final | Hecho | `src/componentes/Cronica.tsx` |
| Store y flujo de partida | Hecho | `src/estado/partida.ts` |

## 2. Tareas pendientes

Ordenadas de más a menos urgente para la demo. Detalles en la sección «Pendiente / ideas» de cada documento.

| # | Tarea | Ver |
| --- | --- | --- |
| 1 | Partida corta y modo demo guionado (S100, S03, S116), semilla de texto `DEMO-1`, «Cerrar mandato» | [bucle-de-juego.md](bucle-de-juego.md), [demo.md](demo.md) |
| 2 | Caché y precache de la IA de la demo; modos directa/caché/off seleccionables | [ia.md](ia.md) |
| 3 | Ensayos cronometrados de 5 minutos, uno con la red caída (`LLEIDA_VIVA_SIN_IA=1`) | [demo.md](demo.md) |
| 4 | Calibrar el equilibrio con `scripts/simular.ts` y simulación masiva (que ningún final domine) | [motor.md](motor.md) |
| 5 | Gana/pierde por perfil antes de confirmar; opciones deshabilitadas con motivo (S100-B «requiere educadores») | [interfaz.md](interfaz.md), [motor.md](motor.md) |
| 6 | Saturación (R005), desplazamiento a zona vecina (R003, R006; faltan adyacencias en `zonas.json`) y retirada en cascada | [motor.md](motor.md) |
| 7 | Tres alertas por turno y opción `no_intervenir` automática | [motor.md](motor.md) |
| 8 | Rasgos sin efecto (`paciencia`, `confianza_institucional`, `apertura`) y conflictos visibles | [vecinos.md](vecinos.md) |
| 9 | Diálogos entre vecinos, validaciones de coherencia de la IA, filtro de salida | [ia.md](ia.md) |
| 10 | Pantalla de título, línea temporal, tira de eventos, informe con gráfico y descarga de JSON | [interfaz.md](interfaz.md) |
| 11 | Plaza: sprites propios, bocadillos, roces, modo ligero | [interfaz.md](interfaz.md), [arte-y-sonido.md](arte-y-sonido.md) |
| 12 | Catalán: textos de interfaz, datos y salida de la IA | [interfaz.md](interfaz.md), [ia.md](ia.md) |
| 13 | Modo libre (situaciones generadas por la IA con validación) | [ia.md](ia.md) |
| 14 | Accesibilidad: contraste, teclado en la plaza, zoom 200 %, movimiento reducido | [interfaz.md](interfaz.md) |
| 15 | Sonido (opcional) | [arte-y-sonido.md](arte-y-sonido.md) |
| 16 | Medir coste real de la IA con las trazas (precios sin verificar, Q4) | [ia.md](ia.md) |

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
| 6 | Modificadores y saturación | Algunos matices (R005 ya se dispara sin efecto) |
| — | **Intocable:** motor con S100 y S03, 5 perfiles con efectos distintos, decisiones y acciones, al menos 3 usos de IA reales (pensamientos, reacciones, crónica), trazas y modo sin conexión |

## 5. Riesgos y mitigaciones

| Riesgo | Mitigación | Estado |
| --- | --- | --- |
| Datos incompletos (adyacencias, retardos huérfanos, `modifica` sin codificar) | Valores de diseño marcados; el motor ignora lo que no entiende | Abierto |
| Efectos incoherentes o juego desequilibrado | `scripts/simular.ts`; parámetros como constantes en `simulacion.ts` y `vecinos.ts` | Abierto: falta calibrar |
| La IA contradice los números | Prompts que lo prohíben; el motor no admite que la IA escriba en el estado | Parcial: faltan validaciones deterministas |
| Wifi o API caída en la sala | Modo sin conexión automático ante cualquier fallo | Mitigado; falta precache de la demo |
| Latencia de IA | La UI muestra «Imprimiendo…» y sigue jugable | Parcial |
| Estereotipos o textos sensibles | Normas comunes en los prompts | Parcial: faltan filtro y texto pregenerado para P8/P9 |
| PixiJS lento o con errores | Formas simples con `Graphics` | Mitigado; falta modo ligero |
| Datos de Lleida mal afirmados | «Valores iniciales ficticios», `validado: false`, pie de página | Mitigado |
| Falta de tiempo para ensayar | Reservar el último tramo | Abierto |
| Clave o cuota de API | Comprobar antes; presupuesto de tokens | Abierto |
| Parecer un clon de un simulador comercial | Guía de [arte-y-sonido.md](arte-y-sonido.md) | Revisar |
| Licencias de recursos | `ATTRIBUTIONS.md`, solo CC0 | Sin recursos externos por ahora |

## Pendiente / ideas

- Reparto original por roles (motor, UI y mapa, plaza y vecinos, IA y datos), contratos de la hora 0 a 3, bloques de horas y hitos (hora 3 contratos, 8 motor sin IA, 10 plaza viva, 12 paneles, 16 flujo completo, 18 IA con respaldo, 20 congelación, 22 ensayos). Ya no aplican tal cual, pero sirven si se vuelve a planificar lo que queda.
- Rutinas de equipo: reunión corta cada 4 horas, `main` protegido con tests y lint, un único archivo de parámetros (hoy están repartidos como constantes en `simulacion.ts` y `vecinos.ts`) y registro de decisiones en [../decisiones.md](../decisiones.md).
