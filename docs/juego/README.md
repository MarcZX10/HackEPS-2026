# Lleida Viva: cómo funciona el juego

Estos documentos explican el juego tal como está en el código, pieza a pieza, con los archivos y nombres donde vive cada cosa. El índice general de la documentación está en [../README.md](../README.md); los datos, en [../datos/README.md](../datos/README.md); lo comprobado de Lleida, en [../lleida/contexto.md](../lleida/contexto.md).

## Índice

| Documento | Qué explica |
| --- | --- |
| [bucle-de-juego.md](bucle-de-juego.md) | Qué hace el jugador cada semana, en cada modo, hasta el final de la partida |
| [motor.md](motor.md) | El motor (`src/motor`): orden del turno, decisiones, efectos, eventos, reglas, saturación, desplazamientos, presupuesto, constantes, impacto medido e idioma |
| [idiomas.md](idiomas.md) | Catalán, castellano e inglés: cómo se elige, diccionarios por área, datos traducidos, la IA en cada idioma, normas de estilo y glosario |
| [vecinos.md](vecinos.md) | El modelo de vecino: rasgos, necesidades, memoria, ánimo, contagio; protagonistas y residentes |
| [ia.md](ia.md) | Qué escribe la IA, con qué modelo y parámetros, y el modo sin conexión |
| [interfaz.md](interfaz.md) | La pantalla y sus componentes, el mapa vivo, la gente que camina, la visita guiada, accesibilidad y rendimiento |
| [modo-infantil.md](modo-infantil.md) | El modo infantil: personajes, situaciones y pantalla |
| [arte-y-sonido.md](arte-y-sonido.md) | Colores, temas, iconos y lo que es solo dirección visual |
| [demo.md](demo.md) | La visita guiada y el guion de la demo para el jurado |
| [plan.md](plan.md) | Qué está hecho y qué falta |
| [glosario.md](glosario.md) | Términos del juego y del código |

## La idea en pocas líneas

1. Decides en la Paeria. Cada turno es una semana (52 por partida). En un consell se abre una situación de convivencia y eliges una opción; en modo adulto también activas o retiras políticas con presupuesto.
2. Cada opción dice quién gana, quién pierde y qué cambia en el barrio. Siempre hay alguien que sale perdiendo.
3. El motor (determinista, con semilla) calcula todos los números: indicadores de cada consell y necesidades y ánimo de cada vecino. La IA solo pone voz: pensamientos, reacciones, conversación, crónica e informe.
4. En Lleida viven los vecinos del juego: 40 protagonistas con historia propia y residentes generados con ficha completa (cifras en [../README.md](../README.md)). Una parte de ellos camina por el mapa en cada franja del día, con el color de su ánimo.
5. Lo malo pesa más que lo bueno (aversión a la pérdida) y el problema que se sanciona puede desplazarse al consell vecino.
6. No hay nota final: el informe cuenta quién ha ganado y quién ha perdido con tus decisiones.
7. Hay dos modos con el mismo motor: adulto (presupuesto y políticas) e infantil (situaciones y personajes propios, sin presupuesto).

## Cómo cumple los 5 puntos de la demo del reto

| Punto del reto | Dónde se ve |
| --- | --- |
| 1. Dos situaciones de convivencia o más | 104 situaciones adultas y 24 infantiles; la visita guiada usa dos de ellas ([demo.md](demo.md)) |
| 2. Tres perfiles o más | 17 perfiles; ánimo por perfil, fichas y reacciones ([vecinos.md](vecinos.md)) |
| 3. Decisiones de la persona usuaria | Opciones de cada situación y políticas ([bucle-de-juego.md](bucle-de-juego.md)) |
| 4. Efectos distintos según el perfil | Ganan y pierden en cada opción, ánimo de cada vecino, indicadores por consell y el mapa ([motor.md](motor.md)) |
| 5. IA real | Pensamientos, reacciones, conversación, crónica e informe, con trazas visibles ([ia.md](ia.md)); la IA real no se ha probado con una clave (ver [ia.md](ia.md), sección 11) |

## Referencias visuales

No usa nombres, iconos ni estética de ningún juego comercial ([arte-y-sonido.md](arte-y-sonido.md)).
