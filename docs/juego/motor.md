# Motor determinista

Estado: alineado con el código a 28/11/2026

El motor decide todos los números. Vive en `src/motor`, es TypeScript puro (sin React, sin `fetch`, sin `Date.now()`, sin `Math.random()`) y funciona en Node, en un test o en el navegador. Las funciones son puras: reciben un `Estado` y devuelven uno nuevo (clonan con `structuredClone`).

Lo que el código no hace todavía está en la sección «Pendiente / ideas» al final.

## 1. Archivos de `src/motor`

| Archivo | Qué hay |
| --- | --- |
| `tipos.ts` | Tipos de los datos (`Perfil`, `Zona`, `Situacion`, `Opcion`, `Accion`, `Evento`, `Regla`, `Desplaza`, `PatronCondicion`, `Rasgo`, `Necesidad`, `Vecino`, `Datos`) y del estado (`Estado`, `VecinoEstado`, `AccionActiva`, `Pendiente`, `EntradaHistorial`, `Desplazamiento`) |
| `datos.ts` | Importa `docs/datos/*.json` (fuente única) y los exporta como `DATOS`. Constantes: `INDICADORES_ZONA` (9), `MESES`, `ESCALA_DELTA` = 5, `COSTE_PUNTOS`, `MANTENIMIENTO_PUNTOS` |
| `rng.ts` | `siguiente(rng)` (mulberry32, devuelve `[valor, nuevoEstado]`) y `elegirPonderado(pesos, rng)`. El estado del RNG vive en `Estado.rng` |
| `reglas.ts` | Intérprete de `si_expr`: `analizar` (texto a AST), `evaluar`, `usaZona`, `separarTurnos`. Sin `eval` |
| `vecinos.ts` | Necesidades, ánimo, memoria, contagio, `satisfaccionPerfiles`, `conflictos`, `etiquetaAnimo`, `vecinoInicial` |
| `simulacion.ts` | `crearPartida`, `avanzarTurno`, `elegirSituacion`, `decidir`, `activarAccion`, `desactivarAccion`, `puedeActivar`, `saturacion`, `opcionDisponible`, `opcionesDisponibles`, `vecinosDe`, `evaluarReglas` (con `desplaza`), eventos, `indicadoresGlobales`, `mantenimientoTotal`, `mes`, `partidaTerminada` |
| `index.ts` | API pública (reexporta lo anterior) |
| `motor.test.ts` | Tests Vitest (sección 10) |

Reglas de arquitectura:

- `src/motor` no importa nada de `src/ia`, `src/estado` ni React. La UI y la IA importan del motor, nunca al revés.
- Los datos se importan directamente desde `docs/datos/*.json` y `docs/datos/mapa/vecindad.json` (no hay copia ni script de build).
- La IA recibe un resumen del estado (`src/ia/contexto.ts`) y nunca escribe en él. Ver [ia.md](ia.md).
- El estado es serializable a JSON y se manda tal cual a `/api/ia`.

## 2. Parámetros reales

| Constante | Valor | Dónde |
| --- | --- | --- |
| `PRESUPUESTO_INICIAL` | 20 | `simulacion.ts` |
| `PRESUPUESTO_POR_TURNO` | 2 (menos el mantenimiento de las acciones activas) | `simulacion.ts` |
| `TURNOS_POR_PARTIDA` | 52 (1 turno = 1 semana; el turno 0 es la primera semana de enero) | `simulacion.ts` |
| `ENFRIAMIENTO_REGLA` | 4 turnos | `simulacion.ts` |
| `ENFRIAMIENTO_SITUACION` | 10 turnos: una situación no vuelve a salir antes | `simulacion.ts` |
| `VENTANA_SATURACION` | 6 semanas, la actual incluida | `simulacion.ts` |
| `PESO_SATURACION` | 0,5 (factor `1 / (1 + 0,5·n)`) | `simulacion.ts` |
| `PROB_DESPLAZAMIENTO_SANCION` | 0,5: probabilidad de que una sanción de ruido u ocio se desplace en parte | `simulacion.ts` |
| `TEMA_DESPLAZA` | `botellon\|ruido\|ocio\|fiesta\|grafiti\|patinet` (sin tildes, sobre tema y título) | `simulacion.ts` |
| `MAX_DESPLAZAMIENTOS` | 20 entradas en `Estado.desplazamientos` | `simulacion.ts` |
| `FACTOR_CIUDAD` | 0,4: un efecto de indicador sin zona se reparte a todas las zonas multiplicado por 0,4 | `simulacion.ts` |
| `INERCIA` | 0,08 hacia un equilibrio de 55 (40 para `ruido`) | `simulacion.ts` |
| `MEMORIA_MAX` | 40 puntos de ánimo (tope en valor absoluto) | `simulacion.ts` |
| `AVERSION_PERDIDA` | 2: un delta de perfil negativo pesa el doble en la memoria (aversión a la pérdida; Tversky y Kahneman, 1992, ≈2,25) | `simulacion.ts` |
| `RETENCION_MEMORIA` | 0,8: la memoria de las decisiones conserva el 80 % cada turno | `vecinos.ts` |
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
| `desplazamientos` | `{ turno, desde, a, motivo }` de los últimos 20 desplazamientos entre zonas (sección 6.3). La interfaz dibuja los de los últimos 6 turnos |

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

Después de `avanzarTurno`, el jugador llama a `decidir` (efectos de la opción elegida) y puede llamar a `activarAccion`/`desactivarAccion` en cualquier momento. `decidir` solo acepta opciones disponibles (sección 6.2). `partidaTerminada` es verdadero si `turno >= 52` o hay algún `FIN_*` en `finales`. Un final desbloqueado termina la partida (no hay prioridad entre finales).

## 5. Efectos (`aplicarEfectos`)

Una clave es un **indicador** (uno de los 9) o un **perfil** (`P\d+`). Puntos = `delta × 5 × factor`.

- Indicador: con zona, se suma a esa zona; sin zona, a todas multiplicado por `FACTOR_CIUDAD` (0,4). Siempre recortado a 0..100.
- Perfil: se suma a la **memoria** de cada vecino de ese perfil (tope ±40). Factor ×1 si el vecino vive en la zona o pasa por ella según su rutina (o si no hay zona); ×0,5 si no (parámetro `lejos`).
- Reglas: una regla zonal usa `lejos = 0`, es decir, sus efectos de perfil solo llegan a vecinos cercanos a esa zona.
- Retardos (`programarEfectos`): las claves de `efectos` que tienen `retardo[clave] > 0` se encolan en `pendientes` para `turno + retardo`; el resto, al momento. Una clave en `retardo` que no esté en `efectos` se ignora, sin aviso.
- `desactivarAccion`: aplica `efectos` de la acción con factor −0,5 (devuelve la mitad; incluye los que eran retardados) en su zona. No toca `pendientes` ya encolados.

## 6. Acciones y decisiones

| Función | Comportamiento |
| --- | --- |
| `puedeActivar` | Falla si: no existe; está en `bloqueadas` sin estar en `desbloqueadas`; ya está activa (por id, en cualquier zona); falta algún `requiere`; hay algún `incompatible` activo; `presupuesto < COSTE_PUNTOS[coste]` |
| `activarAccion` | Si `alcance === "zona"` usa la zona pasada o la más tensa (`zonaMasTensa` = menor convivencia). Registra `{ id, zona, desde, hasta }` (`hasta` solo con duración «N turnos»; `permanente` no caduca). Descuenta el coste y aplica los efectos (con retardos) al activar, escalados por la saturación de la acción en esa zona (6.1) |
| Mantenimiento | `mantenimientoTotal` suma `MANTENIMIENTO_PUNTOS[coste_mantenimiento]` de las activas; se paga cada turno en el paso 6 |
| `decidir` | Lanza un error si la opción no está disponible (6.2). Calcula la saturación de su tipo en la zona de la situación y escala sus efectos con ella (6.1). Si es una sanción de ruido u ocio, puede desplazar parte del efecto a una zona vecina (6.3). Descuenta `COSTE_PUNTOS[coste]` **sin comprobar saldo** (el presupuesto puede quedar negativo), apunta el historial, añade las `encadena` de la situación a `encadenadas` y cierra la situación |

Las acciones no re-aplican efectos cada turno (no hay «sostén»).

### 6.1 Saturación (`saturacion`)

Repetir una medida en la misma zona rinde menos. `saturacion(estado, { tipo?, accionId?, zona? })` cuenta los usos previos en las últimas 6 semanas (la actual incluida) y devuelve:

`factor = 1 / (1 + 0,5 · n)`, con `n` = usos previos en la ventana y en esa zona.

| n | Factor |
| --- | --- |
| 0 | 100 % |
| 1 | 67 % |
| 2 o más | 50 % y bajando, según `n` |

- Para una **opción** (`tipo`) cuenta las entradas de historial de clase `situacion` con el mismo tipo (p. ej. `sancion`). Para una **acción** (`accionId`) cuenta las de clase `accion` con el mismo id. Sin `tipo` ni `accionId` devuelve 1.
- Una medida del mismo tipo en otra zona no cuenta. Pasadas 6 semanas, vuelve al 100 %.
- `decidir` y `activarAccion` calculan el factor **antes** de anotar la decisión y multiplican todos los efectos de la opción o de la acción (indicadores y perfiles, también los retardados). `desactivarAccion` no se escala.
- La interfaz avisa cuando el factor baja de 99 % (ver [interfaz.md](interfaz.md)).
- R005 («Saturación de una medida») se dispara si la misma medida sale 3 veces seguidas, pero no tiene efectos: solo queda en el historial y en el registro. Su texto dice «rinde la mitad», que no es lo que hace el factor. Ver «Pendiente».

### 6.2 Condiciones de las opciones (`opcionDisponible`, `opcionesDisponibles`)

Una opción puede tener un texto `condicion` (en `docs/datos/situaciones*.json`). `docs/datos/condiciones.json` lista patrones:

- Un patrón casa si su `contiene` (en minúsculas y sin tildes) aparece en el texto de la condición.
- Si casa, la opción solo está disponible si **alguna** acción de `requiere_accion_alguna` está activa. Una acción cuenta si está en la zona de la situación o si no tiene zona (toda la ciudad). La zona es la de la situación abierta, o la de la situación si no es la abierta.
- Si ningún patrón casa, la condición no restringe nada.

Patrones actuales:

| `contiene` | Acción que hace falta | Descripción en la interfaz |
| --- | --- | --- |
| `requiere educador` | A021 | Educadores de calle activos |
| `requiere control tecnico` | A012 | Unidad de inspección y civismo activa (control técnico) |
| `catalogo del pacte` | A005 | Catálogo educativo de convivencia activo |

Ejemplo: la opción B de S100 («Vasos y música en la plaza») tiene la condición «Requiere educadores de calle disponibles». Sin A021 activa en la zona (o en la ciudad), la opción aparece deshabilitada con el motivo «No disponible: hace falta educadores de calle activos».

- `opcionDisponible(estado, situacion, opcion)` devuelve `{ ok, motivo? }`.
- **Respaldo:** si ninguna opción de la situación está disponible, sigue disponible la de tipo `no_intervenir` (o la primera, si no la hay). Una situación nunca se queda sin opción.
- `opcionesDisponibles` devuelve solo las opciones que se pueden elegir ahora.
- Los textos que no son requisitos (modificadores como «P5 +1 solo si…») no están en `condiciones.json` y el motor no los lee.
- `condiciones.json` tiene tres textos sin mapear (`sin_mapear`): S03-C («Requiere acuerdo con la operadora»), S14-B («Depende de un acuerdo con operadores») y S09-B («Requiere permisos»). No hay acción equivalente en `acciones.json`, así que esas opciones están siempre disponibles.

### 6.3 Desplazamiento de sanciones (`partirSancion`)

Una sanción sobre un tema de ruido u ocio puede llevar parte de su efecto negativo a otra zona:

- **Cuándo:** la opción es de tipo `sancion` y su tema o título (sin tildes) casa con `botellon`, `ruido`, `ocio`, `fiesta`, `grafiti` o `patinet`. Hay 19 situaciones de sanción con un tema así (por ejemplo S100, S101 o S106).
- **Qué se reparte:** solo los indicadores `ruido` y `convivencia`. En `ruido`, la parte positiva (más ruido); en `convivencia`, la parte negativa (menos convivencia). De esa parte, **la mitad se queda** en la zona y **la otra mitad** se va.
- **Tirada:** con probabilidad 0,5 (tirada del RNG del estado) se desplaza; si no, todo se queda.
- **Destino:** la vecina `vecina_mas_tranquila` (la de menor malestar, abajo).
- **Efecto:** lo que se va se aplica en la vecina, con los retardos de la opción, como un efecto de esa zona (sin el factor de ciudad).
- **Registro:** se añade a `Estado.desplazamientos` y el registro del turno dice «El problema se desplaza de A a B».

**Malestar** de una zona: `(100 − convivencia + ruido + (100 − limpieza) + (100 − seguridad_noche)) / 4`. La vecina de menor malestar es la de menor valor entre los consells de `vecinosDe(zona)` que tienen datos; en empate, gana el id más pequeño en orden alfabético.

**Vecindad:** `vecinosDe(zona)` lee `docs/datos/mapa/vecindad.json` (ver [../datos/mapa/README.md](../datos/mapa/README.md)). Devuelve una copia.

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
- **Efectos al disparar:** `efectos` (ver sección 5), `desplaza` (sección 8.3), `desbloquea` (`A…` a `desbloqueadas`; `FIN_*` a `finales`), `bloquea` (a `bloqueadas`), entrada en `historial` y mensaje en `registro`.
- **R005:** dispara con `historial.accion_repetida(ultimos=3) >= 3` y no tiene efectos (la saturación real está en 6.1).
- Las reglas se evalúan en el orden del JSON y **cada una ve los efectos de las anteriores** (no hay snapshot).

### 8.3 Reglas con `desplaza` (R003 y R006)

Una regla puede tener `desplaza: { efectos, a }`. Sus `efectos` (si los tiene) se aplican como siempre, en la zona de la regla o en toda la ciudad. Los de `desplaza` se aplican **a la vecina**, no al origen:

- **Origen:** la zona de la regla. Si la regla es global, como R003, el origen es la zona de la última decisión de tipo `sancion` del historial. Si no hay ninguna, no pasa nada.
- **Destino:** `a: "vecina_mas_tranquila"`, con la misma regla de malestar que en 6.3. `todas_vecinas` aplica los efectos a cada consell vecino con datos; el código lo soporta, pero ningún dato lo usa.
- **Efecto:** `aplicarEfectos` en el destino, con factor 1.
- **Registro:** se añade a `Estado.desplazamientos` (un registro por destino) y el mensaje «El problema se desplaza de A a B».

| Regla | Condición | Sus `efectos` (origen) | `desplaza` (vecina) |
| --- | --- | --- | --- |
| R003 «Sanciones seguidas a la juventud» | `historial.tipo(sancion, ultimos=3) >= 3` (global) | P2 −1 (a la memoria de los vecinos P2) y confianza −1 (sin zona: a todas, ×0,4) | ruido +1 |
| R006 «Desplazamiento del botellón» | `accion.activa(A026) && zona.seguridad_noche > 70` (por zona) | ninguno | ruido +1 y seguridad_noche −1 |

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

La zona de una genérica es la más tensa (`zonaMasTensa`). Si ningún peso es positivo no se abre situación. No se filtra por `franja`: las situaciones tienen `franja` en sus datos, pero el motor no la usa.

## 10. Tests y herramientas

- `npm test` (Vitest): **92 tests en 5 archivos**, todos en verde el 28/11/2026. Son `motor.test.ts`, `peatones.test.ts`, `red-calles.test.ts`, `caminantes.test.ts` e `ia.test.ts`.
- `src/motor/motor.test.ts` cubre:
  - Datos: todas las reglas se analizan; hay 40 vecinos y todos los perfiles tienen alguno.
  - Intérprete: compara y combina.
  - Partida: es determinista con la misma semilla; una decisión mueve indicadores de su zona y el ánimo de perfiles en sentidos distintos; las acciones respetan presupuesto y requisitos y se desactivan; una regla de umbral dispara y queda en el historial; un bloqueo por mantenimiento se levanta; un año entero (52 turnos) mantiene indicadores y ánimo en rango.
  - Modo infantil: guarda el modo, elige situaciones K solo en infantil, `decidir` funciona con una situación K, y un año entero no rompe.
  - Vecindad: `vecinosDe` devuelve vecinos y la relación es simétrica.
  - Desplazamiento, saturación y condiciones: R006 lleva sus efectos a la vecina; R003 es global y su origen es la última sanción; una sanción de tema de fiesta se desplaza con tirada favorable y no lo hace con la desfavorable; repetir una sanción o una acción en la misma zona rinde menos; la opción que requiere educadores no está disponible sin la acción y sí con ella, y no cuentan los educadores de otra zona; `decidir` lanza si la opción no está disponible; si ninguna opción está disponible, queda la de no intervenir (o la primera); un año con sanciones repetidas sigue en rango.
- `docs/datos/validar.py`: valida los JSON (claves de efecto, deltas −3..3, ids únicos, referencias).
- `scripts/simular.ts`: `npx tsx scripts/simular.ts [semilla] [primera|ultima|mediacion|sancion|azar]` juega una partida de hasta 52 turnos sin interfaz y escribe indicadores, satisfacción por perfil y reglas disparadas.
- `scripts/medir-desplazamientos.ts`: `npx tsx scripts/medir-desplazamientos.ts [semilla]` juega 26 semanas. En cada situación elige la primera opción de tipo `sancion` disponible (si no hay, la primera disponible) y avanza el turno. Imprime los desplazamientos («sem N: A→B (motivo)») o «ninguno».
- `npm run comprobar` = validar + typecheck + tests.

## Pendiente / ideas

Estas ideas estaban en el diseño original y el código aún no las hace.

- **Estructura en más archivos:** `estado.ts`, `turno.ts`, `efectos.ts`, `acciones.ts`, `eventos.ts`, `finales.ts`, `conflictos.ts`. Hoy todo está en `simulacion.ts` y `vecinos.ts`.
- **Validación Zod de los datos** en `datos.ts` (hoy solo hay `validar.py` y los tests).
- **Config y semilla de texto** (`DEMO-1`), modo corta (6 turnos), modo práctica, modo guion (`config.guion`) y calendario con inicio configurable. Hoy la semilla es un número y la partida dura 52 semanas desde enero.
- **Sostén de acciones:** re-aplicar un 25 % de sus efectos cada turno.
- **Retirada en cascada:** si se retira una acción requerida, retirar las dependientes. Hoy no pasa.
- **Saldo negativo:** bloquear acciones y opciones con coste cuando el saldo sea negativo; tope de acumulación. Hoy `decidir` no comprueba saldo.
- **R005:** no tiene efectos y su texto («rinde la mitad») no coincide con el factor `1 / (1 + 0,5·n)`. Decidir si se quita o se le da efecto.
- **Criterio de la vecina destino:** el motor elige la de menor malestar (6.3), y la calle, la de mayor convivencia entre las que tienen red de calles (`vecinaMasTranquila` en `src/lib/peatones.ts`). Pueden no coincidir. Hay que unificarlo.
- **Condiciones:** solo hay tres patrones, y tres textos sin mapear (`sin_mapear` en `condiciones.json`).
- **Modificadores:** `modifica`, `efectos_secundarios` y `nota` son texto informativo; el motor no los lee. Tampoco los modificadores de efecto escritos en `condicion` (p. ej. E021 «a la mitad con A007 y A050»).
- **Opciones desatendidas:** hoy la situación se resuelve siempre eligiendo una opción; no existe «no atender» con `no_intervenir` al 50 %.
- **3 alertas por turno** en 3 zonas, con muestreo softmax y `motivos` explicables; filtro por `franja`; evitar el mismo tema dos veces seguidas; subir peso por eventos afines (`situaciones_relacionadas`) y por perfiles poco atendidos.
- **Duración de eventos** distinta de 1 turno (E020 rumor hasta A050 o 4 turnos) y máximo 1 aleatorio por turno.
- **Resolución de finales** con prioridad (`FIN_FRACTURA`, `FIN_VIGILADA`, `FIN_CONVIVIAL`, `FIN_EQUILIBRIO`) y partida sin final etiquetado.
- **`previsualizar`** (gana/pierde por perfil sin consumir RNG) y **`explicar`** («¿por qué ha pasado esto?»).
- **Retardos huérfanos:** emitir aviso cuando una clave de `retardo` no está en `efectos`.
- **Replays** exportables y test de regresión con snapshot; tests de simulación masiva (1000 partidas) y de propiedades.
- **Regla ESLint** que prohíba `Math.random`/`Date.now` dentro de `src/motor`.

## Impacto medido de las decisiones

`npx tsx scripts/medir-impacto.ts [semilla]` juega 52 semanas con tres estrategias y mide una decisión suelta. Con `AVERSION_PERDIDA` = 2 (antes no existía, equivalía a 1):

| | Antes | Ahora (semillas 2026 / 7) |
|---|---|---|
| Ánimo medio final sin intervenir | 44 | 38 / 32 |
| Ánimo medio final eligiendo la opción con más efecto positivo | 53 | 49 / 43 |
| Vecinos perjudicados por una decisión (primera semana) | −4 a −5 | −8 a −10 |

En casi todas las situaciones la opción de suma más negativa es «No intervenir», así que «peor» y «no intervenir» salen iguales en esa medida.
