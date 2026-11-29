# Datos

Son la fuente única del juego. Los `.md` de `docs/` sólo los resumen. Los recuentos de esta página salen de los archivos (se pueden repetir con `python docs/datos/validar.py`, que los imprime en su primera línea). Los datos del mapa están en [mapa/README.md](mapa/README.md).

## Quién carga cada archivo

El motor lee casi todo por un único punto: `DATOS` en `src/motor/datos.ts`. Hay tres excepciones: `nombres.json` lo lee `src/motor/habitantes.ts`, `mapa/poblacion.json` lo lee `src/motor/poblacion.ts` y los archivos del mapa los leen componentes y `src/lib/`.

| Archivo | Contiene | Recuento | Lo usa el código |
| --- | --- | --- | --- |
| `perfiles.json` | Perfiles de persona: qué valoran, qué les molesta, indicadores clave | 17 (`P1`–`P17`) | `DATOS.perfiles` |
| `zonas.json` | Los 15 consells de barri (`Z01`–`Z15`) con sus espacios | 15 consells, 19 espacios | `DATOS.zonas` |
| `indicadores.json` | Indicadores con rango y sentido (`mejor`) | 11 | `DATOS.indicadores`; el motor usa 9 por zona (`INDICADORES_ZONA`) |
| `rasgos.json` | Rasgos de personalidad de cada vecino (0–100) | 8 | Sólo como dato de ficha; ver [Necesidades y rasgos](#necesidades-y-rasgos) |
| `necesidades.json` | Necesidades, de qué indicadores salen y qué rasgo las modula | 6 necesidades, 5 estados de ánimo | `src/motor/vecinos.ts` |
| `vecinos.json` | Vecinos protagonistas, con historia escrita a mano | 40 (`V01`–`V40`) | `DATOS.vecinos`, `src/motor/vecinos.ts` |
| `situaciones.json` | Situaciones de adultos | 104 (14 genéricas, 90 en zonas) | `DATOS.situaciones`, `src/motor/simulacion.ts` |
| `situaciones-infantiles.json` | Situaciones del modo infantil y personajes | 24 situaciones, 6 personajes | `DATOS.situacionesInfantiles`, `DATOS.personajes` |
| `acciones.json` | Políticas que se activan y retiran | 60 (16 con `real: true`) | `DATOS.acciones`, `src/motor/simulacion.ts` |
| `eventos.json` | Calendario, clima, redes sociales y aleatorios | 35 | `DATOS.eventos`, `src/motor/simulacion.ts` |
| `reglas.json` | Consecuencias encadenadas: umbrales, desbloqueos, desplazamientos y finales | 40 | `DATOS.reglas`, `src/motor/reglas.ts` |
| `condiciones.json` | Requisitos de opciones según su texto `condicion` | 3 patrones, 3 textos sin mapear | `DATOS.condiciones`, `src/motor/simulacion.ts` |
| `demo.json` | Guion de la visita guiada (semilla y escenas fijas) | 3 escenas | `DATOS.demo`, `src/componentes/VisitaGuiada.tsx` |
| `nombres.json` | Nombres y apellidos de la gente generada, por grupo de origen | 6 grupos | `src/motor/habitantes.ts` |
| `opciones-web.json` | Análisis previo de 8 formas de producto y su recomendación | 8 | Ningún código: sólo documento |
| `validar.py` | Validador de los JSON | - | `npm run validar` |
| `mapa/` | Consells, río Segre, calles, vecindad y peso de población | - | Ver [mapa/README.md](mapa/README.md) |

Casi todos los archivos llevan un `_nota` o `_fuente` con su origen. Las situaciones de zona e infantiles llevan `validado: false`; los textos de `vecinos.json` no tienen marca de revisión (ver [Estado de los textos](#estado-de-los-textos)).

## Formato de efectos

```json
"efectos": {"P4": 2, "convivencia": 1, "ruido": -1},
"retardo": {"convivencia": 2},
"condicion": "texto si el efecto depende de algo"
```

- Las claves son ids de perfil (`P1`–`P17`) o de indicador (`convivencia`, `ruido`…). `validar.py` rechaza cualquier otra clave. `coste` y `satisfaccion` no son claves válidas.
- El delta va de −3 a +3 (`delta_rango` en `indicadores.json`).
- El delta se aplica al valor bruto. En `ruido`, `+` significa más ruido (peor).
- `retardo` indica las semanas que tarda en notarse. Si falta, el efecto es inmediato. `validar.py` comprueba que todo retardo tenga su efecto.
- `coste` es cualitativo: `cero`, `bajo`, `medio`, `medio-alto`, `alto` o `ahorro`. Las puntuaciones están en `COSTE_PUNTOS` (`src/motor/datos.ts`). Todavía no hay escala en euros.

## Situaciones (`situaciones.json`)

- **Ids y grupos:** `S01`–`S14` son genéricas (sin `zona` y con 3 opciones cada una). `S100`–`S129`, `S200`–`S229` y `S300`–`S329` están ambientadas en zonas de Lleida (90 con `zona`, de `Z01` a `Z15`).
- **Opciones:** 434 en total. 42 son de las 14 genéricas (3 por situación), 232 de 58 situaciones con 4 y 160 de 32 situaciones con 5.
- **Franja:** `dia` (37), `tarde` (29), `noche` (27), `madrugada` (9), `todo el dia` (1) y `manana` (1). El motor no filtra por franja.
- **Campos que lee el motor:** `perfiles`, `tema` y `temporada` (puntuación al elegir la situación, en `src/motor/simulacion.ts`), `encadena` (desbloquea otras situaciones) y, en cada opción, `efectos`, `retardo`, `coste`, `tipo` (lo usan las reglas `historial.tipo`) y `condicion`.
- **Campos que el código no lee:** `consecuencia_larga` (está en `src/motor/tipos.ts`, pero ninguna lógica lo usa), `evento`, `pacte`, `validado`, `nota` y `demo`. De `demo` sólo `S01` y `S03` lo tienen a `true`, y nada lo lee.
- **Campos que muestra la interfaz:** `trade_off` y `lugar` (`src/componentes/PanelSituacion.tsx`). La IA también recibe `trade_off`.
- **`validado: false`** en las 90 situaciones de zona. Ver [lleida/contexto.md](../lleida/contexto.md), sección «Regla para el equipo».

Hay una incidencia abierta en `S12` (opción A, `ruido +3`). Ver [decisiones.md](../decisiones.md#incidencias-en-los-datos).

## Situaciones infantiles (`situaciones-infantiles.json`)

- 24 situaciones, `K01`–`K24`, con 3 opciones cada una (72 en total). Franjas: `tarde` (13), `manana` (7) y `noche` (4).
- Cada situación incluye `P10` (infancia) entre sus perfiles. `validar.py` lo exige.
- Cada opción tiene `icono` (nombre de Lucide, que debe estar en `ICONOS_DATOS` de `src/componentes/iconos.tsx`), `tipo`, `coste`, `efectos` y una frase en `reacciones` por cada perfil de la situación.
- No tienen `retardo`, y `encadena` está vacío en todas.
- Los personajes son `C1`–`C6`: Nil (`P10`), Pilar (`P5`), Jordi (`P1`), Pau y su grupo (`P2`), Rosa (`P3`) y Marta (`P11`). Cada uno tiene `icono` y el perfil al que representa.
- Todas llevan `validado: false`.

El `_nota` del propio JSON dice dónde se explica cada cosa: la estructura, en este documento, y el modo, en `docs/juego/modo-infantil.md`. Los datos están en el JSON.

## Acciones (`acciones.json`)

- 60 acciones, `A001`–`A060`. Las 16 con `real: true` son las que nombra el Pacte o sus recursos (contexto en [lleida/contexto.md](../lleida/contexto.md); incidencia I5).
- `alcance`: `zona` (35) o `ciudad` (25). `duracion`: `permanente` (47) o un número de turnos (13).
- `coste` (25 bajo, 24 medio, 8 alto, 3 medio-alto) y `coste_mantenimiento` (37 bajo, 18 medio, 3 alto, 2 cero). El mantenimiento suma `MANTENIMIENTO_PUNTOS`; R038 bloquea medidas cuando el total llega a 12.
- `requiere` (5 acciones): `A005` necesita `A004`; `A019` necesita `A016`; `A022` y `A023` necesitan `A020`; `A024` necesita `A021`.
- `incompatible` (3 casos): `A026` no puede convivir con `A024`; `A056` y `A060` se excluyen entre sí. La comprobación está en `puedeActivar` (`src/motor/simulacion.ts`).
- `efectos_secundarios` y `pacte` son texto. La interfaz muestra `efectos_secundarios` en `src/componentes/Acciones.tsx`.
- Empiezan bloqueadas `A028`, `A044`, `A048` y `A049`. La lista está en el código, no en el JSON (`crearPartida`, en `src/motor/simulacion.ts`). Las desbloquean R019 (`A028`), R004 (`A044`, `A048`) y R039 (`A049`).

## Eventos (`eventos.json`)

- 35 eventos, `E001`–`E035`. Tipos: `calendario` (12), `social` (10), `clima` (7) y `aleatorio` (6).
- 23 tienen `probabilidad` (`E013`–`E035`), y el motor los sortea (`src/motor/simulacion.ts`).
- `cuando` es un mes, una estación o un texto (`aleatorio`, «fecha sin verificar»…). El motor interpreta los meses en `src/motor/simulacion.ts`.
- `fecha_verificada: true` en `E001` (Festa Major de Sant Anastasi: el mes, no el día), `E009` (jornada de evaluación del Pacte) y `E010` (primer mes de la unidad de inspección). En los otros 32 la fecha no está comprobada. El código no lee este campo.
- `zona`: `ciudad` (27) o un consell (8).
- `modifica` es texto. El código no lo lee.

## Reglas (`reglas.json`)

- 40 reglas, `R001`–`R040`. Cada una tiene `si` y `entonces` (texto) y `si_expr` (la condición que se evalúa).
- Tienen `efectos` 33 reglas. Sin ellos: R005 (sólo explicativa; la pendiente 8 de [juego/plan.md](../juego/plan.md) decide si le damos efecto o la quitamos), R006 (sus efectos están dentro de `desplaza`), R008–R011 (finales) y R038 (sólo bloquea).
- `desplaza` en R003 y R006. Sus efectos recaen en la vecina, no en la zona de la regla. `desplaza.a` admite `vecina_mas_tranquila` (lo usan los dos) y `todas_vecinas` (ningún dato lo usa). Ver [juego/motor.md](../juego/motor.md), sección 8.3.
- `desbloquea` en 7 reglas (R004, R008–R011, R019, R039) y `bloquea` en R038. Esas 7 reglas de desbloqueo llevan `una_vez: true`.
- Finales: `FIN_CONVIVIAL` (R008), `FIN_FRACTURA` (R009), `FIN_EQUILIBRIO` (R010) y `FIN_VIGILADA` (R011).

### Sintaxis de `si_expr`

El intérprete está en `src/motor/reglas.ts`. Estas son las formas que usan los datos.

| Forma | Ejemplo | Reglas que la usan |
| --- | --- | --- |
| `zona.<indicador>` (se evalúa zona por zona) | `zona.ruido > 70` | R001, R006 |
| `zona.id ==` (compara con un texto) | `zona.id == Z13` | R031 |
| `global.<indicador>`, `global.satisfaccion_media`, `global.satisfaccion_min`, `global.mantenimiento_total` | `global.confianza < 30` | R002, R038 |
| `turnos >= N` (N turnos seguidos; `separarTurnos` la separa de la expresión) | `zona.ruido > 70 && turnos >= 3` | R001 |
| `accion.activa(Axxx)` | `accion.activa(A026)` | R006, R014 |
| `evento.activo(Exxx)` | `evento.activo(E020)` | R017, R018 |
| `historial.tipo(t, ultimos=N)` | `historial.tipo(sancion, ultimos=3) >= 3` | R003, R011 |
| `historial.accion_repetida(ultimos=N)` | `historial.accion_repetida(ultimos=3) >= 3` | R005 |
| `historial.zonas(Axxx)` | `historial.zonas(A021) > 2` | R036 |
| Operadores | `&&`, `!`, `<`, `<=`, `>`, `>=`, `==`, `!=` | `!` en R017, R024, R028 y R029 |

El intérprete también soporta `||`, pero ningún dato lo usa. Un `si_expr` mal escrito lanza un error al evaluarse; `validar.py` no lo comprueba.

## Condiciones de opciones (`condiciones.json`)

Una opción puede llevar `condicion`, un texto para la persona. Si ese texto contiene un patrón de `condiciones.json` (normalizado: minúsculas y sin tildes), la opción sólo está disponible si hay activa alguna de las acciones de `requiere_accion_alguna`. Ver [juego/motor.md](../juego/motor.md), sección 6.2.

Hay 16 opciones con `condicion`:

- **7 casan con un patrón:** `requiere educador` (S01-B, S100-B, S302-B, S303-B y S317-A; activa `A021`), `requiere control tecnico` (S12-B; activa `A012`) y `catalogo del pacte` (S200-C; activa `A005`).
- **3 no tienen patrón** (`sin_mapear` en el archivo): S03-C (acuerdo con la operadora), S09-B (permisos) y S14-B (acuerdo con operadores). No restringen nada.
- **6 son modificadores de efecto**, no requisitos: S04-B, S05-C, S10-C, S11-A, S13-B y S308-B («P5 +1 solo si…», «convivencia +2 solo si hay acuerdo»…). No restringen nada; el texto los explica al jugador.

## Vecinos (`vecinos.json`)

- 40 vecinos, `V01`–`V40`. Perfiles: P1 (5), P2 (5), P5 (5), P3 (4), P4 (4), P6 (2), P7 (2), P9 (2), P10 (2), P13 (2) y uno cada uno de P8, P11, P12, P14, P15, P16 y P17.
- Campos: `id`, `nombre`, `edad`, `pronombres`, `perfil`, `zona_casa`, `rasgos` (8 valores), `pesos_necesidades` (suman 1), `necesidades` (6 valores), `animo`, `rutina` (una entrada por franja: 4 × 40 = 160), `relaciones`, `historia`, `voz`, `preocupacion` y `demo`.
- `relaciones`: 76 entradas, es decir, 38 relaciones escritas en los dos sentidos. Tipos: `vecindad` (28), `amistad` (22), `tension` (14), `familia` (6) y `trabajo` (6).
- `demo: true` en 8 vecinos (`V01`, `V06`, `V11`, `V15`, `V19`, `V20`, `V29`, `V37`). `src/estado/partida.ts` (`avanzar`) los elige para los pensamientos cuando no hay zona seleccionada.
- `historia`, `voz` y `preocupacion` son textos escritos a mano. La IA los usa como contexto (`src/ia/contexto.ts`).

Los vecinos son ficticios. Sus rasgos son individuales y no se asignan por origen, edad ni género (así lo dice el `_nota` del archivo).

## Necesidades y rasgos

- `necesidades.json` define 6 necesidades: `descanso`, `seguridad`, `social`, `movilidad`, `entorno` y `pertenencia`. Cada una sale de uno o dos indicadores con un peso (`fuentes`). `ruido` entra invertido.
- Cinco necesidades tienen un rasgo moderador (`modulador`): `descanso` con `tolerancia_ruido`, `seguridad` con `miedo_noche`, `social` con `sociabilidad`, `entorno` con `civismo` y `pertenencia` con `arraigo`. `movilidad` no tiene. El código aplica el moderador en `src/motor/vecinos.ts`.
- Los tres rasgos `paciencia`, `confianza_institucional` y `apertura` tienen efecto sobre la memoria y el contagio (ver [juego/vecinos.md](../juego/vecinos.md), sección 5).
- El ánimo tiene 5 estados (`desbordada`, `harta`, `a la expectativa`, `a gusto`, `encantada`), definidos en `necesidades.json`. Su fórmula está en el `_nota` del archivo.

## Zonas e indicadores

- Las 15 zonas son los consells de barri de Lleida. Sus nombres salen de la web de participación de la Paeria (ver [lleida/contexto.md](../lleida/contexto.md)).
- Espacios: 19. 15 tienen `verificado: true` y 4 `verificado: false`. Además hay dos entradas en `toda_la_ciudad`: Parc de la Mitjana (`verificado: false`) y Riu Segre (`verificado: true`).
- Indicadores: 11. Nueve tienen `mejor: alto` (`convivencia`, `satisfaccion`, `seguridad_dia`, `seguridad_noche`, `inclusion`, `actividad`, `limpieza`, `uso_espacio`, `confianza`) y dos `mejor: bajo` (`ruido` y `coste`). Van de 0 a 100, salvo `coste`, que no tiene rango. `satisfaccion` y `coste` no son indicadores de zona: el motor usa los 9 de `INDICADORES_ZONA` (`src/motor/datos.ts`).
- Los valores iniciales de cada zona son ficticios (incidencia I8 en [decisiones.md](../decisiones.md#incidencias-en-los-datos)).

## Nombres (`nombres.json`)

Es el banco de nombres de la gente generada del mapa. `src/motor/habitantes.ts` elige un grupo de origen según su peso y después un nombre y un apellido de ese mismo grupo.

| Grupo | Peso | Nombres de mujer | Nombres de hombre | Apellidos |
| --- | --- | --- | --- | --- |
| `local` | 78 | 32 | 32 | 41 |
| `magreb` | 9 | 7 | 7 | 7 |
| `europa_este` | 6 | 6 | 6 | 6 |
| `subsahariana` | 3 | 4 | 4 | 5 |
| `latinoamerica` | 3 | 4 | 4 | 5 |
| `china` | 1 | 3 | 3 | 4 |

Los pesos suman 100. Son una estimación de diseño, no un dato del padrón. Las combinaciones son ficticias.

## Guion de la demo (`demo.json`)

La visita guiada de `?demo=1` usa estas escenas y opciones fijas, con semilla `2026`.

| Clave | Escena | Zona | Opción |
| --- | --- | --- | --- |
| `botellon` | `S116` | `Z02` | sanción (C) y mediación (B) |
| `segunda` | `S300` | `Z01` | mediación (C) |
| `infantil` | `K01` | - | A |

`S116` va en `Z02`, no en `Z01`, como explica el `_por_que` del archivo: la opción equivalente de `S100` exige educadores activos, y una partida recién creada no los tiene. `src/componentes/VisitaGuiada.tsx` recorre el guion; ver [juego/demo.md](../juego/demo.md).

## Opciones web (`opciones-web.json`)

Es el análisis previo de 8 formas de producto, hecho antes de elegir Lleida Viva. Recomienda la opción 1 como base, añadir las 2 y 6, usar la 5 como plan B y evitar la 4. Ningún código lo lee. Sus valores de esfuerzo y de «wow» son estimaciones de horas-persona, no medidas. Ver la decisión D1 en [decisiones.md](../decisiones.md).

## Traducciones (`i18n/`)

Los archivos de arriba están en castellano y son los que usa el motor: sus ids, franjas, meses, patrones de condición y valores como `alcance` o `coste` son claves, no textos para mostrar. Los textos que se ven (títulos, descripciones, opciones, nombres de políticas, historias de los vecinos...) se traducen aparte, a **catalán** (idioma por defecto) e **inglés**:

| Archivo | Qué es |
| --- | --- |
| `i18n/campos.json` | Qué campos de cada archivo se traducen (por ejemplo, en las situaciones: título, descripción, `trade_off`, lugar y, de cada opción, texto, consecuencia y nota) |
| `i18n/es/<archivo>.json` | La referencia: los textos de `campos.json` extraídos de los datos. **Se genera, no se edita a mano** |
| `i18n/ca/<archivo>.json`, `i18n/en/<archivo>.json` | Las traducciones, con exactamente la misma forma que `es/` (mismas claves e ids, listas del mismo largo) |

Las listas de objetos van indexadas por `id` (o por posición cuando no tienen). Las referencias a perfiles (`P1`), indicadores o consells dentro de un texto se dejan igual: son claves. Los nombres propios (calles, plazas, consells, entidades, *La Veu del Barri*) no se traducen.

**Flujo al cambiar un texto:** edita el dato en castellano, ejecuta `python scripts/i18n/extraer.py` (regenera `es/`) y actualiza el mismo texto en `ca/` y `en/`. Si es un archivo nuevo o un campo nuevo, añádelo a `campos.json`. `validar.py` comprueba que `es/` está al día y que `ca/` y `en/` tienen la misma forma, y avisa si un archivo tiene muchos textos iguales al castellano (probablemente sin traducir). En el código, `src/i18n/datos.ts` superpone las traducciones a una copia de los datos para mostrarlas; cómo funciona todo, en [../juego/idiomas.md](../juego/idiomas.md).

## Validación (`validar.py`)

Se ejecuta con `npm run validar` (o `python docs/datos/validar.py`). Sale con código 1 si encuentra algún error. `npm run comprobar` lo lanza junto con el typecheck y los tests.

**Comprueba:**

- Que las claves de `efectos` (en situaciones, acciones, eventos, reglas y `desplaza`) son perfiles o indicadores válidos, y que los deltas están entre −3 y 3.
- Que los ids no se repiten en cada archivo, y que `situaciones-infantiles` no reutiliza ids de `situaciones`.
- Que las zonas, los perfiles y los `encadena` existen. Que cada opción tiene un `coste` válido y que todo `retardo` tiene su efecto.
- Que cada opción infantil tiene reacción para cada perfil de su situación, y que cada reacción corresponde a un perfil de esa situación.
- Que los `requiere` e `incompatible` de las acciones existen. Que `desplaza.a` es válido y tiene efectos.
- Que los patrones de `condiciones.json` casan con alguna condición real y que sus acciones existen.
- Que `mapa/vecindad.json` cubre las 15 zonas, no incluye la propia zona y es simétrico.
- Que cada vecino tiene los 8 rasgos y las 6 necesidades de los archivos, que sus pesos suman 1 (con margen de 0,02), que los valores están entre 0 y 100, que las zonas de la rutina existen y que las relaciones son simétricas.
- Que los iconos de `personajes` y de las opciones infantiles están en `ICONOS_DATOS` (`src/componentes/iconos.tsx`).
- **Que no hay emojis** en `situaciones.json`, `situaciones-infantiles.json`, `acciones.json`, `eventos.json`, `perfiles.json`, `zonas.json` y `vecinos.json` (la lista está en el propio `validar.py`). La comprobación usa un rango de caracteres Unicode: puede dejar pasar un emoji que quede fuera de ese rango.

**No comprueba:**

- Los ids de `demo.json`. Si se renombra una situación del guion, el fallo aparece al jugar.
- Los ids de `desbloquea` y `bloquea`, ni la sintaxis de `si_expr`. Un `si_expr` mal escrito sólo falla al evaluarse.
- El formato de `cuando` en eventos ni el de `temporada` en situaciones.
- `reglas.json` (salvo sus efectos), `indicadores.json`, `nombres.json`, `demo.json` ni `opciones-web.json`. Tampoco los archivos de `mapa/` que no son `vecindad.json`.
- Los emojis en `reglas.json`, `necesidades.json`, `rasgos.json`, `condiciones.json`, `demo.json`, `nombres.json`, `opciones-web.json` ni en `mapa/`. Las situaciones de adultos no tienen campo `icono`, así que no hay nada que validar allí.

## Estado de los textos

- Los textos de situaciones de zona (`S100`–`S329`) son plausibles, no medidos. Todos llevan `validado: false`.
- Los textos infantiles tampoco están revisados por docentes: `validado: false` en las 24 situaciones.
- Los vecinos no tienen campo `validado`. Sus textos no pasan por ninguna comprobación automática.

El procedimiento y la lista de situaciones de riesgo están en [decisiones.md](../decisiones.md#incidencias-en-los-datos) (incidencia I4).

## Convenciones para el motor

- `franja` de `situaciones.json` admite `dia`, `tarde`, `noche`, `madrugada`, `todo el dia` y `manana`. En `situaciones-infantiles.json` admite `manana`, `tarde` y `noche`. En la rutina de `vecinos.json`, `manana`, `tarde`, `noche` y `madrugada` (el tipo `Franja` de `src/motor/tipos.ts`).
- `modifica`, `efectos_secundarios`, `nota`, `consecuencia_larga` y `evento` son texto informativo. El motor no los lee. La interfaz sí muestra `efectos_secundarios`.
- Las constantes del motor (`ESCALA_DELTA`, `INERCIA`, `AVERSION_PERDIDA`…) y la vecindad se explican en [juego/motor.md](../juego/motor.md). Este documento no las repite.
