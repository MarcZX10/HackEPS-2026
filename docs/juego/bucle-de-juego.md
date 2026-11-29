# Bucle de juego

Estado: alineado con el código a 29/11/2026.

Los parámetros reales (costes, semanas, finales, saturación) están en [motor.md](motor.md). Este documento dice qué hace la persona que juega, en la pantalla tal como está hoy. Lo que aún no existe está en «Pendiente / ideas» al final.

## 1. Qué hace el jugador

Es la persona que decide en la Paeria. No dirige a los vecinos: atiende la situación de la semana, fija políticas y mira cómo reacciona la ciudad.

| Verbo | Dónde está en la pantalla | Efecto |
| --- | --- | --- |
| Mirar | Mapa (capa de color y gente que camina), selector de consell, pestaña «El barrio» | Información. No gasta nada |
| Atender la situación | Tarjeta de situación, a la izquierda | Elegir una opción: efectos y coste |
| Activar o retirar una política | Pestaña «Políticas», dentro de «Explora» | Coste de entrada, mantenimiento semanal, requisitos e incompatibilidades |
| Ver a un vecino | Pestaña «Vecinos», clic en un vecino del mapa o en la inicial de la tarjeta de resultado | Ficha con ánimo, necesidades, rasgos y rutina |
| Hablar con un protagonista | Ficha de vecino, solo en modo adulto | Pregunta libre o una de las sugeridas. Responde la IA con su voz |
| Consultar | Pestaña «Evolución», pestaña «Crónica» (crónica, informe y trazas) | Entender quién gana y quién pierde |
| Pasar de semana | Botón «Pasar a la semana N» o tecla N | El motor cierra la semana |

La cabecera no tiene botón de semana. Muestra la semana y el mes, el presupuesto (en modo adulto), la visita guiada y el menú de partida.

## 2. La partida

- Una partida dura **52 semanas**. La primera es la primera semana de enero. La semana 1 ya tiene una situación abierta al cargar la página.
- El menú (`⋯`) ofrece «Partida de ejemplo (siempre la misma)», que es la partida de semilla 2026, y «Nueva partida aleatoria». Las dos conservan el modo. También descarga la partida en JSON y tiene el interruptor de atajos de teclado.
- El modo (adulto o infantil) se recuerda en el navegador (`localStorage`, clave `lleida-viva-modo`).
- La partida termina en cuanto se desbloquea un final `FIN_*` o al llegar a la semana 52. Entonces aparece el informe final arriba de la pantalla y en la pestaña «Crónica». Ver [motor.md](motor.md), sección 16, para lo que pasa después.
- El informe se puede pedir en cualquier momento, con el botón «Actualizar informe» de la pestaña «Crónica». Al terminar la partida se pide solo.

## 3. Una semana, paso a paso (modo adulto)

| # | Paso | Quién | Dónde se ve |
| --- | --- | --- | --- |
| 1 | Hay una situación abierta en un consell. La eligió el motor al cerrar la semana anterior | Motor | Tarjeta de situación y, en el mapa, un foco en el consell |
| 2 | **Decidir.** Se elige una opción que está disponible. Sus efectos se aplican al momento, los retardados se programan y se paga el coste | Jugador y motor | Tarjeta de resultado |
| 3 | La IA escribe la reacción de hasta 6 protagonistas que más cambian | IA (tarea `reacciones`) | Tarjeta de resultado, en «Cómo lo viven los vecinos» |
| 4 | Opcional: activar o retirar políticas, en cualquier momento de la semana | Jugador | Pestaña «Políticas» y presupuesto |
| 5 | **Pasar de semana.** Se llama a `avanzarTurno`: efectos retardados, caducidad, eventos, reglas, vecinos, presupuesto y nueva situación | Motor | Avisos (hasta tres) y registro del motor |
| 6 | La IA escribe la crónica y los pensamientos de los protagonistas visibles | IA (tareas `cronica` y `pensamientos`) | Pestaña «Crónica» y fichas |
| 7 | Si la partida ha terminado, se pide el informe | IA (tarea `informe`) | Arriba de la pantalla y pestaña «Crónica» |

El orden exacto de los pasos del motor está en [motor.md](motor.md), sección 6. Los efectos de la decisión se aplican en el paso 2, no al pasar de semana.

### 3.1 Qué ve el jugador antes de decidir

En cada opción de la tarjeta de situación aparecen:

- El texto de la opción y su coste (Gratis, €, €€, €€€, €€€€ o Ahorra).
- Los perfiles que ganan y los que pierden, con su número (por ejemplo, «Persona mayor o con movilidad reducida +2»).
- Los indicadores del barrio que cambian, en verde o en rojo según sea bueno o malo para esa cifra. Si hay retardo, lo dice («en 2 sem.»).
- Si la opción no está disponible, el motivo (por ejemplo, «No disponible: hace falta educadores de calle activos»). La opción queda desactivada y el motivo se ve en la tarjeta.
- Si la misma medida ya se ha usado en ese consell, el porcentaje que rinde (por ejemplo, «rinde un 67 %»).
- Abajo, «Lo que está en juego»: el trade-off de la situación.

Una situación siempre tiene salida: si no hay ninguna opción disponible, queda la de no intervenir (o la primera). Ver [motor.md](motor.md), sección 11.

### 3.2 Qué ve después de decidir

La tarjeta de resultado muestra:

- La opción elegida y la situación.
- **En el barrio, ahora:** los indicadores del consell que han cambiado, antes y después.
- **Más adelante:** los efectos retardados y en cuántas semanas llegan.
- **Cómo lo viven los vecinos:** hasta seis protagonistas a los que más les ha cambiado la memoria con esta decisión (`cambios` en `src/estado/partida.ts`), con la frase de la IA. Cada uno lleva a su ficha. Los residentes no aparecen aquí.
- El botón **Pasar a la semana N**.

### 3.3 Pasar la semana

- El botón está en la tarjeta de resultado, o en la tarjeta «Sin situación» si la semana no tiene situación. Mientras la IA escribe la crónica, el botón dice «Escribiendo la crónica…» y queda ocupado.
- La tecla **N** pasa la semana solo si no hay situación abierta.
- No se puede pasar con una situación abierta: `avanzar` no hace nada. Hay que decidir antes.
- Tras pasar, aparecen hasta tres avisos flotantes con lo que ha pasado: eventos, reglas que han saltado y efectos que terminan. Los de error no se quitan solos (tienen su botón ×). Los demás se cierran a los 5 segundos, y se pausan con el ratón o el foco encima.

## 4. Las pestañas de «Explora»

Debajo del mapa hay cinco pestañas. Solo se ve una cada vez.

| Pestaña | Qué hay |
| --- | --- |
| El barrio | Indicadores del consell (o de la ciudad) y satisfacción por perfil |
| Vecinos | Lista de vecinos del consell: protagonistas y residentes |
| Políticas | Lista de acciones, con búsqueda, filtro «Solo disponibles» y pestañas por ámbito. Activar o retirar |
| Evolución | Gráficos de la historia de la partida (`historia` del store), con los indicadores que se eligen |
| Crónica | La crónica de la semana, el informe final y las trazas de la IA |

## 5. Consell y capa

- Se elige un consell pulsando en el mapa. Con el teclado, las flechas ← y → recorren los consells y Esc vuelve a toda Lleida.
- El consell elegido cambia los indicadores, el mapa, la lista de vecinos, los gráficos y las políticas.
- El mapa se colorea con uno de los nueve indicadores de `CAPAS` (convivencia, ruido, seguridad de noche, seguridad de día, inclusión, limpieza, confianza, actividad y uso del espacio). Se elige en el selector del mapa o en los indicadores.
- Una política de alcance «zona» se aplica al consell elegido. Si no hay ninguno, se aplica al más tenso.

## 6. Franjas

Las situaciones y la rutina de los protagonistas usan las franjas `manana`, `tarde`, `noche` y `madrugada`. En la pantalla, la franja solo afecta a dos cosas:

- **El mapa.** Tiene un selector de franja (mañana, tarde, noche, madrugada; por defecto tarde). Cambia quién camina por la calle y el color de la noche. No avanza sola al pasar de semana.
- **Las necesidades y los conflictos del motor.** El descanso mira la noche y la madrugada, y los conflictos se calculan por franja (ver [vecinos.md](vecinos.md), sección 5.1 y 6).

La franja de una situación no se muestra en la pantalla y no filtra su selección.

## 7. Presupuesto

| Cualitativo | Puntos |
| --- | --- |
| cero | 0 |
| bajo | 1 |
| medio | 2 |
| medio-alto | 3 |
| alto | 4 |
| ahorro | −1 |

- Saldo inicial: 20. Cada semana: +2, menos el mantenimiento de las políticas activas (cero 0, bajo 1, medio 2, alto 3).
- No hay tope de acumulación.
- Una política no se puede activar si el saldo no cubre su coste. Tampoco se elige una opción de situación cuyo coste el saldo no cubre; «no intervenir» es gratis. El mantenimiento sí puede dejar el saldo en negativo: entonces se avisa al pasar de semana («Presupuesto en negativo…») y no se activa nada nuevo con coste.
- Si el mantenimiento total llega a 12, la regla R038 bloquea seis políticas (A026, A033, A034, A037, A057 y A059). Se levantan cuando el mantenimiento baja de 12.
- Retirar una política no devuelve su coste de entrada. Devuelve la mitad de su efecto sobre los indicadores (ver [motor.md](motor.md), sección 8.2).

El presupuesto solo se ve en modo adulto.

## 8. Finales

No hay final ganador. Los desbloquean reglas. En cuanto hay uno, la partida termina.

| Final | Regla | Condición |
| --- | --- | --- |
| `FIN_CONVIVIAL` | R008 | Convivencia media mayor de 80 durante 4 semanas seguidas |
| `FIN_FRACTURA` | R009 | Convivencia media menor de 25 durante 3 semanas seguidas |
| `FIN_EQUILIBRIO` | R010 | Inclusión media de 60 o más, ruido medio de 50 o menos y confianza media de 60 o más |
| `FIN_VIGILADA` | R011 | Al menos cinco de las seis últimas decisiones o políticas son de tipo vigilancia, y la confianza media es menor de 40 |

Si no se desbloquea ninguno, la partida llega a la semana 52 y el informe se escribe sin etiqueta de final. El informe termina con una pregunta abierta, no con una puntuación.

## 9. Modo infantil

El modo infantil usa el mismo motor, pero otra pantalla (`VistaInfantil.tsx`). Cada semana hay una situación con pregunta de niña o niño, tres opciones con icono (las 24 situaciones infantiles tienen tres) y una frase de cada personaje para cada opción. No hay presupuesto ni políticas. Los detalles están en [modo-infantil.md](modo-infantil.md).

## 10. Visita guiada

El botón «Visita guiada» abre un recorrido de 13 pasos con un guion fijo, sobre la semilla de la demo y con situaciones forzadas (`docs/datos/demo.json`). Se abre también con `?demo=1` en la dirección. Ver [demo.md](demo.md).

## Pendiente / ideas

- **Partida normal de 16 semanas** con inicio en otoño, partida corta de 6 semanas para el jurado (semilla `DEMO-1`, situaciones guionadas, inicio en mayo) y modo práctica (sin IA y con deshacer). Hoy solo hay la partida de 52 semanas.
- **Tutorial integrado** en las dos primeras semanas, y una pantalla de título con idioma, modo y semilla.
- **Las cuatro franjas animadas** al pasar de semana. Los choques ya se ven en la pestaña «El barrio» (sección 4).
- **Reglas de ritmo:** no repetir tema seguido, una alerta amable de cada tres y como máximo un evento aleatorio por semana.
- **Saldo negativo:** limitar las opciones con coste a `cero` o `bajo` mientras el saldo esté en negativo. Hoy ya se impiden las políticas y las opciones que el saldo no cubre.
- **Finales con prioridad** (`FIN_FRACTURA`, `FIN_VIGILADA`, `FIN_CONVIVIAL`, `FIN_EQUILIBRIO`) y un mensaje para partidas sin final.
- **Ayudas:** «¿Por qué ha pasado esto?» con los números del motor, «Deshacer semana» en modo práctica.
- **Gana y pierde por perfil** antes de confirmar una opción. Ya se ven los perfiles, pero no el balance de cada uno.
