# Modo infantil (8-12 años)

Estado: alineado con el código a 29/11/2026. Lo que falta o no funciona bien está en las secciones 8 y 9.

Fuentes: `src/componentes/VistaInfantil.tsx`, `src/componentes/iconos.tsx`, `src/componentes/SelectorModo.tsx`, `src/app/page.tsx`, `docs/datos/situaciones-infantiles.json`, `docs/datos/validar.py`, `src/motor/simulacion.ts` y los textos de [ia.md](ia.md).

## 1. Por qué existe

El modo infantil es una decisión del equipo, no un requisito del reto. Según la lectura previa del PDF (no repetida en esta revisión; ver [../reto.md](../reto.md)), el PDF no nombra a niñas, niños ni infancia. Habla de «jove», «persona gran» y «diversitat generacional».

Lo que lo justifica dentro del reto: el objetivo educativo («aprender experimentando las consecuencias de las decisiones») y que una misma decisión afecta a cada persona de forma distinta.

Qué cambia frente al adulto: el mismo motor, otras situaciones, otros personajes, sin presupuesto ni políticas, y textos con voz de personaje.

## 2. Cómo se activa

- `SelectorModo` (en la cabecera, `src/componentes/SelectorModo.tsx`) tiene dos botones: «Adulto» e «Infantil». La elección se guarda en `localStorage` (clave `lleida-viva-modo`) y se recupera al cargar.
- `cambiarModo` (`src/estado/partida.ts`) empieza una partida nueva con semilla 2026 en el modo elegido. La partida en curso se pierde.
- `src/app/page.tsx` muestra `VistaInfantil` en lugar de la pantalla adulta. En infantil no se montan `Explora`, `PanelSituacion`, `InformeFinal` ni `Trazas`.
- Los atajos de teclado siguen activos: 1 a 9 eligen opción y N pasa de semana (`useAtajos`).
- El motor elige las situaciones del modo con `situacionesDelModo` (`src/motor/simulacion.ts`): si el modo es infantil, usa `datos.situacionesInfantiles`.

## 3. La pantalla, de arriba abajo

`VistaInfantil` pinta una sola columna, en este orden:

1. **Quién soy:** «¡Hola! Soy Nil.» Es el personaje del perfil P10 (C1) con su icono.
2. **Qué pasa:** si hay una situación abierta, su zona y su lugar, la pregunta (`pregunta`, o el título si falta), la descripción, tres opciones con icono y «lo que está en juego» (`trade_off`).
3. **¿Cómo se sienten?** si no hay situación abierta pero sí resultado (sección 3.2).
4. **Frase fija** si no hay ni situación ni resultado: «Esta semana todo está tranquilo. ¡Pasa a la siguiente!».
5. **«¡Siguiente semana!»** (solo si no hay situación abierta y la partida no ha terminado).
6. **Termómetro** «¿Cómo está Lleida?» o «¿Cómo está <consell>?» (sección 3.4).
7. **Mapa compacto** (sección 3.5).
8. **El Diari dels Petits** (sección 3.6).

Las opciones se desactivan si `opcionDisponible` no da `ok`. En modo infantil nunca pasa: sus opciones no tienen `condicion`. El presupuesto tampoco las bloquea (sección 5).

### 3.1 Personajes

Están en `docs/datos/situaciones-infantiles.json` (campo `personajes`). Cada uno representa a un perfil de `docs/datos/perfiles.json`.

| Id | Nombre | Icono (Lucide) | Perfil | Descripción (resumida del JSON) |
| --- | --- | --- | --- | --- |
| C1 | Nil | `PersonStanding` | P10 | Tiene 10 años. Quiere jugar, aprender y que la escuchen en su barrio |
| C2 | Pilar | `Armchair` | P5 | Abuela del segundo. Camina despacio con andador |
| C3 | Jordi | `Moon` | P1 | Vecino del tercero. Trabaja de noche y necesita dormir de día |
| C4 | Pau y su grupo | `Backpack` | P2 | Chicas y chicos del instituto que quieren un sitio para quedar |
| C5 | Rosa | `Store` | P3 | Tendera de la esquina. Necesita la calle abierta para sus clientes |
| C6 | Marta | `Dog` | P11 | Vecina del cuarto, con su perro Tomàs |

C1 es «yo»: se elige por su perfil P10 (`VistaInfantil`). Los iconos se pintan con `Icono` (`src/componentes/iconos.tsx`), que busca el nombre en `ICONOS_DATOS`. Si el nombre no existe, pinta `CircleHelp`.

### 3.2 «¿Cómo se sienten?»

Lo muestra `ComoSeSienten` después de decidir.

- Aparecen siempre los seis personajes. Si la situación tiene un perfil que no es personaje, aparece también, con su icono por perfil (`ICONO_PERFIL`).
- Orden: primero los que están en la situación. Después, por el tamaño del efecto sobre su perfil (`|efectos[perfil]|`).
- Cara: sonrisa si el efecto es positivo, ceño si es negativo y neutra si es cero (`Smile`, `Frown`, `Meh`). Fondo verde o rojo suave.
- Frase: la de `opcion.reacciones[perfil]` en el JSON. Todas las opciones de las 24 situaciones tienen frase para cada perfil de su situación. Para un personaje que no está en la situación no hay frase propia. Entonces sale una de `LE_GUSTA`, `NO_LE_GUSTA` o `SIN_CAMBIO` (cuatro frases cada una, elegidas por la posición).
- Pie fijo: «Fíjate: casi nunca todo el mundo está contento. Convivir es buscar el equilibrio.»

La IA no escribe estas frases. Ver [ia.md](ia.md), sección 8.

### 3.3 Opciones con icono

Cada opción lleva `icono`, un nombre de Lucide que debe estar en `ICONOS_DATOS` (lo comprueba `validar.py`). Las 72 opciones usan 41 iconos distintos.

### 3.4 Termómetro

Son cinco tarjetas. Cada una lee un indicador de `valores` (el consell elegido o la ciudad entera):

| Indicador (`indicadores.json`) | Nombre en pantalla | Icono |
| --- | --- | --- |
| `actividad` | Diversión | `PartyPopper` |
| `seguridad_dia` | Seguro | `Shield` |
| `limpieza` | Limpio | `Brush` |
| `convivencia` | Amigos | `Handshake` |
| `inclusion` | Todos caben | `Heart` |

La cara sale de `CaraAnimo` (`iconos.tsx`) con seis niveles, en los umbrales 20, 40, 55, 75 y 90 de `nivelAnimo`. El color de la cara usa `colorAnimo` (35 y 55). La barra usa `colorNino` de `VistaInfantil` (30 y 50). Son dos juegos de umbrales distintos: no están unificados.

### 3.5 Mapa compacto

`MapaPrincipal compacto` monta `MapaVivo` con `compacto` (`src/componentes/MapaVivo.tsx`, línea 1100). El modo compacto quita la tarjeta con título y el selector de indicador. Queda:

- Las franjas (Mañana, Tarde, Noche, Madrugada) y el reloj simulado.
- El lienzo con calles, gente y coches. El tiempo corre a 5 veces la velocidad real (`VELOCIDAD`).
- Los botones de zoom y la leyenda (a gusto, regular, mal).
- El panel «Qué pasa en la calle ahora».
- La atribución de OpenStreetMap.

Pulsar un consell lo elige (`elegirZona`). El indicador que colorea los barrios no se puede cambiar en infantil: es el que estaba elegido en modo adulto.

Pulsar a una persona, un coche o un transeúnte abre `FichaVecino` (`src/componentes/Vecinos.tsx`). Esa ficha es la del modo adulto, con su chat (sección 8).

### 3.6 El Diari dels Petits

Es la crónica de `cronica` (`SISTEMA_CRONICA_INFANTIL`, con respaldo `cronicaInfantil`). Enseña el titular y la entradilla. No enseña las citas de vecinos ni la pista, aunque la IA las devuelva. Antes de la primera semana dice «El periódico sale al final de cada semana.».

## 4. Las situaciones K01-K24

### Cómo se elige la situación de cada semana

`elegirSituacion` (`src/motor/simulacion.ts`) usa el mismo algoritmo que en adulto, pero con las 24 situaciones infantiles:

- No sale una situación usada en los últimos `ENFRIAMIENTO_SITUACION` turnos (10).
- Cada candidata empieza con peso 1. Si `temporada` contiene el nombre del mes actual (K23, «junio»), suma 3. Si no contiene ni el mes, ni la estación, ni «todo el año», el peso se multiplica por 0,4. Después se suma `malestarZona / 25` de su zona. Si el tema encaja con ruido, botellón, ocio, noche, fiesta o terraza en una zona con conflicto, suma 2.
- La elección es ponderada con el RNG del estado (semilla 2026 por defecto).
- La zona es la de la situación (todas las K tienen `zona`).

Con la semilla 2026 la primera situación infantil es K23 (Z01, noche). Si se elige siempre la opción A, la partida pasa por las 24 situaciones en 52 semanas. Se comprobó con una simulación fuera del repositorio el 29/11/2026.

### La lista

Zonas por número (nombres en `docs/datos/zonas.json`). Tipo de cada opción: `sancion`, `infraestructura`, `mediacion`, `participacion`, `educacion`, `mixta` o `no_intervenir`.

| Id | Título | Zona | Franja | Perfiles | Tipo de A / B / C |
| --- | --- | --- | --- | --- | --- |
| K01 | Pelota en la plaza | Z01 | tarde | P10, P1, P5, P3 | sancion / infraestructura / mediacion |
| K02 | Parque con basura | Z06 | mañana | P10, P6, P1, P11 | infraestructura / participacion / sancion |
| K03 | Camino al colegio | Z04 | mañana | P10, P6, P7, P17 | infraestructura / infraestructura / participacion |
| K04 | Patio del cole por la tarde | Z11 | tarde | P10, P6, P2, P1 | mixta / no_intervenir / participacion |
| K05 | Bancos o pelota | Z12 | tarde | P10, P5, P6, P1 | infraestructura / mixta / participacion |
| K06 | Perros sin correa | Z14 | tarde | P10, P11, P5, P6 | sancion / infraestructura / mediacion |
| K07 | Patinetes en la acera | Z10 | tarde | P10, P5, P7, P2 | sancion / infraestructura / participacion |
| K08 | Fiesta con música | Z15 | noche | P10, P1, P2, P3 | sancion / mixta / mediacion |
| K09 | Cristales en la hierba | Z09 | tarde | P10, P6, P11, P1 | infraestructura / mediacion / sancion |
| K10 | Columpios rotos | Z05 | tarde | P10, P6, P9, P1 | infraestructura / no_intervenir / participacion |
| K11 | Pista compartida | Z08 | tarde | P10, P2, P5, P1 | mediacion / sancion / participacion |
| K12 | Recreo con alguien nuevo | Z03 | mañana | P10, P9, P6 | no_intervenir / educacion / mediacion |
| K13 | Pintadas en la pared | Z02 | noche | P10, P1, P3, P15 | infraestructura / participacion / sancion |
| K14 | Agua en verano | Z02 | tarde | P10, P5, P6, P3 | infraestructura / infraestructura / participacion |
| K15 | Cruce con coches | Z08 | mañana | P10, P5, P6, P17 | infraestructura / infraestructura / mediacion |
| K16 | Mercadillo lleno | Z01 | mañana | P10, P3, P5, P1 | infraestructura / mixta / mediacion |
| K17 | Patio sin sombra | Z07 | mañana | P10, P6, P9, P5 | infraestructura / mixta / participacion |
| K18 | Paseo del río | Z02 | tarde | P10, P7, P5, P11 | infraestructura / sancion / mediacion |
| K19 | Ideas para el barrio | Z01 | tarde | P10, P15, P9, P6 | participacion / no_intervenir / educacion |
| K20 | Bolsas fuera del contenedor | Z13 | noche | P10, P1, P6, P3 | infraestructura / sancion / mediacion |
| K21 | Horario de la pista | Z07 | tarde | P10, P6, P2, P1 | mixta / no_intervenir / mediacion |
| K22 | Cruzar con andador | Z03 | mañana | P10, P5, P17, P1 | infraestructura / infraestructura / participacion |
| K23 | Noche de Sant Joan | Z01 | noche | P10, P11, P1, P5 | mixta / sancion / participacion |
| K24 | Huerto en el solar | Z13 | tarde | P10, P15, P1, P16 | participacion / infraestructura / mediacion |

Todas tienen tres opciones. Cada opción tiene su icono y su frase para cada perfil de la situación. Ninguna tiene `condicion` ni `encadena` (el campo `encadena` está vacío en las 24).

## 5. Datos y validación

### Estructura de `situaciones-infantiles.json`

- `_nota`: texto del autor. Dice que el archivo «se rellena en docs/juego/modo-infantil.md», pero los datos están en el JSON. Conviene cambiar esa nota.
- `personajes`: los seis de la sección 3.1.
- `situaciones`: 24 objetos con los campos `id`, `titulo`, `tema`, `zona`, `lugar`, `franja`, `temporada`, `perfiles`, `pregunta`, `descripcion`, `opciones`, `trade_off`, `pacte`, `encadena` y `validado`.
- Cada opción: `id`, `texto`, `icono`, `tipo`, `coste`, `efectos` y `reacciones` (una frase por perfil de la situación).

Cómo usa el código cada campo:

| Campo | Qué hace el código |
| --- | --- |
| `tema` | Solo lo usa `TEMA_DESPLAZA` para decidir si una sanción puede desplazar un problema (ver [demo.md](demo.md), sección 2c) |
| `temporada` | `puntuarSituacion` (sección 4) |
| `franja` | No lo usa el motor para elegir la situación |
| `pacte` | No se muestra en el modo infantil. Solo queda como dato |
| `encadena` | Vacío en las 24. No hay encadenamiento |
| `validado` | `false` en las 24. Ningún código lo lee |
| `reacciones` | Lo lee `ComoSeSienten` |
| `coste` | Resta presupuesto en `decidir` (ver abajo) |

Sobre el presupuesto: `decidir` resta `COSTE_PUNTOS[coste]` del presupuesto y no comprueba el saldo. En infantil no se muestra, así que no hay forma de verlo. Las opciones no se bloquean por presupuesto (solo lo hacen las políticas, que no existen en infantil). El saldo puede bajar de cero.

### Cómo se valida

`python docs/datos/validar.py` (script `validar` de `package.json`) comprueba para el modo infantil:

- Ids únicos y que no repiten ninguno de `situaciones.json`.
- Zonas, perfiles y `encadena` existen.
- Efectos: claves conocidas y enteros de −3 a 3.
- `coste` dentro de `COSTES`. Cada `retardo` tiene su efecto.
- Iconos de personajes y de opciones dentro de `ICONOS_DATOS` (`iconos.tsx`).
- Ningún emoji en los JSON.

Resultado el 29/11/2026: «24 situaciones infantiles, 6 personajes. Sin errores».

Pruebas (`src/ia/ia.test.ts`): cuatro comprueban textos sin conexión infantiles (pensamientos con «Me gustaría», reacciones con la frase propia de la opción, crónica e informe con sus títulos, y el modo que indica el resumen de la ciudad). Una comprueba que `sistemaPara` elige el prompt infantil.

## 6. Textos, IA y límites de contenido

- Las frases de los personajes (`reacciones` de cada opción) están escritas a mano en el JSON. No pasan por la IA.
- «El Diari dels Petits» sí viene de la IA (`cronica`, Opus), con el prompt infantil. Sin conexión, sale del respaldo `cronicaInfantil`.
- Todos los textos del modo infantil tienen `validado: false`. Nadie de Lleida ni docentes los han revisado. No hay caché revisada ni filtro de salida.
- No se piden datos personales. No hay registro, cuentas ni formularios: la partida vive en el navegador.
- El chat existe (sección 8). No es un chat libre sin límites: es el de la ficha, con un campo de texto y tres preguntas sugeridas.
- Los prompts piden no estereotipar y que ningún personaje sea «el problema» (`COMUNES_INFANTIL`). Eso no se ha revisado a fondo.

## 7. Diferencias con el modo adulto

| Aspecto | Adulto | Infantil |
| --- | --- | --- |
| Situaciones | 104 en `situaciones.json` | 24 (K01-K24) en `situaciones-infantiles.json` |
| Personajes | 40 vecinos y 17 perfiles | 6 personajes (C1-C6) |
| Indicadores | Todos (`indicadores.json`) | Cinco, con nombres sencillos (sección 3.4) |
| Decisiones | Opciones de situación y políticas con coste semanal | Solo elegir una opción |
| Presupuesto | Sí (cabecera «€») | Existe en el motor, no se muestra |
| Políticas | Sí (pestaña «Políticas») | No hay interfaz |
| Mapa | Tarjeta completa con selector de indicador | Compacto, sin selector |
| Final | `InformeFinal` con el informe de Opus | Tarjeta «¡Se ha acabado el año en el barrio!» con «Volver a empezar»; el informe de Opus se pide pero no se muestra |
| Explora | Sí | No |
| Chat con la IA | En la ficha de los 40 vecinos | Igual, desde el mapa |
| Pensamientos y trazas | Sí, en la ficha y en «Explora › Crónica» | Pensamientos en la ficha. Sin trazas |

## 8. Problemas actuales

Son cosas que el código hace hoy. No se han corregido.

1. **Hay chat libre en infantil.** Pulsar a un vecino en el mapa compacto abre `FichaVecino`, que tiene un campo de texto y llama a la IA (`conversacion`). Esto no encaja con la idea de un modo sin chat libre.
2. **El informe final no se ve en este modo.** Al acabar la semana 52, `VistaInfantil` muestra la tarjeta «¡Se ha acabado el año en el barrio!» con el botón «Volver a empezar» (`nueva(2026)`). El informe de Opus se pide igual (`avanzar` en `src/estado/partida.ts`) y no se muestra.
3. **Llamadas que no se usan.** `reacciones` se pide tras cada decisión, pero «¿Cómo se sienten?» muestra las frases del JSON. El informe también se pide sin mostrarse.
4. **Dos juegos de umbrales** en el termómetro (sección 3.4).
5. **El indicador del mapa** es el último elegido en adulto (`partidaNueva` no lo reinicia).
6. **Desplazamientos en infantil:** las sanciones infantiles no mueven problemas, porque ninguna cumple la condición de efectos de `partirSancion` (ver [demo.md](demo.md), sección 2c). Esto se comprobó con los datos el 29/11/2026.

## 9. Pendiente

- [ ] Revisión de los 24 textos por alguien de Lleida y por docentes. Solo entonces pasar `validado` a `true` (el código no lo lee todavía).
- [ ] Decidir el idioma: castellano hoy. El catalán está pendiente en [interfaz.md](interfaz.md).
- [ ] Caché de textos infantiles revisada a mano (ver [ia.md](ia.md), «Pendiente»).
- [ ] Resolver los problemas de la sección 8.
- [ ] Mostrar el informe final adaptado al modo infantil y, si se quiere, una pantalla de título.
- [ ] Protección de datos de menores: revisión legal, fuera de las fuentes del proyecto. Consultarla antes de usar la app con alumnado real.
- [ ] Prueba con alumnado real. No se ha hecho.
- [ ] Verificar la frase del Plenari dels Infants i Joves («centrado este año en civismo y seguridad») y el texto oficial de la ordenanza de civismo antes de citarlos. Vienen de [../lleida/contexto.md](../lleida/contexto.md), no se han vuelto a comprobar aquí.

Propuesta de uso en el aula (no probada): una sesión de 45 minutos con parejas o grupos, dos situaciones y un debate. La idea es que la propuesta del último minuto sirva de material para el Plenari si la Paeria confirma un canal para centros. Esto no está confirmado.
