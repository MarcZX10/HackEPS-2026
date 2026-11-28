# Bucle de juego

Estado: alineado con el código a 28/11/2026

Parámetros reales en [motor.md](motor.md). Lo que aún no existe está en «Pendiente / ideas» al final.

## 1. Qué hace el jugador

Es la persona que decide en la Paeria. No dirige a los vecinos: atiende la situación de la semana, fija políticas y mira cómo reacciona la ciudad.

| Verbo | Dónde | Efecto |
| --- | --- | --- |
| Mirar | Mapa de zonas (por capa), plaza, ficha y lista de vecinos, gráficos | Información (no gasta nada) |
| Atender la situación | Panel de situación | Elegir una opción con efectos y coste |
| Activar o retirar una política | Panel «Políticas» | Coste de entrada, mantenimiento semanal, requisitos e incompatibilidades |
| Hablar con un vecino | Ficha | Pregunta libre; responde la IA con su voz |
| Consultar | Reacciones, crónica, trazas | Entender quién gana y quién pierde |
| Pasar de semana | Botón «Pasar a la semana N» | El motor resuelve la semana |

## 2. Sesión

Una partida dura **52 turnos (una semana cada uno)** y empieza la primera semana de enero. El botón «Partida de demo» usa la semilla 2026 (misma partida cada vez); «Nueva partida» usa una semilla aleatoria. La partida termina en la semana 52 o antes si una regla desbloquea un final (`FIN_*`); entonces se pide el informe automáticamente. El informe también se puede pedir en cualquier momento.

## 3. Un turno paso a paso

| # | Paso | Quién | Dónde se ve |
| --- | --- | --- | --- |
| 1 | Hay una situación abierta en una zona (el motor la eligió al cerrar la semana anterior) | Motor | Panel de situación; ❗ en el mapa |
| 2 | **Decidir:** se elige una opción. Se aplican sus efectos (los retardados se encolan) y se paga su coste | Jugador y motor | Chips de efectos; mapa y gráficos |
| 3 | La IA escribe las reacciones de hasta 6 vecinos | IA (Haiku) | Panel de situación |
| 4 | Opcional: activar o retirar políticas | Jugador | Panel «Políticas» y presupuesto |
| 5 | **Pasar de semana** (`avanzarTurno`): pendientes y caducidad, inercia, eventos, reglas, vecinos, presupuesto, nueva situación | Motor | «Registro del motor» |
| 6 | La IA escribe la crónica y los pensamientos | IA (Opus y Haiku) | «La Veu del Barri», fichas |
| 7 | Si hay final o es la semana 52: informe | IA (Opus) | Informe final |

Orden exacto de los pasos del motor: [motor.md](motor.md), sección 4. Los números de la decisión se aplican en el paso 2, no al pasar de semana. La situación siempre se resuelve eligiendo opción: no existe «dejar pasar» una alerta.

## 4. Franjas

Las situaciones y la rutina de los vecinos usan `manana`, `tarde`, `noche` y `madrugada`. Hoy las franjas **solo** afectan a (a) qué vecinos se dibujan en la plaza (selector de franja), (b) qué tramos de la rutina cuentan para cada necesidad (el descanso mira la noche y la madrugada) y (c) los conflictos entre vecinos. No hay animación de franjas al pasar de semana. La `franja` de una situación se muestra en el panel pero no filtra su selección.

## 5. Presupuesto

| Cualitativo | Puntos |
| --- | --- |
| cero | 0 |
| bajo | 1 |
| medio | 2 |
| medio-alto | 3 |
| alto | 4 |
| ahorro | −1 |

- Saldo inicial 20. Cada semana: +2 menos el mantenimiento de las políticas activas (cero 0, bajo 1, medio 2, alto 3).
- No hay tope de acumulación.
- Una política no se puede activar si el saldo no cubre su coste. Una opción de situación sí se puede elegir aunque deje el saldo negativo.
- R038 se dispara con mantenimiento total ≥ 12 y bloquea seis políticas (A026, A033, A034, A037, A057, A059). El bloqueo se levanta cuando el mantenimiento vuelve a bajar de 12.

## 6. Finales

No hay final «ganador». Los desbloquean reglas; en cuanto hay uno, la partida termina.

| Final | Regla | Condición |
| --- | --- | --- |
| `FIN_CONVIVIAL` | R008 | Convivencia media > 80 durante 4 turnos |
| `FIN_FRACTURA` | R009 | Convivencia media < 25 durante 3 turnos |
| `FIN_EQUILIBRIO` | R010 | Inclusión ≥ 60, ruido ≤ 50 y confianza ≥ 60 (medias) |
| `FIN_VIGILADA` | R011 | 5 de las últimas 6 entradas de vigilancia y confianza media < 40 |

Si no se desbloquea ninguno, la partida llega a la semana 52 y el informe se escribe sin etiqueta de final. El informe termina con una pregunta abierta, no con una puntuación.

## Pendiente / ideas

- **Partida normal de 16 turnos** con inicio en otoño, partida corta de 6 turnos para el jurado (semilla `DEMO-1`, 12 acciones preseleccionadas, situaciones guionadas, inicio en mayo) y modo práctica (sin IA, con deshacer). `config.modo`. Hoy solo hay la partida de 52 semanas.
- **Tutorial integrado** en los turnos 1 y 2; pantalla de título con idioma, modo y semilla.
- **Tres alertas por turno** en tres zonas, atender una y que las demás apliquen su opción `no_intervenir` al 50 %.
- **Las cuatro franjas animadas** al cerrar la semana y detección de choques visible en la plaza.
- **Reglas de ritmo:** no repetir tema seguido, una alerta «amable» de cada tres, máximo un evento aleatorio por turno; fases de ritmo (aprender, equilibrar, pagar facturas, cierre).
- **Saldo negativo:** impedir acciones y limitar las opciones con coste a `cero` o `bajo`; tope de acumulación.
- **Resolución de finales** con prioridad (`FIN_FRACTURA`, `FIN_VIGILADA`, `FIN_CONVIVIAL`, `FIN_EQUILIBRIO`) y el mensaje «tu Lleida no encaja en ningún retrato».
- **Ayudas:** «¿Por qué ha pasado esto?» con los números del motor, «Deshacer semana» en modo práctica, «Cerrar mandato» desde el turno 3 en la partida corta.
- **Gana/pierde por perfil** antes de confirmar la opción.
