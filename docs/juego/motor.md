# Motor determinista

Estado: alineado con el código a 29/11/2026.

El motor decide todos los números. Vive en `src/motor`. Es TypeScript puro: no importa React ni `src/ia`, no hace `fetch`, no usa `Date.now()` ni `Math.random()`. Funciona en Node, en un test o en el navegador. Las funciones reciben un `Estado` y devuelven otro nuevo (copian con `structuredClone`). La única fuente de azar es el RNG que guarda el propio estado.

Lo que el código no hace todavía está en la sección «Pendiente / ideas» al final.

## 1. Archivos y funciones

| Archivo | Qué hay |
| --- | --- |
| `tipos.ts` | Tipos de los datos (`Perfil`, `Zona`, `Situacion`, `Opcion`, `Accion`, `Evento`, `Regla`, `Desplaza`, `PatronCondicion`, `Rasgo`, `Necesidad`, `Vecino`, `Personaje`, `GuionDemo`, `Datos`) y del estado (`Estado`, `VecinoEstado`, `AccionActiva`, `Pendiente`, `EntradaHistorial`, `Desplazamiento`) |
| `datos.ts` | Importa `docs/datos/*.json` y `docs/datos/mapa/vecindad.json` y los exporta como `DATOS`. Exporta también `INDICADORES_ZONA`, `MESES`, `ESCALA_DELTA`. `COSTE_PUNTOS` y `MANTENIMIENTO_PUNTOS` se exportan desde aquí, pero no pasan por `index.ts` |
| `rng.ts` | `siguiente(rng)` (mulberry32; devuelve `[valor, nuevoEstado]`) y `elegirPonderado(pesos, rng)`. No se exportan desde `index.ts` |
| `reglas.ts` | Intérprete de `si_expr`: `analizar` (texto a árbol), `evaluar`, `usaZona`, `separarTurnos`. No usa `eval` |
| `vecinos.ts` | Necesidades, ánimo, memoria, contagio, conflictos. Exporta `necesidadesObjetivo`, `etiquetaAnimo`, `satisfaccionPerfiles`, `conflictos`; `recalcularVecinos`, `animoBase` y `vecinoInicial` solo se usan dentro del motor |
| `simulacion.ts` | Partida: `crearPartida`, `avanzarTurno`, `elegirSituacion`, `decidir`, `activarAccion`, `desactivarAccion`, `puedeActivar`, `saturacion`, `opcionDisponible`, `opcionesDisponibles`, `vecinosDe`, `evaluarReglas`, `aplicarEfectos`, `indicadoresGlobales`, `mantenimientoTotal`, `mes`, `partidaTerminada`, `forzarSituacion`, `forzarDesplazamiento` |
| `habitantes.ts` | Residentes: `generarHabitante` y `estadoHabitante` (sección 18) |
| `poblacion.ts` | Los 1.200 residentes: `poblacion`, `RESIDENTES`, `MEZCLA_RESIDENTES` (sección 18) |
| `index.ts` | API pública. Reexporta lo anterior, salvo lo indicado arriba |
| `motor.test.ts`, `habitantes.test.ts` | Tests Vitest (sección 19) |

Reglas de arquitectura:

- `src/motor` no importa `src/ia`, `src/estado` ni React. La interfaz y la IA importan del motor, nunca al revés.
- Los datos se leen directamente de `docs/datos/*.json`. No hay copia ni paso de build.
- La IA recibe un resumen del estado (`src/ia/contexto.ts`) y nunca escribe en él. Ver [ia.md](ia.md).
- El estado es serializable a JSON.

## 2. Datos de entrada (`DATOS`)

`DATOS` junta estos archivos. Los números son los de `validar.py` al 29/11/2026.

| Campo de `DATOS` | Archivo | Cantidad |
| --- | --- | --- |
| `perfiles` | `perfiles.json` | 17 (P1 a P17) |
| `indicadores` | `indicadores.json` | 11 entradas: 9 de zona (sección 3), más `satisfaccion` y `coste`, que se calculan aparte |
| `zonas` | `zonas.json` | 15 consells (Z01 a Z15) |
| `situaciones` | `situaciones.json` | 104 (S01 a S300, adultas) |
| `situacionesInfantiles` | `situaciones-infantiles.json` | 24 (modo infantil) |
| `personajes` | `situaciones-infantiles.json` | 6 |
| `acciones` | `acciones.json` | 60 (políticas) |
| `eventos` | `eventos.json` | 35 |
| `reglas` | `reglas.json` | 40 |
| `rasgos` | `rasgos.json` | 8 |
| `necesidades` | `necesidades.json` | 6 |
| `vecinos` | `vecinos.json` | 40 protagonistas |
| `vecindad` | `mapa/vecindad.json` | Consells vecinos de cada zona |
| `condiciones` | `condiciones.json` | 3 patrones |
| `demo` | `demo.json` | Guion de la visita guiada |

El archivo `perfiles.json` cita como fuente `analisis/06-mecanicas-demo.md`. Esa carpeta no está en el repositorio. Lo mismo pasa con `indicadores.json` y `situaciones*.json`.

## 3. Constantes

Todas las constantes del motor. Si una es «no exportada», solo la usa el archivo donde está.

| Constante | Valor | Archivo | Qué hace |
| --- | --- | --- | --- |
| `INDICADORES_ZONA` | `convivencia`, `seguridad_dia`, `seguridad_noche`, `inclusion`, `actividad`, `ruido`, `limpieza`, `uso_espacio`, `confianza` (9) | `datos.ts` | Indicadores que viven en cada zona, 0 a 100 |
| `ESCALA_DELTA` | 5 | `datos.ts` | 1 punto de delta = 5 puntos de indicador o de memoria |
| `MESES` | enero a diciembre | `datos.ts` | Nombres de mes para el calendario |
| `COSTE_PUNTOS` | cero 0, bajo 1, medio 2, medio-alto 3, alto 4, ahorro −1 | `datos.ts` | Coste en presupuesto |
| `MANTENIMIENTO_PUNTOS` | cero 0, bajo 1, medio 2, alto 3 | `datos.ts` | Coste semanal de una política activa |
| `PRESUPUESTO_INICIAL` | 20 | `simulacion.ts` | Presupuesto al empezar |
| `PRESUPUESTO_POR_TURNO` | 2 | `simulacion.ts` | Ingreso semanal, menos el mantenimiento |
| `TURNOS_POR_PARTIDA` | 52 | `simulacion.ts` | Semanas por partida |
| `FACTOR_CIUDAD` | 0,4 | `simulacion.ts` | Parte de un efecto de indicador sin zona que llega a cada consell |
| `MEMORIA_MAX` | 40 | `simulacion.ts` | Tope de la memoria de un vecino, en valor absoluto |
| `AVERSION_PERDIDA` | 2 | `simulacion.ts` | Multiplicador de los efectos negativos sobre perfiles (Tversky y Kahneman, 1992, estimaron unos 2,25) |
| `RETENCION_MEMORIA` | 0,8 | `vecinos.ts` | Parte de la memoria que queda cada semana |
| `SENSIBILIDAD_RASGO` | 0,01 | `vecinos.ts` (no exportada) | Cuánto cambia el efecto de un rasgo por cada punto por encima o debajo de 50 (paciencia, confianza institucional; también la tensión y la apertura) |
| `ENFRIAMIENTO_REGLA` | 4 | `simulacion.ts` (no exportada) | Semanas hasta que una regla puede volver a disparar en la misma zona |
| `ENFRIAMIENTO_SITUACION` | 10 | `simulacion.ts` (no exportada) | Semanas hasta que una situación puede volver a salir |
| `VENTANA_SATURACION` | 6 | `simulacion.ts` (no exportada) | Semanas que cuenta la saturación, incluida la actual |
| `PESO_SATURACION` | 0,5 | `simulacion.ts` (no exportada) | Factor `1 / (1 + 0,5 · n)` |
| `PROB_DESPLAZAMIENTO_SANCION` | 0,5 | `simulacion.ts` (no exportada) | Probabilidad de que una sanción de ruido u ocio desplace parte de su efecto |
| `TEMA_DESPLAZA` | `botellon\|ruido\|ocio\|fiesta\|grafiti\|patinet` | `simulacion.ts` (no exportada) | Temas que pueden desplazarse (texto sin tildes) |
| `MAX_DESPLAZAMIENTOS` | 20 | `simulacion.ts` (no exportada) | Desplazamientos guardados en `Estado.desplazamientos` |
| `EFECTOS_DESPLAZAMIENTO_FORZADO` | `ruido` +1, `convivencia` −1 | `simulacion.ts` (no exportada) | Efectos por defecto de `forzarDesplazamiento` (visita guiada) |
| `INERCIA` | 0,08 | `simulacion.ts` (no exportada) | Parte de la distancia al equilibrio que se recupera cada semana |
| Equilibrio de la inercia | 55 (40 en `ruido`) | `simulacion.ts`, dentro de `avanzarTurno` | Valor al que vuelven los indicadores sin intervención |
| Valores iniciales de zona | 55 ± 10 (40 ± 10 en `ruido`) | `simulacion.ts`, dentro de `crearPartida` | Calculados con el RNG de la semilla. Ficticios |
| Calentamiento | 8 pasadas de `recalcularVecinos` | `simulacion.ts`, dentro de `crearPartida` | Asienta necesidades y ánimo antes de la primera semana |
| Semilla por defecto | 2026 | `simulacion.ts`, `crearPartida` | Partida de demo |
| Modo por defecto | `adulto` | `simulacion.ts`, `crearPartida` | |
| Acciones bloqueadas al inicio | A028, A044, A048, A049 (si existen) | `simulacion.ts`, dentro de `crearPartida` | Se desbloquean con reglas |
| `MODULADORES` | 5 valores (sección 5.1 de [vecinos.md](vecinos.md)) | `vecinos.ts` (no exportada) | Efecto de cada rasgo sobre una necesidad |
| `ESTADOS_ANIMO` | 20, 40, 60, 80, 101 | `vecinos.ts` | Umbrales de las etiquetas de ánimo |
| `RESIDENTES` | 1.200 | `poblacion.ts` | Número de residentes generados |
| `SEMILLA` (residentes) | 2026 | `poblacion.ts` (no exportada) | Semilla fija de la población |
| `MEZCLA_RESIDENTES` | 15 perfiles con peso (sección 18.1) | `poblacion.ts` | Mezcla de perfiles de los residentes |
| `TROZO` | 150 | `src/estado/poblacion.ts` | Residentes que se calculan por trozo (fuera del motor) |

Tabla de costes: el coste de una opción se paga una vez. El mantenimiento se paga cada semana (paso 6 del turno).

Otras cifras en el código: `ENFRIAMIENTO_REGLA` se aplica por regla y zona. Las tablas de edades, actividades y pesos de nombres están en `habitantes.ts` y `docs/datos/nombres.json` (sección 18.1).

## 4. Estado (`Estado`)

| Campo | Contenido |
| --- | --- |
| `modo` | `adulto` o `infantil` |
| `turno`, `semilla`, `rng` | Semana actual (desde 0), semilla y estado del RNG |
| `zonas` | `Record<zona, Record<indicador, 0..100>>` con los 9 indicadores de zona |
| `vecinos` | Por protagonista: `necesidades`, `animo`, `memoria` (un número), `ultimoCambio` |
| `activas` | `{ id, zona?, desde, hasta? }`. `hasta` es el turno en que expira (excluido) |
| `bloqueadas`, `desbloqueadas` | Ids de acciones |
| `eventosActivos` | Eventos lanzados en este turno. Se vacía cada semana |
| `pendientes` | Efectos retardados: `{ turno, zona?, clave, delta, origen }` |
| `historial` | `{ turno, clase: situacion / accion / evento / regla, id, opcion?, tipo?, zona? }` |
| `contadores` | Semanas seguidas que cumple una regla con `turnos >= N`. Clave `regla\|zona` (o `regla\|ciudad`) |
| `enfriamiento` | `regla\|zona` → turno desde el que puede volver a disparar |
| `reglasUnaVez`, `finales` | Reglas `una_vez` ya disparadas y `FIN_*` desbloqueados |
| `presupuesto` | Puntos. Puede quedar negativo (sección 7) |
| `situacion` | `{ id, zona }` de la situación abierta, o `undefined` |
| `usadas` | Situación → último turno en que salió |
| `encadenadas` | Situaciones apuntadas por decisiones previas |
| `registro` | Mensajes del último turno. La interfaz los muestra como avisos y la IA los lee |
| `desplazamientos` | `{ turno, desde, a, motivo }`, los últimos 20 (sección 12) |

## 5. Creación de la partida (`crearPartida`)

1. Valores iniciales de cada zona: 55 ± 10 (40 ± 10 en `ruido`), con el RNG.
2. `vecinoInicial` para cada protagonista: copia sus `necesidades` y su `animo`, con memoria 0.
3. Bloquea A028, A044, A048 y A049 (si existen en los datos).
4. Calentamiento: 8 pasadas de `recalcularVecinos`. Al final, `ultimoCambio` se pone a 0.

`crearPartida` no abre ninguna situación. La interfaz llama a `elegirSituacion` justo después (`inicial()` en `src/estado/partida.ts`), así que la semana 1 ya tiene una situación abierta.

## 6. Orden del turno (`avanzarTurno`)

`avanzarTurno` suma 1 al turno, vacía `registro` y ejecuta estos pasos en orden:

| # | Paso | Detalle |
| --- | --- | --- |
| 1 | Pendientes y caducidad | Se aplican los `pendientes` con `turno <= turno actual`. Las acciones con `hasta <= turno` salen de `activas` con un mensaje «Termina: …». Sus efectos no se revierten |
| 2 | Inercia | Cada indicador de cada zona se mueve `(equilibrio − valor) × 0,08`. Equilibrio 55, o 40 en `ruido` |
| 3 | Eventos | `lanzarEventos` (sección 13). Vacía antes `eventosActivos` |
| 4 | Reglas | `evaluarReglas` (sección 14), en el orden del JSON |
| 5 | Vecinos | `recalcularVecinos` (ver [vecinos.md](vecinos.md)) |
| 6 | Presupuesto | `presupuesto += 2 − mantenimientoTotal(estado)` |
| 7 | Nueva situación | `elegirSituacion` (sección 15). Puede no abrir ninguna |

Las decisiones no esperan al paso de semana: sus efectos se aplican en cuanto el jugador elige (`decidir`). Las políticas se activan y se retiran en cualquier momento (`activarAccion`, `desactivarAccion`), también con una situación abierta.

## 7. Decisiones (`decidir`)

`decidir(estado, datos, opcionId)`:

1. Lanza si no hay situación abierta, si la opción no existe o si `opcionDisponible` dice que no (sección 11).
2. Calcula el factor de saturación de su `tipo` en la zona de la situación (`saturacion`, sección 10). Se calcula antes de anotar esta decisión.
3. Escala los efectos por ese factor.
4. Reparte la sanción si corresponde (sección 12.1). Lo que se queda en la zona se programa con `programarEfectos`.
5. Resta `COSTE_PUNTOS[coste]` del presupuesto. Antes, `opcionDisponible` comprueba el saldo: sin dinero para el coste, la opción no está disponible (motivo «No hay presupuesto suficiente»). La opción «no intervenir» es gratuita. El saldo solo puede quedar en negativo por el mantenimiento (paso 6 del turno), y entonces `avanzarTurno` pone al frente del registro `AVISO_SALDO_NEGATIVO`. No se retira nada.
6. Anota la decisión en `historial` (clase `situacion`, con `tipo`), añade las `encadena` de la situación a `encadenadas` y escribe el mensaje en `registro`.
7. Si hubo desplazamiento, programa lo que se va en la zona vecina y lo anota en `desplazamientos`.
8. Cierra la situación (`situacion = undefined`).

Las opciones sin `tipo` (42 en total) no se saturan: `saturacion` devuelve 1.

## 8. Efectos (`aplicarEfectos`)

Una clave de `efectos` es un indicador (uno de los 9) o un perfil (`/^P\d+$/`). Las claves que no son ninguna de las dos se ignoran sin aviso.

Para cada clave: `puntos = delta × ESCALA_DELTA × factor`.

- **Indicador.** Con zona, se suma a esa zona. Sin zona, se suma a todas multiplicado por `FACTOR_CIUDAD` (0,4). Siempre se recorta a 0..100.
- **Perfil.** Se suma a la **memoria** de cada protagonista de ese perfil:
  - `cerca` es verdadero si no hay zona, si el vecino vive en ella o si su rutina pasa por ella.
  - `efecto = puntos × (cerca ? 1 : lejos) × (puntos < 0 ? AVERSION_PERDIDA : 1) × rasgo`.
  - `rasgo` es `factorMemoriaNegativa` (paciencia) si el efecto es negativo, o `factorMemoriaPositiva` (confianza institucional) si es positivo. Cada uno vale 1 + (50 − rasgo) × 0,01: paciencia 0 da ×1,5 y 100 da ×0,5 (ver [vecinos.md](vecinos.md), 5.3).
  - `lejos` vale 0,5 por defecto. Las reglas zonales lo ponen a 0, así que solo llegan a los vecinos de la zona.
  - La memoria se recorta a ±`MEMORIA_MAX`.

La **aversión a la pérdida** significa que un efecto negativo sobre un perfil pesa el doble que uno positivo del mismo tamaño.

### 8.1 Retardos (`programarEfectos`)

Las claves de `efectos` que tienen `retardo[clave] > 0` se guardan en `pendientes` para `turno + retardo`. El resto se aplica al momento. Un `retardo` con una clave que no está en `efectos` se ignora sin aviso.

Los pendientes ya guardados no se cancelan al retirar la política que los creó.

### 8.2 Retirar una política (`desactivarAccion`)

Retirar aplica otra vez los `efectos` de la acción con factor −0,5, en su zona, y los aplica todos al momento (también los que tenían retardo). No aplica la saturación ni cancela los pendientes. Si otra medida activa la requiere (`requiere` en `acciones.json`), se retira también, en cascada, y el registro dice «Desactivada en cascada: [medida] (requería [causa])». La cascada es recursiva. Lo mismo pasa cuando una medida caduca (sección 9). Por la fórmula de arriba, el resultado es este (medido con `activarAccion` y `desactivarAccion` sobre una partida con semilla 1):

| Acción | Efecto sobre un perfil | Memoria tras activar | Memoria tras retirar |
| --- | --- | --- | --- |
| A030 (P4 +2) | positivo | 0 → +10 | vuelve a 0: se anula del todo |
| A026 (P2 −2) | negativo | 0 → −20 | queda en −15: se recupera solo una parte |

En indicadores la retirada devuelve la mitad del efecto de la activación (A030, `confianza`: +5 y luego −2,5).

## 9. Políticas (acciones)

| Función | Comportamiento |
| --- | --- |
| `puedeActivar` | Falla, en este orden, si: no existe; está en `bloqueadas` y no en `desbloqueadas`; ya está activa (por id, en cualquier zona); falta algún `requiere`; hay algún `incompatible` activo; `presupuesto < COSTE_PUNTOS[coste]` |
| `activarAccion` | Si `alcance === "zona"`, usa la zona pasada o la más tensa (`zonaMasTensa`: la de menor convivencia). Si `alcance === "ciudad"`, no tiene zona. La duración sale de `duracion`: «permanente» no caduca; «N turnos» pone `hasta = turno + N`. Resta el coste y aplica los efectos (con retardos y con la saturación de su id en esa zona) |
| Mantenimiento | `mantenimientoTotal` suma `MANTENIMIENTO_PUNTOS[coste_mantenimiento]` de las activas. Se paga en el paso 6 de cada turno |
| Sin sostén | Las políticas no vuelven a aplicar efectos cada semana |
| Cascada | Al retirar o al caducar una medida, se retiran también las activas que la requieren (`retirarDependientes`) |

`zonaMasTensa` devuelve la zona con menor `convivencia`. La interfaz la usa cuando el jugador no ha elegido consell.

## 10. Saturación (`saturacion`)

Repetir una medida en la misma zona rinde menos. `saturacion(estado, { tipo?, accionId?, zona? })` cuenta los usos previos en las últimas 6 semanas (la actual incluida) y en esa zona:

`factor = 1 / (1 + 0,5 · n)`, con `n` = usos previos.

| n | Factor |
| --- | --- |
| 0 | 100 % |
| 1 | 67 % |
| 2 | 50 % |
| 3 | 40 % |
| 4 | 33 % |

- Para una **opción** (`tipo`), cuenta las entradas de `historial` de clase `situacion` con el mismo `tipo`. Para una **acción** (`accionId`), cuenta las de clase `accion` con el mismo id.
- Una medida del mismo tipo en otra zona no cuenta. Pasadas 6 semanas, vuelve al 100 %.
- La saturación se aplica a todos los efectos de la opción o de la acción, también a los retardados. La retirada no se satura.
- La interfaz avisa cuando el factor baja de 99 % («Ya lo has hecho aquí: rinde un X %»).

La regla R005 («Saturación de una medida») dispara cuando la misma medida sale 3 veces. No tiene efectos: es solo explicativa. Su texto describe el factor de arriba (1 / (1 + 0,5 · n)), que es el que sí actúa.

## 11. Condiciones de las opciones

Una opción puede llevar un texto `condicion` en `situaciones*.json`. `docs/datos/condiciones.json` tiene los patrones:

- Un patrón casa si su `contiene` aparece en el texto de la condición (en minúsculas y sin tildes).
- Si casa, la opción solo está disponible si **alguna** acción de `requiere_accion_alguna` está activa. Una acción cuenta si está en la zona de la situación o si es de toda la ciudad. La zona es la de la situación abierta.
- Si ningún patrón casa, la condición no restringe nada.

| `contiene` | Acción que hace falta | Descripción en la interfaz |
| --- | --- | --- |
| `requiere educador` | A021 | Educadores de calle activos |
| `requiere control tecnico` | A012 | Unidad de inspección y civismo activa (control técnico) |
| `catalogo del pacte` | A005 | Catálogo educativo de convivencia activo |

`opcionDisponible(estado, situacion, opcion)` devuelve `{ ok, motivo? }`. El motivo es, por ejemplo, «No disponible: hace falta educadores de calle activos».

**Respaldo:** si ninguna opción de la situación está disponible, sigue disponible la de tipo `no_intervenir` (o la primera, si no la hay). Una situación nunca se queda sin opción.

Tres textos de `condicion` no tienen acción equivalente y quedan siempre disponibles: S03-C, S14-B y S09-B (`sin_mapear` en `condiciones.json`).

Los modificadores que aparecen en la condición («P5 +1 solo si…») no son requisitos. El motor no los lee.

## 12. Desplazamiento de problemas

Un problema puede irse de una zona a su vecina. El motor lo hace de dos formas: por sanciones (sección 12.1) y por reglas con `desplaza` (sección 12.2).

**Malestar** de una zona (0 a 100, mayor es peor): `(100 − convivencia + ruido + (100 − limpieza) + (100 − seguridad_noche)) / 4`.

**Vecina más tranquila** (`vecina_mas_tranquila`): de las zonas de `vecinosDe(zona)` que tienen datos, la de menor malestar. En empate, gana el id más pequeño en orden alfabético. `vecinosDe` lee `docs/datos/mapa/vecindad.json` (ver [../datos/mapa/README.md](../datos/mapa/README.md)) y devuelve una copia.

La gente de la calle no calcula su propio destino: lee el que el motor registró para esa sanción en `Estado.desplazamientos`, con `destinoSancion` (`src/lib/consells.ts`). Así la flecha del mapa y las personas que se van apuntan al mismo consell.

### 12.1 Sanciones (`partirSancion`)

Una sanción sobre un tema de ruido u ocio puede llevar parte de su efecto negativo a otra zona:

- **Cuándo.** La opción es de tipo `sancion` y el `tema` o el `titulo` de la situación (sin tildes) casa con `TEMA_DESPLAZA`. Hay 19 situaciones así (S100, S101, S102, S106, S107, S109, S113, S114, S116, S117, S120, S122, S124, S127, S128, S200, S212, S215 y S220).
- **Qué se reparte.** Solo `ruido` (la parte positiva, más ruido) y `convivencia` (la parte negativa, menos convivencia). De esa parte, la mitad se queda en la zona y la otra mitad se va.
- **Tirada.** Solo si hay algo que irse se tira el RNG. Con probabilidad 0,5 se desplaza. Si no, todo se queda.
- **Destino.** La vecina más tranquila (malestar, arriba).
- **Efecto.** Lo que se va se programa en la vecina, con los retardos de la opción.
- **Registro.** `registrarDesplazamiento` añade la entrada a `Estado.desplazamientos` y escribe en `registro` «El problema se desplaza de A a B».

### 12.2 Reglas con `desplaza` (R003 y R006)

Una regla puede tener `desplaza: { efectos, a }`. Sus `efectos` (si los tiene) se aplican en la zona de la regla, o en toda la ciudad. Los de `desplaza` se aplican **a la vecina**, no al origen:

- **Origen.** La zona de la regla. Si la regla es global (R003), el origen es la zona de la última decisión de tipo `sancion` del historial. Si no hay ninguna, no pasa nada.
- **Destino.** `a: "vecina_mas_tranquila"` (malestar, arriba). `todas_vecinas` aplica los efectos a cada consell vecino con datos. El código lo soporta, pero ningún dato lo usa.
- **Efecto.** `aplicarEfectos` en el destino, con factor 1.

| Regla | Condición | Efectos en el origen | `desplaza` (vecina) |
| --- | --- | --- | --- |
| R003 «Sanciones seguidas a la juventud» | `historial.tipo(sancion, ultimos=3) >= 3` (global) | P2 −1 y confianza −1 (en toda la ciudad) | ruido +1 |
| R006 «Desplazamiento del botellón» | `accion.activa(A026) && zona.seguridad_noche > 70` | ninguno | ruido +1 y seguridad_noche −1 |

## 13. Eventos (`lanzarEventos`)

Hay 35 eventos en `eventos.json`. Tipos: 12 de calendario, 7 de clima, 10 sociales y 6 aleatorios. `eventosActivos` solo tiene los de esta semana, así que `evento.activo(E)` dura **un turno**.

| Caso | Cuándo ocurre |
| --- | --- |
| `cuando` sin mes ni estación y distinto de `aleatorio` (E004, «fecha sin verificar») | Nunca. No se lanza solo |
| Calendario con mes (p. ej. «mayo», «finales de mayo») | La primera semana de ese mes |
| Calendario con estación (p. ej. «otoño») | La primera semana de marzo, junio, septiembre o diciembre, si ese mes cae en la estación |
| Probabilístico (`aleatorio` o con `probabilidad`) | Cada semana de su mes o estación, con una tirada del RNG contra `probabilidad` (0,05 si no la tiene) |

Al ocurrir: `aplicarEfectos` con la zona del evento (`ciudad` = sin zona), entrada en `historial` y mensaje «Evento: …» en `registro`. Un evento de zona (E004, E006, E007, E008, E014, E029, E032 y E033) llega a los vecinos lejanos con ×0,5, no con ×0.

Las estaciones se calculan con el mes: invierno dic-feb, primavera mar-may, verano jun-ago, otoño sep-nov.

`fecha_verificada` y `modifica` son texto informativo para el equipo. El motor no los lee.

## 14. Reglas (`evaluarReglas`)

### 14.1 Gramática del intérprete

```
expr    := or
or      := and ("||" and)*
and     := unario ("&&" unario)*
unario  := "!" unario | comp
comp    := valor (("<"|"<="|">"|">="|"=="|"!=") valor)?
valor   := numero | ident ("." ident)* ("(" args ")")? | "(" expr ")"
args    := arg ("," arg)*     arg := ident "=" valor | valor
```

- Variables: `zona.<indicador>`, `zona.id`, `global.<indicador>`, `global.mantenimiento_total`, `global.satisfaccion_media`, `global.satisfaccion_min` (media y mínimo de `satisfaccionPerfiles`), `turnos`.
- Funciones: `accion.activa(Axxx)`, `evento.activo(Exxx)`, `historial.tipo(t, ultimos=N)`, `historial.accion_repetida(ultimos=N)`, `historial.zonas(Axxx)`. Una función desconocida devuelve `false`.
- Un identificador suelto (`Z13`, `sancion`) vale como texto. `==` y `!=` comparan como texto; el resto, como número.

### 14.2 Semántica

- **Zonal.** Si la expresión usa `zona.*` (`usaZona`), se evalúa una vez por zona. Si no, una vez para la ciudad. `zona.X` sin zona vale la media global.
- **`turnos >= N`.** `separarTurnos` lo saca de la expresión. Significa que el resto se cumple N semanas seguidas. El contador está en `contadores[regla|zona]` y vuelve a 0 al fallar. Sin esa condición, el mínimo es 1.
- **`accion.activa(A)`.** Cierto si A está activa y, al evaluar una zona, es de esa zona o de toda la ciudad.
- **`historial.tipo` y `accion_repetida`.** Miran las últimas N entradas del historial de clase `situacion` o `accion` (N por defecto: 3).
- **`historial.zonas(A)`.** Zonas distintas con entrada de id A en todo el historial.
- **Enfriamiento.** Tras disparar, la regla no vuelve a disparar en esa zona hasta 4 semanas después (`ENFRIAMIENTO_REGLA`).
- **`una_vez`.** Solo dispara una vez en la partida. Si es zonal, se corta en la primera zona que cumple.
- **Bloqueos de reglas repetibles.** Si una regla repetible con `bloquea` deja de cumplirse, sus bloqueos se quitan. R038 lo usa.
- **Efectos al disparar.** `efectos` (sección 8), `desplaza` (sección 12.2), `desbloquea` (`A…` a `desbloqueadas`; `FIN_*` a `finales`), `bloquea` (a `bloqueadas`), entrada en `historial` y mensaje en `registro`.
- **Orden.** Las reglas se evalúan en el orden del JSON. Cada una ve los efectos de las anteriores (no hay copia previa).

### 14.3 Las 40 reglas

Los efectos son deltas; «ciudad» significa sin zona. Las que tienen «una vez» solo disparan una vez por partida.

| ID | Nombre | Condición (`si_expr`) | Efecto principal | Notas |
| --- | --- | --- | --- | --- |
| R001 | Protesta vecinal por ruido sostenido | `zona.ruido > 70 && turnos >= 3` | P1 −2, confianza −1 | |
| R002 | Confianza baja alarga las mediaciones | `global.confianza < 30` | convivencia −1 | |
| R003 | Sanciones seguidas a la juventud | `historial.tipo(sancion, ultimos=3) >= 3` | P2 −1, confianza −1 | `desplaza` ruido +1 |
| R004 | La inclusión desbloquea la participación | `global.inclusion > 70` | P15 +1 | una vez; desbloquea A044, A048 |
| R005 | Saturación de una medida | `historial.accion_repetida(ultimos=3) >= 3` | ninguno | sin efecto (ver sección 10) |
| R006 | Desplazamiento del botellón | `accion.activa(A026) && zona.seguridad_noche > 70` | ninguno | `desplaza` ruido +1, seguridad_noche −1 |
| R007 | Mediación con confianza alta | `global.confianza > 70 && accion.activa(A020)` | convivencia +1, ruido −1 | |
| R008 | Final: ciudad convivial | `global.convivencia > 80 && turnos >= 4` | ninguno | una vez; `FIN_CONVIVIAL` |
| R009 | Final: ciudad fracturada | `global.convivencia < 25 && turnos >= 3` | ninguno | una vez; `FIN_FRACTURA` |
| R010 | Final: equilibrio difícil | `global.inclusion >= 60 && global.ruido <= 50 && global.confianza >= 60` | ninguno | una vez; `FIN_EQUILIBRIO` |
| R011 | Final: ciudad vigilada | `historial.tipo(vigilancia, ultimos=6) >= 5 && global.confianza < 40` | ninguno | una vez; `FIN_VIGILADA` |
| R012 | Suciedad que espanta a la visita | `zona.limpieza < 30 && turnos >= 2` | actividad −1, P14 −1, P6 −1 | |
| R013 | Noche insegura que apaga la vida | `zona.seguridad_noche < 30 && turnos >= 2` | P4 −2, actividad −1, inclusion −1 | |
| R014 | Luz y comercios abiertos | `accion.activa(A027) && accion.activa(A030)` | seguridad_noche +1, P4 +1 | |
| R015 | Educadores y mediación en equipo | `accion.activa(A020) && accion.activa(A021)` | convivencia +1, P2 +1 | |
| R016 | EstimaLleida y formación | `accion.activa(A050) && accion.activa(A016)` | P9 +1, confianza +1 | |
| R017 | Rumor sin respuesta | `evento.activo(E020) && !accion.activa(A050)` | confianza −1, P9 −1 | |
| R018 | Rumor frenado | `evento.activo(E020) && accion.activa(A050)` | confianza +1 | |
| R019 | Presión por un vídeo viral | `evento.activo(E021) && global.confianza < 50` | confianza −1 | una vez; desbloquea A028 |
| R020 | Obras en cadena | `accion.activa(A055) && accion.activa(A033)` | P3 −1, actividad −1 | |
| R021 | Obras avisadas | `accion.activa(A055) && accion.activa(A053)` | P3 +1 | |
| R022 | Terrazas en calzada sin paso | `accion.activa(A060) && zona.inclusion < 40` | P5 −1, inclusion −1 | |
| R023 | Terrazas en calzada y ruido | `accion.activa(A060) && zona.ruido > 55` | P1 −1, ruido +1 | |
| R024 | Sanciones sin alternativa | `historial.tipo(sancion, ultimos=2) >= 2 && !accion.activa(A057)` | P2 −1, confianza −1 | |
| R025 | Educadores y espacio de encuentro | `accion.activa(A021) && accion.activa(A057)` | P2 +1, ruido −1 | |
| R026 | Fiestas con ruido ya alto | `evento.activo(E001) && zona.ruido > 70` | P1 −1, confianza −1 | |
| R027 | Calor con sombra | `evento.activo(E013) && accion.activa(A014)` | P5 +1, P8 +1, inclusion +1 | |
| R028 | Calor sin sombra | `evento.activo(E013) && !accion.activa(A014)` | P5 −1, P8 −1 | |
| R029 | Multas sin sitio donde aparcar | `accion.activa(A010) && !accion.activa(A032)` | P7 −1, P2 −1, confianza −1 | |
| R030 | Normas y zonas de patinete | `accion.activa(A010) && accion.activa(A032)` | P5 +1, inclusion +1 | |
| R031 | Descuido de l'Horta | `zona.id == Z13 && zona.limpieza < 40` | P16 −2, seguridad_noche −1 | |
| R032 | Vertidos desplazados | `accion.activa(A043) && zona.limpieza > 70` | limpieza −1 | |
| R033 | Promesas sin respuesta | `accion.activa(A044) && global.confianza < 40` | confianza −1, P15 −1 | |
| R034 | Confianza que autorregula | `global.confianza > 70` | limpieza +1, ruido −1 | |
| R035 | Inclusión que sostiene la convivencia | `zona.inclusion > 70 && zona.convivencia > 60` | convivencia +1 | |
| R036 | Educadores desbordados | `accion.activa(A021) && historial.zonas(A021) > 2` | P2 −1, convivencia −1 | |
| R037 | Fatiga de campañas | `historial.tipo(comunicacion, ultimos=3) >= 3 && global.convivencia < 40` | confianza −2 | |
| R038 | Sin margen de mantenimiento | `global.mantenimiento_total >= 12` | ninguno | bloquea A026, A033, A034, A037, A057, A059 |
| R039 | Jornada de evaluación con confianza | `evento.activo(E009) && global.confianza > 60` | P15 +1 | una vez; desbloquea A049 |
| R040 | Vigilancia que espanta la actividad | `historial.tipo(vigilancia, ultimos=3) >= 3` | actividad −1, P2 −1 | |

## 15. Selección de situación (`elegirSituacion`)

Una sola situación por semana. Candidatas: las que no han salido en los últimos 10 turnos (`ENFRIAMIENTO_SITUACION`) y que son del modo actual. `puntuarSituacion` calcula el peso y `elegirPonderado` elige con el RNG, en proporción al peso.

| Paso | Efecto en el peso |
| --- | --- |
| Base | 1 |
| Está en `encadenadas` | +4 |
| La temporada contiene el mes actual | +3 |
| Temporada indicada, sin «todo», y sin el mes ni la estación | × 0,4 |
| Malestar de la zona (sección 12), dividido por 25 | + 0 a 4 |
| Hay un conflicto en esa zona y el tema o el título casan con `ruido\|botell\|ocio\|noche\|fiesta\|terraza` | +2 |
| Situación genérica (sin `zona`) | × 0,5 |

La zona de una genérica es la más tensa (`zonaMasTensa`). Si ningún peso es positivo, no se abre situación.

El campo `franja` de las situaciones no entra en la selección. Hay valores que el motor no conoce: «dia» (37 situaciones) y «todo el dia» (1), además de los cuatro de `Franja`.

Los conflictos se explican en [vecinos.md](vecinos.md), sección 6.

## 16. Fin de partida

`partidaTerminada(estado)` es verdadero si `turno >= 52` o si hay algún `FIN_*` en `finales`. No hay prioridad entre finales: el primero que se desbloquea termina la partida. Si no se desbloquea ninguno, la partida llega a la semana 52.

Lo que hace la interfaz al terminar (`src/estado/partida.ts`):

- `avanzar()` pide el informe (`pedirInforme`) cuando `partidaTerminada` es verdadero, tras la crónica.
- El informe (`Informe` en `src/ia/esquemas.ts`) tiene `ganadores`, `perdedores`, `desplazados` y una `pregunta_final`. No tiene puntuación ni etiqueta de final.

Al llegar al turno 52, `avanzarTurno` ya no abre otra situación (`partidaTerminada(s) ? s : elegirSituacion(s, datos)`), así que no queda nada que decidir; la cabecera se queda en «Semana 52 de 52» (`src/componentes/Cabecera.tsx`). Lo comprueba el test «fin de partida» de `src/motor/habitantes.test.ts`.

## 17. Impacto medido de las decisiones

`npx tsx scripts/medir-impacto.ts [semilla]` juega 52 semanas con tres estrategias: «peor» (la opción de suma de efectos más negativa), «nada» (`no_intervenir` o, si no hay, la opción de suma central) y «mejor» (la de suma más alta). Después mide una decisión suelta. La suma cuenta `ruido` al revés.

Salida real del 29/11/2026, con el código actual (`AVERSION_PERDIDA` = 2):

| Estrategia | Ánimo medio final, semilla 2026 | Protagonistas por debajo de 35, semilla 2026 | Ánimo medio final, semilla 7 | Protagonistas por debajo de 35, semilla 7 |
| --- | --- | --- | --- | --- |
| «peor» | 38 | 15 | 33 | 23 |
| «nada» | 38 | 15 | 32 | 21 |
| «mejor» | 49 | 3 | 43 | 5 |

Una decisión suelta, misma semana:

- Semilla 2026: «No intervenir» en Z08 (P5 −2, P13 −1, P17 +1). Indicadores de la zona: 52,1 → 53,4. Ánimo de los protagonistas de P5 (los que viven o pasan por la zona): entre −8 y −10. Ánimo medio de la ciudad: 55,1 → 54,4.
- Semilla 7: «No intervenir» en Z10 (P4 −2, seguridad_noche −2, P11 −1). Indicadores de la zona: 59,0 → 55,8. Ánimo de los protagonistas de P4: entre −28 y −37. Ánimo medio de la ciudad: 56,2 → 47,0.

Lectura: una sola decisión baja el ánimo de los protagonistas perjudicados entre 8 y 37 puntos, mientras la media de la ciudad baja entre 0,7 y 9,2. Las cifras de la medición de antes de `AVERSION_PERDIDA` ya no se pueden repetir con este código, así que no se incluyen.

Otra medida puntual, en este equipo: `npx tsx scripts/medir-habitantes.ts` tardó unos 13 ms en generar 1.200 residentes y unos 17 ms en calcular sus estadísticas.

## 18. Población de residentes

Además de los 40 protagonistas, la partida tiene 1.200 residentes con ficha propia. Son la gente que vive en Lleida en esta partida: los mismos siempre, porque la semilla es fija.

### 18.1 Cómo se generan (`poblacion.ts` y `habitantes.ts`)

`poblacion(datos)` genera la lista una vez por `Datos` (se cachea con un `WeakMap`). Para cada residente `R0001` a `R1200`:

1. **Consell de casa.** Se sortea con los pesos de `docs/datos/mapa/poblacion.json`, que son metros de calle de vivienda en OpenStreetMap. No es un padrón: no hay cifras públicas por consell. Z13 (l'Horta) no tiene calles en los datos y no recibe residentes.
2. **Perfil.** Se sortea con `MEZCLA_RESIDENTES`. Son pesos relativos (suman 102, se normalizan). Es una estimación de diseño. No incluye visitantes (P14) ni gente de l'Horta (P16), que no viven aquí.

   | Perfil | Peso | Perfil | Peso |
   | --- | --- | --- | --- |
   | P1 | 30 | P11 | 6 |
   | P5 | 15 | P3 | 4 |
   | P6 | 13 | P9 | 3 |
   | P10 | 9 | P4 | 2 |
   | P2 | 8 | P12 | 2 |
   | P13 | 6 | P7, P17 | 1,5 cada uno |
   | P15 | 0,5 | P8 | 0,5 |

3. **Ficha.** `generarHabitante` crea la ficha con una semilla propia (un entero aleatorio del generador de la población). Calcula:
   - **Sexo.** Una mitad y otra mitad. Determina el pronombre (`ella` o `él`).
   - **Nombre.** Un grupo de origen de `docs/datos/nombres.json` (local 78, magreb 9, europa_este 6, subsahariana 3, latinoamerica 3, china 1). Nombre y apellido salen del mismo grupo. Las combinaciones son ficticias.
   - **Edad.** Entre los límites de su perfil en la tabla `EDAD` de `habitantes.ts` (estimación de diseño).
   - **Rasgos.** Los 8 de `rasgos.json`. Cada uno es `round(5 + media de dos uniformes × 90)`: entre 5 y 95, con más gente en el centro.
   - **Pesos de necesidades.** La media de los pesos de los protagonistas de su perfil, con una variación de 0,7 a 1,3 por persona, normalizados a 2 decimales.
   - **Preocupación.** Una o dos frases de `le_molesta` de su perfil, unidas con «y». Si el perfil no tiene ninguna, una frase genérica.
   - **Rutina.** Cuatro franjas. De mañana y de tarde, con un 30 % de probabilidad, está en un consell vecino de su zona (si hay). De madrugada, en su casa. La actividad sale de la tabla `ACTIVIDAD` por perfil.
   - **Historia.** Una frase con nombre, edad y barrio, dos rasgos marcados y lo que más valora.
   - Los residentes no tienen `relaciones`, ni `voz`, ni `necesidades` guardadas. Su `animo` se pone a 50 como valor de partida.

### 18.2 Cómo se calcula su estado (`estadoHabitante`)

Para cada residente, en cada semana:

1. `necesidades = necesidadesObjetivo(v, estado, datos)`. Las necesidades objetivo, sin suavizado (los protagonistas las suavizan con 0,6/0,4).
2. `memoria` = media de la memoria de los **protagonistas** de su mismo perfil. Los que viven en su mismo consell cuentan doble. Si no hay ninguno, 0.
3. `animo = round(clamp(animoBase(v, necesidades) + memoria, 0, 100))`. No hay contagio: no tienen relaciones.

`src/estado/poblacion.ts` recalcula a los 1.200 residentes cuando cambia la partida. Lo hace en trozos de `TROZO` (150) con `setTimeout`, para no bloquear la pantalla. `ultimoCambio` se calcula frente al ánimo de la semana anterior. Al empezar una partida nueva no hay referencia, así que vale 0.

### 18.3 Quién camina por el mapa

`src/lib/transeuntes.ts` define cuánta gente hay en cada franja: 1.000 de mañana, 1.200 de tarde, 450 de noche y 90 de madrugada (`CANTIDAD`, estimación de diseño). La mezcla de perfiles por franja está en `MEZCLA_PERFILES` del mismo archivo.

`MapaVivo.tsx` (`asignarResidentes`) asigna a cada persona que camina un residente real, en este orden de preferencia:

1. El primero libre, por número, de su consell de paso (según el nodo de calle), con un perfil que tenga peso en la mezcla de esa franja.
2. El primero libre de ese consell, con cualquier perfil.
3. El primero libre de toda la población con un perfil permitido.
4. Si nada de eso existe, el residente de número `k mod 1200`.

Cada residente camina una vez. La persona del mapa hereda el perfil del residente.

Así, la gente del mapa es una parte de la población de 1.200. No son personas aparte. La diferencia con los protagonistas está en [vecinos.md](vecinos.md), sección 7.

## 19. Tests y herramientas

- `npm test` (`vitest run`): **324 tests en 23 archivos**, todos en verde el 29/11/2026. Entre ellos, `src/motor/motor.test.ts`, `src/motor/datos.test.ts`, `src/motor/habitantes.test.ts`, `src/lib/peatones.test.ts`, `src/lib/rotulos.test.ts`, `src/lib/consells.test.ts` y `src/ia/*.test.ts`.
- `src/motor/motor.test.ts` cubre:
  - Datos: todas las reglas se analizan; hay 40 protagonistas y todos los perfiles tienen alguno.
  - Intérprete: comparaciones y combinaciones.
  - Partida: determinismo con la misma semilla; una decisión mueve indicadores de su zona y el ánimo de perfiles en sentidos distintos; las políticas respetan presupuesto y requisitos, y se retiran; una regla de umbral dispara; un bloqueo por mantenimiento se levanta; un año entero deja los valores en rango.
  - Modo infantil: guarda el modo, elige situaciones K solo en infantil, `decidir` funciona con una situación K, y un año entero no rompe.
  - Vecindad: `vecinosDe` devuelve vecinos y la relación es simétrica.
  - Desplazamiento, saturación y condiciones: R006 lleva sus efectos a la vecina; R003 es global y su origen es la última sanción; una sanción de tema de fiesta se desplaza con tirada favorable y no con la desfavorable; la saturación baja el rendimiento en la misma zona; las condiciones de las opciones; `decidir` lanza si la opción no está disponible; la opción de respaldo; un año con sanciones repetidas sigue en rango.
  - Visita guiada: `forzarSituacion` y `forzarDesplazamiento`, y que el guion (`docs/datos/demo.json`) es jugable de punta a punta.
- `src/motor/habitantes.test.ts` cubre: que la misma semilla da la misma persona, que la ficha está completa, que las estadísticas salen del motor, la aversión a la pérdida (un efecto negativo pesa el doble) y que los residentes heredan la memoria de su perfil; y que hay 1.200 residentes con id único, siempre los mismos, repartidos por consells con calle.
- `docs/datos/validar.py` (`npm run validar`): comprueba las claves de efecto, los deltas enteros entre −3 y 3, los ids únicos, las zonas y perfiles de cada situación, las referencias entre archivos, la simetría de `vecindad`, que los rasgos y necesidades de cada protagonista coinciden con sus archivos, y que sus pesos suman 1. El 29/11/2026 dio «Sin errores».
- `scripts/simular.ts`: `npx tsx scripts/simular.ts [semilla] [primera|ultima|mediacion|sancion|azar]` juega una partida de 52 semanas sin interfaz. Escribe indicadores, satisfacción por perfil y las reglas que han disparado.
- `scripts/medir-impacto.ts` (sección 17) y `scripts/medir-habitantes.ts` (sección 17).
- `scripts/medir-desplazamientos.ts [semilla]`: juega 26 semanas eligiendo siempre la primera sanción disponible, y escribe los desplazamientos.
- `npm run comprobar` = `validar` + `typecheck` + `test`.

## 20. Idioma

El motor calcula siempre en castellano, con `DATOS` y sus claves (ids, franjas, `cuando`, `condicion`, `alcance`, `coste`). Nada de lo que decide depende del idioma elegido: traducir no cambia un resultado. Lo que cambia es el texto que sale del motor:

- **Registro de la semana.** Cada línea se escribe en el idioma activo en el momento del turno (`tm()` en `src/motor/simulacion.ts`) y no se vuelve a traducir: las semanas anteriores conservan el idioma en el que se escribieron. La interfaz decide avisos y color por la clase de la línea (`evento`, `termina`, `saldo`, `regla`, `accion`, `decision`, `desplaza`), no por el texto.
- **Motivos.** Las razones por las que no se puede activar una política (`noExiste`, `bloqueada`, `requiere`, `incompatible`, `saldo`…) salen de `tm().motivos` en el idioma activo al pedirlas.
- **Nombres en el registro.** Acciones, eventos, situaciones y consells salen de `datosEn(idioma)`, con respaldo al dato fuente si falta una traducción.
- **Residentes.** `poblacion(datos, idioma)` genera los 1.200 residentes por idioma y los guarda en caché. Edad, barrio, rasgos y números vienen de la misma semilla y son iguales en los tres idiomas; cambian la historia, la preocupación y la actividad.

Detalle de los textos, los diccionarios y el flujo de datos en [idiomas.md](idiomas.md).

## Pendiente / ideas

Estas ideas están en el diseño y el código aún no las hace.

- **Estructura en más archivos.** Hoy casi todo el motor está en `simulacion.ts` y `vecinos.ts`.
- **Validación Zod de los datos.** `datos.ts` solo hace un cast. Hoy la validación de los datos es `validar.py` y los tests. Zod sí valida la salida de la IA (`src/ia/esquemas.ts`).
- **Partida corta y modos.** Semilla de texto (`DEMO-1`), partida de 6 turnos, modo práctica, guion en la configuración y calendario configurable. Hoy solo hay la partida de 52 semanas. El guion de la visita guiada sí existe (`docs/datos/demo.json`).
- **Sostén de acciones.** Volver a aplicar una parte de sus efectos cada semana.
- **Saldo negativo.** El mantenimiento puede dejar el saldo en negativo. Con saldo negativo no se activan políticas ni se eligen opciones con coste, y se avisa. Pendiente: limitar las opciones con coste a `cero` o `bajo` en esa situación.
- **R005.** Sigue siendo solo explicativa (sección 10): decidir si se quita o se le da efecto.
- **Condiciones.** Solo hay tres patrones. Tres textos no tienen acción equivalente (sección 11).
- **Modificadores de efecto.** `modifica`, `efectos_secundarios` y `nota` son texto. Tampoco se leen los modificadores escritos dentro de `condicion`.
- **Opciones desatendidas.** Hoy la situación siempre se resuelve eligiendo una opción. No existe «dejar pasar» con un efecto parcial.
- **Varias alertas por semana.** Hoy hay una situación por semana. Están pensadas tres alertas en tres zonas.
- **Eventos de más de un turno.** Hoy todos duran una semana (E020 debería durar hasta que se responda).
- **Prioridad entre finales.** Hoy el primero que se desbloquea gana. Y la partida puede seguir decidiéndose después de terminar (sección 16).
- **`previsualizar` y `explicar`.** Ver lo que gana y pierde cada perfil antes de elegir, sin gastar el RNG. Y una explicación de por qué ha pasado algo.
- **Aviso de retardos huérfanos.** Hoy un `retardo` sin su clave en `efectos` se ignora sin avisar.
- **Replays y pruebas de regresión.** No hay snapshots ni simulaciones masivas.
- **Campo `fecha_verificada`.** Está en `eventos.json`, pero el motor no lo lee.
