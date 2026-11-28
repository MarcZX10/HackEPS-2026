# Lleida Viva: documentación del juego

Estado: alineado con el código a 28/11/2026

Título de trabajo del juego para el reto «Convivència en joc» (Ajuntament de Lleida, HackEPS 2026). Estos documentos describen **lo que hace el código** y, en la sección «Pendiente / ideas» de cada uno, lo que el diseño original proponía y aún no existe. Los datos viven en [`../datos/`](../datos/) (fuente única) y el contexto comprobado de Lleida en [`../lleida/contexto.md`](../lleida/contexto.md).

## Índice

| Archivo | Para quién | Contenido |
| --- | --- | --- |
| [bucle-de-juego.md](bucle-de-juego.md) | Todos | Qué hace el jugador, turno paso a paso, presupuesto, finales |
| [vecinos.md](vecinos.md) | Motor, datos, IA | Modelo de los 40 vecinos: necesidades, ánimo, memoria, contagio, conflictos, ficha |
| [motor.md](motor.md) | Motor | Archivos de `src/motor`, parámetros, orden del turno, reglas, eventos, selección de situaciones, tests |
| [ia.md](ia.md) | IA y datos | Llamadas a Claude, modelos, esquemas, caché de prompt, modo sin conexión, trazas |
| [interfaz.md](interfaz.md) | UI y plaza | Portada, Explora, modo infantil, mapa, componentes y archivos, accesibilidad implementada |
| [modo-infantil.md](modo-infantil.md) | Diseño, aula | Por qué un modo infantil, qué cambia, sesión de aula y guion. Su cabecera dice «nada implementado»: está desactualizado, ver [plan.md](plan.md) |
| [arte-y-sonido.md](arte-y-sonido.md) | UI y plaza | Dirección visual original, placeholders libres, sonido |
| [demo.md](demo.md) | Todos | Guion de 5 minutos con lo que existe, plan B sin red, preguntas del jurado |
| [plan.md](plan.md) | Todos | Qué está hecho, tareas pendientes, recortes, riesgos |
| [glosario.md](glosario.md) | Todos | Términos del proyecto |

## La visión en 11 líneas

1. Eres quien decide en la Paeria. No controlas a nadie: ves la ciudad (15 zonas = consells de barri), una plaza del Centre Històric con vecinos que caminan y piensan, y 40 vecinos con ficha propia.
2. Cada turno es una semana (52 por partida, desde enero). Se abre una situación en una zona, eliges una opción y, si quieres, activas o retiras políticas.
3. **Dos situaciones o más:** en modo adulto, el motor puntúa 104 situaciones (el infantil tiene 24, K01–K24) según el estado de la zona, la temporada, las cadenas y los choques entre vecinos (el que quiere salir vs. la que quiere dormir).
4. **Tres o más perfiles:** 17 perfiles en los datos, cada uno con vecinos de nombre, rasgos y rutina.
5. **Decisiones del usuario:** opciones de situación y activar o retirar políticas con coste y mantenimiento.
6. **Efectos distintos por perfil e indicador:** la misma decisión mueve el ánimo de cada vecino según su perfil y su rutina; las barras de perfil y los indicadores de zona divergen y se ven en el mapa, la plaza y los gráficos.
7. **IA real:** la IA da voz (pensamientos, reacciones, conversación con un vecino) y escribe la crónica semanal y el informe final. El motor determinista decide todos los números.
8. **Sin respuesta correcta:** no hay nota; los finales son retratos (convivial, fractura, equilibrio, vigilada) y toda medida tiene perdedores.
9. **Fiable en una sala:** motor puro con semilla y modo sin conexión automático; panel de trazas para el jurado.
10. **Honesto con Lleida:** las situaciones son plausibles, no medidas (`validado: false`); los valores iniciales de las zonas son ficticios.
11. **Dos modos:** adulto (gestión, con presupuesto y políticas) e infantil (el mismo motor, con 24 situaciones, 6 personajes y sin presupuesto ni políticas).

## Cómo cumple los 5 puntos de la demo del PDF

| Punto del PDF | Dónde se ve |
| --- | --- |
| 1. Dos situaciones de convivencia | Cualquiera de las 104 situaciones; la demo guionada con S100, S03 y S116 está pendiente ([demo.md](demo.md)) |
| 2. Tres o más perfiles | Gráfico de ánimo por perfil, fichas de vecinos, reacciones |
| 3. Decisiones de la persona usuaria | Panel de situación y panel de políticas |
| 4. Efectos distintos | Barras de perfil, indicadores por zona, ánimo de cada vecino |
| 5. IA real | Conversación, pensamientos, reacciones, crónica, informe; panel de trazas |

## Decisiones de partida (cerradas)

D2 de [../decisiones.md](../decisiones.md) queda resuelta en el sentido (a): la IA narra, el motor decide.

| Tema | Decisión |
| --- | --- |
| Stack | Next.js (App Router), TypeScript, Tailwind, Zustand, Recharts, PixiJS, `@anthropic-ai/sdk`, Zod, Vitest |
| Motor | Puro, en `src/motor`, sin React |
| Modelos | `claude-opus-5-5` (crónica, informe) y `claude-haiku-5-5` (pensamientos, reacciones, conversación) |
| Salida de la IA | Estructurada: `messages.parse` con esquemas Zod (Opus con `beta.messages.parse` y fallbacks de servidor) |
| Escala | delta 1 = 5 puntos; perfil ×1 en la zona del vecino o su rutina, ×0,5 fuera |
| Modos | Adulto e infantil con el mismo motor. El infantil usa K01–K24 y C1–C6, sin presupuesto ni políticas. Selector en la cabecera, recordado en `localStorage`. Decisión D7 en [../decisiones.md](../decisiones.md): aplicada, pendiente de confirmar |
| Mapa | Límites aproximados de los 15 consells (OpenStreetMap + Voronoi), no oficiales. Atribución «© OpenStreetMap contributors» bajo el mapa ([../datos/mapa/README.md](../datos/mapa/README.md)) |

## Originalidad

Es un simulador de vida de barrio **original**. No se usan nombres, iconos ni estética de ningún simulador comercial. Ver [arte-y-sonido.md](arte-y-sonido.md).

## Pendiente / ideas

- Modo guion/partida corta de la demo (`DEMO-1`) y precache de la IA ([demo.md](demo.md), [ia.md](ia.md)).
- Adyacencia entre zonas en `zonas.json` para el desplazamiento de problemas ([motor.md](motor.md)).
- Pantalla de título, catalán y modo libre ([interfaz.md](interfaz.md), [ia.md](ia.md)).
- Límites oficiales de los consells, si la Paeria los publica ([../datos/mapa/README.md](../datos/mapa/README.md)).
- Textos del modo infantil revisados por docentes, y en catalán ([plan.md](plan.md)).
- Los precios de la API no están verificados (Q4 en [../decisiones.md](../decisiones.md)).
- Lista completa de tareas: [plan.md](plan.md).
