# Motor determinista

Estado: alineado con el código a 28/11/2026

El motor decide todos los números. Vive en `src/motor`, es TypeScript puro (sin React, sin `fetch`, sin `Date.now()`, sin `Math.random()`) y funciona en Node, en un test o en el navegador. Las funciones son puras: reciben un `Estado` y devuelven uno nuevo (clonan con `structuredClone`).

Lo que el código no hace todavía está en la sección «Pendiente / ideas» al final.

## 1. Archivos de `src/motor`

| Archivo | Qué hay |
| --- | --- |
| `tipos.ts` | Tipos de los datos (`Perfil`, `Zona`, `Situacion`, `Opcion`, `Accion`, `Evento`, `Regla`, `Rasgo`, `Necesidad`, `Vecino`, `Datos`) y del estado (`Estado`, `VecinoEstado`, `AccionActiva`, `Pendiente`, `EntradaHistorial`) |
| `datos.ts` | Importa `docs/datos/*.json` (fuente única) y los exporta como `DATOS`. Constantes: `INDICADORES_ZONA` (9), `MESES`, `ESCALA_DELTA` = 5, `COSTE_PUNTOS`, `MANTENIMIENTO_PUNTOS` |
| `rng.ts` | `siguiente(rng)` (mulberry32, devuelve `[valor, nuevoEstado]`) y `elegirPonderado(pesos, rng)`. El estado del RNG vive en `Estado.rng` |
| `reglas.ts` | Intérprete de `si_expr`: `analizar` (texto a AST), `evaluar`, `usaZona`, `separarTurnos`. Sin `eval` |
| `vecinos.ts` | Necesidades, ánimo, memoria, contagio, `satisfaccionPerfiles`, `conflictos`, `etiquetaAnimo`, `vecinoInicial` |
| `simulacion.ts` | `crearPartida`, `avanzarTurno`, `elegirSituacion`, `decidir`, `activarAccion`, `desactivarAccion`, `puedeActivar`, `evaluarReglas`, eventos, `indicadoresGlobales`, `mantenimientoTotal`, `mes`, `partidaTerminada` |
| `index.ts` | API pública (reexporta lo anterior) |
| `motor.test.ts` | Tests Vitest (sección 10) |

Reglas de arquitectura:

- `src/motor` no importa nada de `src/ia`, `src/estado` ni React. La UI y la IA importan del motor, nunca al revés.
- Los datos se importan directamente desde `docs/datos/*.json` (no hay copia ni script de build).
- La IA recibe un resumen del estado (`src/ia/contexto.ts`) y nunca escribe en él. Ver [ia.md](ia.md).
- El estado es serializable a JSON y se manda tal cual a `/api/ia`.

## 2. Parámetros reales

| Constante | Valor | Dónde |
| --- | --- | --- |
| `PRESUPUESTO_INICIAL` | 20 | `simulacion.ts` |
| `PRESUPUESTO_POR_TURNO` | 2 (menos el mantenimiento de las acciones activas) | `simulacion.ts` |
| `TURNOS_POR_PARTIDA` | 52 (1 turno = 1 semana; el turno 0 es la primera semana de enero) | `simulacion.ts` |
| `ENFRIAMIENTO_REGLA` | 4 turnos | `simulacion.ts` |
| `ENFRIAMIENTO_SITUACION` | 10 turnos | `simulacion.ts` |
| `FACTOR_CIUDAD` | 0,4: un efecto de indicador sin zona se reparte a todas las zonas multiplicado por 0,4 | `simulacion.ts` |
| `INERCIA` | 0,08 hacia un equilibrio de 55 (40 para `ruido`) | `simulacion.ts` |
| `MEMORIA_MAX` | 40 puntos de ánimo (tope en valor absoluto) | `simulacion.ts` |
| `ESCALA_DELTA` | 5: delta 1 = 5 puntos | `datos.ts` |
| Calentamiento | 8 iteraciones de `recalcularVecinos` al crear la partida | `simulacion.ts` |
| Valores iniciales de zona | `55 ± 10` (`ruido`: `40 ± 10`), con el RNG de la semilla. Ficticios | `crearPartida` |
| Semilla por defecto | 2026 (la de «Partida de demo»); número entero | `crearPartida` |
| Acciones bloqueadas al inicio | A028, A044, A048, A049 (si existen en los datos) | `crearPartida` |

Tabla de costes (`COSTE_PUNTOS`): cero 0, bajo 1, medio 2, medio-alto 3, alto 4, ahorro −1. Mantenimiento (`MANTENIMIENTO_PUNTOS`): cero 0, bajo 1, medio 2, alto 3.

## 3. Estado (`Estado`)

| Campo | Contenido |
| --- | --- |
| `turno`, `semilla`, `rng` | Semana actual (desde 0), semilla y estado del RNG |
| `zonas` | `Record<zona, Record<indicador, 0..100>>` con los 9 indicadores de zona |
| `vecinos` | Por vecino: `necesidades`, `animo`, `memoria` (un número, ±40), `ultimoCambio` |
| `activas` | `{ id, zona?, desde, hasta? }` (`hasta` = turno en que expira, excluido) |
| `bloqueadas`, `desbloqueadas` | Ids de acciones |
| `eventosActivos` | Eventos lanzados este turno (se vacía cada turno) |
| `pendientes` | Efectos retardados: `{ turno, zona?, clave, delta, origen }` |
| `historial` | `{ turno, clase: situacion/accion/evento/regla, id, opcion?, tipo?, zona? }` |
| `contadores` | Rachas de `turnos >= N`, clave `regla|zona` (o `regla|ciudad`) |
| `enfriamiento` | `regla|zona` a turno desde el que puede volver a disparar |
| `reglasUnaVez`, `finales` | Reglas `una_vez` ya disparadas y `FIN_*` desbloqueados |
| `presupuesto` | Puntos |
| `situacion` | `{ id, zona }` de la situación abierta (o `undefined`) |
| `usadas` | Situación a último turno en que salió |
| `encadenadas` | Situaciones apuntadas por decisiones previas |
| `registro` | Mensajes legibles del último turno (para la UI y la IA) |

## 4. Orden del turno (`avanzarTurno`)

Hace `turno += 1`, vacía `registro` y ejecuta, en este orden:

| # | Paso | Detalle |
| --- | --- | --- |
| 1 | Pendientes y caducidad | Se aplican los `pendientes` con `turno <= turno actual`. Las acciones con `hasta <= turno` se retiran con mensaje «Termina: …» (no se revierte su efecto) |
| 2 | Inercia | Cada indicador de cada zona se mueve un 8 % hacia 55 (40 en `ruido`) |
| 3 | Eventos | `lanzarEventos` (sección 7). Primero vacía `eventosActivos` |
| 4 | Reglas | `evaluarReglas` (sección 8) |
| 5 | Vecinos | `recalcularVecinos` (ver [vecinos.md](vecinos.md)) |
| 6 | Presupuesto | `presupuesto += 2 − mantenimientoTotal` |
| 7 | Nueva situación | `elegirSituacion` (sección 9) |

Después de `avanzarTurno`, el jugador llama a `decidir` (efectos de la opción elegida) y puede llamar a `activarAccion`/`desactivarAccion` en cualquier momento. `partidaTerminada` es verdadero si `turno >= 52` o hay algún `FIN_*` en `finales`. Un final desbloqueado termina la partida (no hay prioridad entre finales).

## 5. Efectos (`aplicarEfectos`)

Una clave es un **indicador** (uno de los 9) o un **perfil** (`P\d+`). Puntos = `delta × 5 × factor`.

- Indicador: con zona, se suma a esa zona; sin zona, a todas multiplicado por `FACTOR_CIUDAD` (0,4). Siempre recortado a 0..100.
- Perfil: se suma a la **memoria** de cada vecino de ese perfil (tope ±40). Factor ×1 si el vecino vive en la zona o pasa por ella según su rutina (o si no hay zona); ×0,5 si no (parámetro `lejos`).
- Reglas: una regla zonal usa `lejos = 0`, es decir, sus efectos de perfil solo llegan a vecinos cercanos a esa zona.
- Retardos (`programarEfectos`): las claves de `efectos` que tienen `retardo[clave] > 0` se encolan en `pendientes` para `turno + retardo`; el resto, al momento. Una clave en `retardo` que no esté en `efectos` se ignora, sin aviso.
- `desactivarAccion`: aplica `efectos` de la acción con factor −0,5 (devuelve la mitad; incluye los que eran retardados) en su zona. No toca `pendientes` ya encolados.

## 6. Acciones

| Función | Comportamiento |
| --- | --- |
| `puedeActivar` | Falla si: no existe; está en `bloqueadas` sin estar en `desbloqueadas`; ya está activa (por id, en cualquier zona); falta algún `requiere`; hay algún `incompatible` activo; `presupuesto < COSTE_PUNTOS[coste]` |
| `activarAccion` | Si `alcance === "zona"` usa la zona pasada o la más tensa (`zonaMasTensa` = menor convivencia). Registra `{ id, zona, desde, hasta }` (`hasta` solo con duración «N turnos»; `permanente` no caduca). Descuenta el coste y aplica los efectos (con retardos) al activar |
| Mantenimiento | `mantenimientoTotal` suma `MANTENIMIENTO_PUNTOS[coste_mantenimiento]` de las activas; se paga cada turno en el paso 6 |
| `decidir` | Aplica los efectos de la opción en la zona de la situación, descuenta `COSTE_PUNTOS[coste]` **sin comprobar saldo** (el presupuesto puede quedar negativo), apunta el historial, añade las `encadena` de la situación a `encadenadas` y cierra la situación |

Las acciones no re-aplican efectos cada turno (no hay «sostén»).

## 7. Eventos (`lanzarEventos`)

Se evalúan los 35 eventos en orden. `eventosActivos` solo contiene los de este turno, así que `evento.activo(E)` dura **un turno**.

| Caso | Cuándo ocurre |
| --- | --- |
| `cuando` sin mes ni estación y distinto de `aleatorio` («fecha sin verificar») | Nunca: no se lanza solo |
| De calendario (mes en `cuando`) | La primera semana de su mes |
| De calendario (estación en `cuando`) | La primera semana del primer mes de su estación (marzo, junio, septiembre, diciembre) |
| Probabilístico (`aleatorio` o con `probabilidad`) | Cada semana, dentro de su mes o estación, con tirada del RNG contra `probabilidad` (0,05 si no la tiene) |

Al ocurrir: `aplicarEfectos` con la zona del evento (`ciudad` = sin zona, ×0,4), entrada en `historial` y mensaje «Evento: …» en `registro`. Las estaciones se calculan con el mes (invierno dic-feb, primavera mar-may, verano jun-ago, otoño sep-nov).

## 8. Reglas (`reglas.ts` y `evaluarReglas`)

### 8.1 Gramática del intérprete

```
expr    := or
or      := and ("||" and)*
and     := unario ("&&" unario)*
unario  := "!" unario | comp
comp    := valor (("<"|"<="|">"|">="|"=="|"!=") valor)?
valor   := numero | ident ("." ident)* ("(" args ")")? | "(" expr ")"
args    := arg ("," arg)*     arg := ident "=" valor | valor
```

Variables: `zona.<indicador>`, `zona.id`, `global.<indicador>`, `global.mantenimiento_total`, `global.satisfaccion_media`, `global.satisfaccion_min` (media y mínimo de `satisfaccionPerfiles`), `turnos`. Funciones: `accion.activa(Axxx)`, `evento.activo(Exxx)`, `historial.tipo(t, ultimos=N)`, `historial.accion_repetida(ultimos=N)`, `historial.zonas(Axxx)`. Un identificador suelto (`Z13`, `sancion`) vale como texto. `==` y `!=` comparan como texto; el resto, como número. Una función desconocida devuelve `false` (la regla no dispara).

### 8.2 Semántica

- **Zonal:** si la expresión usa `zona.*` (`usaZona`), se evalúa una vez por zona; si no, una sola vez («ciudad»). `zona.X` sin zona vale la media global.
- **`turnos >= N`:** `separarTurnos` lo separa del resto; significa que el resto se cumple N turnos seguidos. El contador está en `contadores[regla|zona]` y se pone a 0 al fallar.
- **`accion.activa(A)`:** cierto si A está activa y, al evaluar una zona, es de esa zona o de toda la ciudad (sin zona).
- **`historial.tipo` y `accion_repetida`:** miran las últimas N entradas del historial de clase `situacion` o `accion` (por defecto 3).
- **`historial.zonas(A)`:** zonas distintas en el historial con entrada de id A.
- **Enfriamiento:** tras disparar, la regla (por zona) no vuelve a hacerlo hasta 4 turnos después.
- **`una_vez`:** se dispara una sola vez en toda la partida (aunque sea zonal, se corta en la primera zona).
- **Efectos al disparar:** `efectos` (ver sección 5), `desbloquea` (`A…` a `desbloqueadas`; `FIN_*` a `finales`), `bloquea` (a `bloqueadas`), entrada en `historial` y mensaje en `registro`.
- Las reglas se evalúan en el orden del JSON y **cada una ve los efectos de las anteriores** (no hay snapshot).

## 9. Selección de situación (`elegirSituacion`)

Una sola situación por turno. Candidatas: las que no han salido en los últimos 10 turnos. `puntuarSituacion` calcula el peso y `elegirPonderado` elige con el RNG (proporcional al peso).

| Paso | Efecto en el peso |
| --- | --- |
| Base | 1 |
| Está en `encadenadas` | +4 |
| Temporada contiene el mes actual | +3 |
| Temporada indicada, no «todo» y sin el mes ni la estación | × 0,4 |
| Malestar de la zona: `(100 − convivencia + ruido + 100 − limpieza + 100 − seguridad_noche) / 4`, dividido por 25 | + 0 a 4 |
| Hay un `conflicto` en esa zona y el tema o título casan con `ruido|botell|ocio|noche|fiesta|terraza` | +2 |
| Situación genérica (sin `zona`) | × 0,5 |

La zona de una genérica es la más tensa (`zonaMasTensa`). Si ningún peso es positivo no se abre situación. No se filtra por `franja`.

## 10. Tests y herramientas

- `src/motor/motor.test.ts` (Vitest, 8 tests): las 40 reglas se analizan; hay 40 vecinos y todos los perfiles tienen alguno; el intérprete compara y combina; la partida es determinista con la misma semilla; una decisión mueve indicadores de su zona y se calcula la satisfacción de todos los perfiles; las acciones respetan presupuesto, requisitos y se desactivan; una regla de umbral dispara y queda en el historial; un año entero (52 turnos) mantiene indicadores y ánimo en rango.
- `docs/datos/validar.py`: valida los JSON (claves de efecto, deltas −3..3, ids únicos, referencias).
- `scripts/simular.ts`: `npx tsx scripts/simular.ts [semilla] [primera|ultima|mediacion|sancion|azar]` juega una partida de hasta 52 turnos sin interfaz y escribe indicadores, satisfacción por perfil y reglas disparadas.
- `npm run comprobar` = validar + typecheck + tests.

## Pendiente / ideas

Estas ideas estaban en el diseño original y el código aún no las hace.

- **Estructura en más archivos:** `estado.ts`, `turno.ts`, `efectos.ts`, `acciones.ts`, `eventos.ts`, `finales.ts`, `conflictos.ts`. Hoy todo está en `simulacion.ts` y `vecinos.ts`.
- **Validación Zod de los datos** en `datos.ts` (hoy solo hay `validar.py` y los tests).
- **Config y semilla de texto** (`DEMO-1`), modo corta (6 turnos), modo práctica, modo guion (`config.guion`) y calendario con inicio configurable. Hoy la semilla es un número y la partida dura 52 semanas desde enero.
- **Sostén de acciones:** re-aplicar un 25 % de sus efectos cada turno.
- **Retirada en cascada:** si se retira una acción requerida, retirar las dependientes. Hoy no pasa.
- **Saldo negativo:** bloquear acciones y opciones con coste cuando el saldo sea negativo; tope de acumulación. Hoy `decidir` no comprueba saldo.
- **Saturación (R005):** multiplicar por 0,5 el efecto de la medida repetida. R005 se dispara pero no tiene efecto codificado.
- **Desplazamiento a la zona vecina (R003, R006):** requiere adyacencia entre zonas (`vecinas` en `zonas.json`), que no existe.
- **Modificadores** de `modifica`, `condicion`, `efectos_secundarios` y `nota` (por ejemplo, S100-B «requiere educadores» no deshabilita la opción; E021 «a la mitad con A007 y A050»). Hoy son texto informativo.
- **Opciones desatendidas:** hoy la situación se resuelve siempre eligiendo una opción; no existe «no atender» con `no_intervenir` al 50 %.
- **3 alertas por turno** en 3 zonas, con muestreo softmax y `motivos` explicables; filtro por `franja`; evitar el mismo tema dos veces seguidas; subir peso por eventos afines (`situaciones_relacionadas`) y por perfiles poco atendidos.
- **Duración de eventos** distinta de 1 turno (E020 rumor hasta A050 o 4 turnos) y máximo 1 aleatorio por turno.
- **Resolución de finales** con prioridad (`FIN_FRACTURA`, `FIN_VIGILADA`, `FIN_CONVIVIAL`, `FIN_EQUILIBRIO`) y partida sin final etiquetado.
- **`previsualizar`** (gana/pierde por perfil sin consumir RNG) y **`explicar`** («¿por qué ha pasado esto?»).
- **Retardos huérfanos:** emitir aviso cuando una clave de `retardo` no está en `efectos`.
- **Replays** exportables y test de regresión con snapshot; tests de simulación masiva (1000 partidas) y de propiedades.
- **Regla ESLint** que prohíba `Math.random`/`Date.now` dentro de `src/motor`.
