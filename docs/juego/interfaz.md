# Interfaz

Estado: alineado con el código a 28/11/2026

Web de escritorio como objetivo principal (demo en pantalla o portátil). En pantallas pequeñas, las secciones se apilan en una sola columna. Next.js (App Router), Tailwind, Zustand, Recharts y d3 (geo, selección y zoom). No hay PixiJS: la plaza 2D se quitó y el mapa vivo la sustituye.

Hay **dos modos**, con el mismo motor: **adulto** (gestión de la ciudad, con presupuesto y políticas) e **infantil** (el barrio visto por niñas y niños). Se cambian con el selector de la cabecera.

## 1. Modo adulto: la portada

Una sola ruta (`/`, `src/app/page.tsx`). La portada enseña lo que hay que decidir esta semana y el mapa. Todo lo demás está en «Explora».

```
┌ Cabecera fija: logo · semana y mes · [Adulto | Infantil] · visita guiada · € presupuesto · ⋯ ┐
├ Informe final (solo cuando la partida ha terminado) ┤
├──────────── Esta semana ─────────────────────┬──────────── Tu ciudad ─────────────────────┤
│ Situación abierta; tras decidir, el resultado │ Overview · Lleida (media de los 15)        │
│ (antes → después, reacciones de los vecinos)  │ pestañas de color, una por consell         │
│                                               │ Lleida, en vivo (calles, gente y coches)   │
├──────────── Explora · El barrio · Vecinos · Políticas · Evolución · Crónica ──────────────┤
└ Pie: prototipo, datos ficticios y fuente de lo comprobado ┘
```

- **Esta semana** (`PanelSituacion.tsx`): con situación abierta, muestra las opciones con quién gana, quién pierde y qué cambia en el barrio. Sin situación, dice que la semana no tiene nada abierto y ofrece pasar. Tras decidir, muestra el resultado.
  - **Opciones no disponibles:** la opción aparece deshabilitada, con una etiqueta «⛔» y el motivo (por ejemplo, «No disponible: hace falta educadores de calle activos»). El motivo también sale al pasar el ratón. Viene de `docs/datos/condiciones.json` (ver [motor.md](motor.md), 6.2).
  - **Aviso de saturación:** si la opción está disponible y su medida ya se ha usado en ese consell, aparece «↓ Ya lo has hecho aquí: rinde un X %». Solo aparece cuando la cifra baja del 99 %.
- **Tu ciudad**: `ConsellActual.tsx` (tarjeta con lo que se ve, toda Lleida o un consell, y su valor en el indicador elegido; el consell se elige pulsando en el mapa, y con el teclado ← → lo cambia y Esc vuelve a toda Lleida) y `MapaPrincipal.tsx`, que muestra «Lleida, en vivo» (sección 3).
- **Explora** (`Explora.tsx`): cinco pestañas, una visible cada vez.
  - **El barrio:** indicadores (`Indicadores.tsx`) y ánimo por perfil (`Graficos.tsx`).
  - **Vecinos:** lista de vecinos (`Vecinos.tsx`), a todo el ancho. Las personas caminan por el mapa de arriba (sección 3), que sustituye a la antigua plaza 2D.
  - **Políticas:** `Acciones.tsx`.
  - **Evolución:** gráfico de líneas con indicadores activables (`Graficos.tsx`).
  - **Crónica:** «La Veu del Barri», informe final y uso de la IA (`Cronica.tsx`).

**Ya no hay barra de navegación inferior en móvil.** Las secciones están solo en las pestañas de «Explora».

Resúmenes:
- **Indicadores:** cinco principales (convivencia, seguridad de noche, ruido, limpieza e inclusión). «Ver los 9 indicadores» muestra todos.
- **Perfiles:** los seis con peor ánimo. «Ver los N perfiles» (N = los que hay en la selección) muestra todos.

### Ficha de vecino

`FichaVecino` (en `Vecinos.tsx`) es un **panel lateral**: 440 px a la derecha en escritorio y hoja que sube desde abajo (hasta el 88 % de la altura) en móvil. Se cierra con ✕, con clic en el fondo oscuro o con Esc.

Contiene el estado de ánimo con su tendencia, lo que piensa (de la IA o sin conexión), las necesidades, lo que le preocupa, personalidad, rutina y relaciones (desplegable) y un chat con preguntas sugeridas. Las relaciones llevan a la ficha de otro vecino.

### Políticas: avisos

En `Acciones.tsx` (pestaña «Políticas»):

- Una política que no se puede activar muestra «⛔» con su motivo (presupuesto, requisito, incompatibilidad o bloqueo), y su botón «Activar» está deshabilitado con el mismo motivo en el `title`.
- Si la política está disponible y su medida ya rinde menos en el consell de destino, aparece «↓ Ya la usaste hace poco: rinde un X %». El consell de destino es el elegido en el mapa o, si no hay ninguno, el más tenso (`zonaMasTensa`); las políticas de ciudad no tienen consell.
- «Solo disponibles» oculta las que no se pueden activar (las activas siempre se ven).

## 2. Modo infantil

Se elige con **Infantil** en el selector de la cabecera (`SelectorModo.tsx`). La elección se guarda en `localStorage` (clave `lleida-viva-modo`) y se recupera al cargar. Cambiar de modo empieza una partida nueva con semilla 2026.

Lo que cambia:

- **Sin presupuesto ni políticas.** La cabecera no muestra euros. No hay «Explora» ni pestañas de consell.
- **Situaciones**: `docs/datos/situaciones-infantiles.json`, con **K01–K24** (24 situaciones, tres opciones cada una, `validado: false`).
- **Personajes**: **C1–C6** del mismo archivo (Nil, Pilar, Jordi, Pau y su grupo, Rosa y Marta). Si el archivo no trae personajes, `VistaInfantil` usa seis por defecto.
- **Textos de la IA**: prompts infantiles en `src/ia/prompts.ts` (`sistemaPara(tarea, modo)`) y textos sin conexión infantiles en `src/ia/offline.ts`.

La vista es `VistaInfantil.tsx`, una sola columna de arriba abajo:

1. **Quién soy:** el personaje con perfil P10 (Nil, C1), con la semana y el mes.
2. **Qué pasa:** la situación con su pregunta, su descripción y **tres opciones grandes** (con su número). Debajo, «Lo que está en juego». Sin situación abierta, dice que esta semana está tranquila.
3. **¿Cómo se sienten?:** tras elegir, cada personaje (y los perfiles que salen en la situación) con su gesto, su frase y un color: verde si le beneficia, rojo si le perjudica. Nota fija: casi nunca todo el mundo está contento.
4. **Botón «¡Siguiente semana!»** (tecla N) cuando no hay situación abierta.
5. **¿Cómo está el barrio?:** termómetro con cinco indicadores de nombre sencillo: Diversión (`actividad`), Seguro (`seguridad_dia`), Limpio (`limpieza`), Amigos (`convivencia`) y Todos caben (`inclusion`). Muestra la ciudad o el barrio tocado en el mapa.
6. **Mapa** (`MapaPrincipal`, versión compacta): tocar un barrio lo elige; tocarlo otra vez vuelve a la ciudad.
7. **El Diari dels Petits:** la crónica semanal (titular y entradilla), con esqueleto mientras se genera.

Los textos infantiles **no están revisados** por docentes (ver `plan.md`).

## 3. Mapa: «Lleida, en vivo»

`MapaPrincipal.tsx` es el único punto que monta el mapa, en adulto y en infantil. Carga `MapaVivo.tsx` con `next/dynamic` y `ssr: false`, porque usa `<canvas>`; mientras carga muestra un esqueleto.

`MapaVivo.tsx` dibuja todo en un **`<canvas>` 2D** (no es PixiJS). d3-geo proyecta (Mercator, centrada en el núcleo urbano) y d3-zoom gestiona el zoom y el arrastre. La gente y los coches se calculan en `src/lib/peatones.ts`, sobre la red de calles de `src/lib/red-calles.ts`. Esa lógica no depende de React.

Datos (`docs/datos/mapa/`, ver el [README del mapa](../datos/mapa/README.md)):

- `consells.json` y `segre.json`: límites aproximados de los 15 consells y el curso del Segre.
- `calles.json`: 3.616 vías, 287 parques y 79 plazas de OpenStreetMap.
- `vecindad.json`: consells vecinos y centroides, usados por el desplazamiento y las flechas.

### Lo que se ve

- **Consells coloreados** por el indicador elegido. El selector de la tarjeta ofrece siete: convivencia, ruido, seguridad de noche, inclusión, limpieza, confianza y actividad. Pulsar un consell lo elige; pulsarlo otra vez vuelve a la ciudad.
- **Calles con anchura real.** Cada tipo de vía de OSM tiene una anchura en metros: trunk 24, primary 20, secondary 16, tertiary 12, unclassified y residential 9, living_street 7, pedestrian 10; por defecto, 9. Al acercarse se dibuja con esa anchura. Al alejarse, cada tipo tiene un grosor mínimo en píxeles (de 1,1 px en calles residenciales a 3,2 px en trunk) para que se vea la red. Los parques van en verde y el Segre en azul.
- **Zoom y arrastre.** Rueda o pellizco, de 1× a 14×; arrastrar mueve el mapa. Los botones «+», «−» y «⤢» (vuelve a ver toda la ciudad) están a la derecha. El doble clic no hace zoom. Al elegir un consell, el mapa se acerca a él en 450 ms (hasta 8×). L'Horta (Z13) no tiene encuadre propio: vuelve a la vista de la ciudad.
- **Nombres.** Las plazas se rotulan desde 4,5× de zoom, las calles desde 6× (cada nombre una vez y sin pisarse), y el nombre de cada vecino, al acercarse mucho o al pasar el ratón.
- **Franjas.** Mañana, Tarde (por defecto), Noche y Madrugada. Cambiar de franja, de semana o del ánimo de los vecinos vuelve a sacar a la gente y los coches (la semilla es la semana × 7 + 3), así que el reloj vuelve a la hora de la franja.
- **Reloj y velocidad.** El reloj 🕒 empieza en la hora de la franja (9:00, 17:00, 22:00 o 3:00) y avanza con la simulación. El tiempo pasa a **5×** (cinco veces el real) y no se puede cambiar: la gente se mueve con ritmo visible sin parecer acelerada.
- **Gente.** Un punto por persona, de color según su ánimo: verde (55 o más), ámbar (de 35 a 55) y rojo (menos de 35). Sale una persona por vecino con rutina en la franja (de noche, dos de cada tres; de madrugada, una de cada cinco). Camina por la acera, a entre 0,4 y 2,5 m del borde de la calzada, cruza la calzada de vez en cuando, hace paradas breves (de 2 a 8 s) y pasea dentro de plazas y parques. En calles peatonales va por todo el ancho. Dos personas a pie a menos de 1,6 m se apartan. Las familias y las amistades van juntas: el seguidor, a 1 m detrás del líder.
- **Coches con conductor.** Hay 14 coches como máximo, y cada uno lleva a un vecino al volante. El color del coche es el del consell de casa del conductor, y la cabeza del conductor, su ánimo. Quieren conducir siempre los perfiles P17 (conductores) y P12 (repartidores, en furgoneta); nunca P5, P7, P8 ni P10; el resto, si tiene entre 25 y 70 años y su rutina está fuera de su consell de casa, con probabilidad 0,3. Después, de noche solo pasa la mitad de quienes quieren conducir, y de madrugada una décima parte. Al principio, el 40 % de los coches empiezan aparcados y su conductor va a pie. Cuando un coche llega a su destino aparca y el conductor sigue a pie (la furgoneta reparte antes, ver abajo). Los coches van por carretera (no por calles peatonales): 8,3–13,9 m/s en trunk, primary y secondary; 5,5–8,3 m/s en el resto, y frenan en las curvas. La furgoneta de P12 hace de 3 a 5 paradas de reparto (30–90 s cada una); el repartidor camina de 10 a 20 m y vuelve a la furgoneta.
- **Foco.** La situación abierta marca el punto de la zona donde se junta la gente: la plaza de la zona más cercana a su centro (sin plazas, el nodo central de la zona). Allí hay un círculo rojo que late, con el texto «! [título] · [plaza]». En el consell de la situación hay además un círculo rojo con «!». Tras decidir, el círculo pasa a verde con «✔».
- **Corrillo.** Quien tiene un perfil de la situación en ese consell, y hasta cuatro vecinos de consells vecinos con ese perfil, va al foco. Allí pasea despacio (0,15–0,3 m/s) a 6–12 m del punto durante 240–600 s simulados (de 4 a 10 minutos), con paradas de 30 a 90 s entre paseos. Al acabar, con probabilidad 0,7, vuelve al foco en su siguiente ruta.

### Población: 40 protagonistas y 1.200 residentes

Lleida tiene una población fija en la partida: los 40 vecinos protagonistas (`vecinos.json`, con historia escrita a mano y conversación con la IA) y 1.200 residentes generados (`src/motor/poblacion.ts`, semilla fija, siempre los mismos), repartidos por consell según los metros de calle de vivienda de OpenStreetMap (`docs/datos/mapa/poblacion.json`, generado con `node scripts/mapa/poblacion.mjs`; l'Horta no tiene calles en los datos y no tiene residentes generados) y con una mezcla de perfiles de diseño (`MEZCLA_RESIDENTES`). Sus necesidades y su ánimo se recalculan en trozos al cambiar la partida (`src/estado/poblacion.ts`) y cuentan en la lista de vecinos (de 60 en 60, peor ánimo primero), en el ánimo medio y en el ánimo por perfil. La gente que camina por el mapa en cada franja es una parte de esos residentes: cada persona del mapa es un residente del consell por el que pasa.

Los puntos de la gente llevan un borde fino (0,6-0,8 px) del color del tema: claro en el modo claro y oscuro en los modos oscuro y noche.

### Toda la gente del mapa (habitantes)

Además de los 40 vecinos protagonistas, el mapa muestra hasta 1.200 personas más, con el mismo aspecto (color según su ánimo, borde blanco; algo más pequeñas al ver la ciudad entera). Cada una es un **habitante con ficha propia** (`src/motor/habitantes.ts`): nombre ficticio (`docs/datos/nombres.json`, nombre y apellido del mismo grupo de origen), edad según su perfil, pronombres, los ocho rasgos de personalidad (individuales), qué necesidades le importan (la media de los vecinos protagonistas de su perfil, con variación), qué le preocupa y qué valora (frases de su perfil en `perfiles.json`) y una rutina por franjas. Sus **necesidades y su ánimo** se calculan con las mismas fórmulas que los de los protagonistas (`necesidadesObjetivo`, `animoBase`), así que cambian con tus decisiones. Al pasar el ratón se ve nombre, perfil, ánimo, consell y qué hace; al pulsar se abre su ficha (como la de los vecinos, sin conversación con la IA) y el mapa la sigue. Con la ciudad entera a la vista (zoom < 2, `ZOOM_GENTE`) el clic elige consell, para que la multitud no lo tape; al acercarse ya se puede pulsar a cualquiera.

- **Cómo caminan** (`src/lib/transeuntes.ts`): sin rutas A* para que quepan tantas; van de esquina en esquina por la acera, prefieren calles peatonales y residenciales, nunca autovías, con el mismo paso irregular que los protagonistas y alguna parada.
- **Dónde aparecen.** No hay cifras públicas de población por consell de barri (el padrón da el total: 149.524 habitantes en septiembre de 2024), así que no se inventan: aparecen en proporción a los metros de calle de vivienda de cada consell según OpenStreetMap (`PESO_APARICION`); fuera de los consells, nadie.
- **Cuánta y quién.** 1.000 por la mañana, 1.200 por la tarde, 450 de noche y 90 de madrugada (`CANTIDAD`), con una mezcla de perfiles por franja (`MEZCLA_PERFILES`: de madrugada no hay niños). Son estimaciones de diseño, no datos medidos; un punto no equivale a un número fijo de habitantes.
- **Rendimiento.** Las fichas se generan al necesitarlas y las estadísticas se recalculan en trozos de 120 personas (unos 4 ms) cuando cambia el estado de los barrios; se dibujan en tres trazados (uno por color).

### Reacción de la calle

Tras decidir, la calle reacciona al resultado. El efecto es completo durante 900 s simulados (3 min reales a 5×) y después baja a cero en otros 900 s. Se mantiene mientras el resultado está en pantalla, hasta que se pasa de semana. Según el tipo de medida:

| Tipo de medida | Qué pasa en la calle |
| --- | --- |
| Sanción | Quien del corrillo sale perjudicado en su perfil se dispersa, algo más rápido, hacia el consell vecino con más convivencia (que tenga red de calles). Quien no sale perjudicado se queda menos tiempo |
| Mediación, participación o educación | El corrillo se vuelve mixto («Hablando en la mediación»). Se unen de dos a cuatro vecinos de otros perfiles de la zona. El grupo mixto se queda 1,5 veces más |
| Obra (infraestructura) | Hasta tres vecinos de la zona van a estrenar la mejora («Estrenan la mejora»). Las plazas de la zona pesan más como destino (hasta 1,8 veces más), y quien está en una plaza o parque de la zona se queda 1,5 veces más |
| No intervenir | Quien sale perjudicado y pasaba a menos de 150 m del foco cambia de destino («Evitan la plaza»). Mientras dura, los perjudicados de la zona no eligen destinos a menos de 150 m del foco |
| Comunicación o mixta | Una persona de otro perfil de la zona se une al corrillo, y el corrillo se queda 1,2 veces más |

### Desplazamientos

Cuando el motor registra un desplazamiento (ver [motor.md](motor.md), 6.3 y 8.3), el mapa dibuja una **flecha roja discontinua** y curva del consell de origen al de destino, con punta. Va de centroide a centroide y se ve en la semana en que ocurre y en las seis siguientes. Sus rayas se mueven.

Mientras la flecha esté vigente, 2 o 3 jóvenes (perfiles P2 y P13) del consell de origen que van por su cuenta pasan a una plaza del de destino («Ahora quedan en [consell]»). Esto se vuelve a aplicar cada vez que cambia el contexto de la calle.

### Qué pasa en la calle ahora

Debajo del mapa, la lista **«Qué pasa en la calle ahora»** se actualiza cada 2 s. Tiene hasta seis frases, cada una con su icono:

- 👥 se juntan en el foco, o grupo mixto tras una mediación;
- ↗️ se van a otro consell tras una sanción;
- 🚫 evitan una plaza o un consell de noche (con su seguridad);
- ✨ estrenan la mejora;
- 🙂 calma, cuando no hay nada de lo anterior.

Si son hasta dos personas, se nombran por su primer nombre. Si son más y todas tienen nombre, dice «[nombre] y N más». Si no, dice cuántas son y de qué perfil. Cada frase es un botón: pulsarla elige el consell que indica.

### Pasar el ratón y pulsar

- **Vecino:** nombre, perfil, ánimo y, si tiene uno, el motivo de lo que hace (por ejemplo «Se van a [consell] tras la sanción» o «Evita [consell] de noche»). Pulsar abre su ficha.
- **Coche:** «Coche de [conductor]», con «Conduciendo» o «Aparcado: ha seguido a pie». Pulsar abre la ficha del conductor.
- **Consell:** nombre, valor del indicador elegido y, si hay situación abierta, «Hay una situación abierta». Pulsar lo elige.

Las casillas «Gente» y «Coches», sobre el mapa, solo ocultan el dibujo: la simulación sigue igual.

### Pie del mapa

Una línea con la atribución: «© OpenStreetMap contributors · límites aproximados».

### Colores y modo oscuro

Tres paletas (`PALETAS` en `MapaVivo.tsx`): **día con tema claro**, **día con tema oscuro** y **noche** (franja de noche o madrugada, con cualquier tema). En las oscuras las calles son grises (las principales, más claras), no blancas; números de consell, nombres de plazas y calles y etiquetas del foco van claros con halo oscuro; y el color del indicador es más luminoso y menos opaco, para que no enturbie el fondo.

### Rendimiento

- **Carga:** el grafo de calles (~25 ms) no se construye al cargar el módulo, sino después del primer pintado y en una tarea aparte; las calles salen al momento y la gente un instante después. Los índices espaciales usan claves numéricas (antes, cadenas «x,y»): `crearGrafo` y `crearMundo` son un 25-40 % más rápidos (`npx tsx scripts/medir-grafo.ts`, `scripts/medir-contexto.ts`).

- Lo fijo (barrios, parques, calles, río, nombres) va a una **capa cacheada**. Encima, en cada fotograma, solo se dibuja lo que se mueve.
- **Zoom y arrastre:** mientras el mapa se mueve no se repintan las calles; se reutiliza la imagen escalada y se repinta nítida al parar (140 ms quieto, o antes si la imagen ya está estirada más de 1,6×). Al alejarse, lo que no cubre se rellena con una capa de la ciudad entera que se prepara en un momento libre (`requestIdleCallback`).
- **Calles en teselas** (rejilla 8×6): al acercarse solo se trazan las teselas que se ven.
- La hora simulada y el globo del ratón se escriben directamente en el DOM: el componente no se re-renderiza cada minuto simulado ni con cada movimiento del puntero. «Qué pasa en la calle» solo se actualiza si cambia el texto.
- Los lugares (plazas y parques por consell) se calculan una vez y se reutilizan; `actualizarContexto` pasa de ~10 ms a <1 ms (`npx tsx scripts/medir-contexto.ts`).
- **Bucle de dibujo persistente:** no se reinicia con cada cambio del juego; lee lo último de React desde una ref. El tamaño del lienzo lo da un `ResizeObserver` (nada de `getBoundingClientRect` por fotograma, que fuerza el layout) y el tema se lee una vez.
- **Mundo de peatones:** se guarda fuera del componente por franja y semana; al cambiar de modo la gente sigue donde estaba. Los cambios de ánimo solo reajustan velocidades (`actualizarAnimos`), sin recalcular rutas. Una semana nueva crea el mundo en una tarea aparte, después de pintar.
- Las capas cacheadas también viven fuera del componente: al volver a montar el mapa no se repintan.
- `cambiarModo` hace un solo cambio en el store (antes eran dos renders seguidos). «Explora» usa `content-visibility: auto`: fuera de pantalla no se calcula ni se pinta.
- **Visita guiada:** la preparación de cada paso (forzar situación, cambiar de barrio o de modo) se ejecuta después de pintar la tarjeta nueva y en un solo cambio del store. El viaje del recuadro avanza como mucho 20 ms por fotograma, así que si uno tarda no da saltos. El foco al título va al fotograma siguiente. La sombra que oscurece la pantalla mide `100vmax` (con 9999 px la capa del compositor era enorme).
- **Visita guiada:** el recuadro y la tarjeta se colocan escribiendo `transform` en cada fotograma (sin transiciones CSS ni re-render). Siguen a la pieza al instante mientras la página se desplaza y solo viajan, 320 ms, al cambiar de paso. El bucle se duerme cuando nada se mueve y lo despiertan el scroll, los cambios de tamaño o los cambios en la página.

### Limitaciones actuales

- **L'Horta (Z13) no tiene calles** asignadas en `calles.json`. Si la situación es de L'Horta, el foco cae en el centro de la caja de calles y se rotula «Z13»: no es un sitio real.
- Los tooltips dependen del puntero y no se muestran con el teclado. El canvas no recibe el foco del teclado; la lista «Qué pasa en la calle ahora» sí es navegable, porque cada frase es un botón.
- **Móvil:** el mapa nuevo no está probado en móvil todavía.

## 4. Componentes

| Componente | Archivo | Qué hace |
| --- | --- | --- |
| Cabecera | `src/componentes/Cabecera.tsx` | Semana y mes, selector de modo, progreso del año (en pantallas grandes), € presupuesto y mantenimiento (solo adulto), botón de semana (bloqueado mientras haya una situación abierta) y menú ⋯ (partida de demo, partida aleatoria, ver introducción) |
| Selector de modo | `src/componentes/SelectorModo.tsx` | Adulto / Infantil. Se recuerda en `localStorage` |
| Visita guiada | `src/componentes/VisitaGuiada.tsx`, `Recorrido.tsx` | Sustituye a la introducción y a la guía de 3 pasos (retiradas para quitar ruido) |
| Esta semana | `src/componentes/PanelSituacion.tsx` | Situación con opciones (ganan, pierden, barrio, coste y tipo), opciones no disponibles con su motivo, aviso de saturación, y tras decidir, el resultado y la reacción de cada vecino afectado |
| Consell actual | `src/componentes/ConsellActual.tsx` | Toda Lleida o el consell elegido en el mapa, con su valor; pulsar vuelve a toda Lleida |
| Mapa | `src/componentes/MapaPrincipal.tsx` → `MapaVivo.tsx` | Punto único del mapa. «Lleida, en vivo»: consells, calles, gente y coches (sección 3) |
| Motor de la calle | `src/lib/peatones.ts`, `src/lib/red-calles.ts` | Personas, coches, foco, reacciones y desplazamientos; red de calles (grafo, A*) |
| Explora | `src/componentes/Explora.tsx` | Las cinco pestañas: El barrio, Vecinos, Políticas, Evolución y Crónica |
| Indicadores | `src/componentes/Indicadores.tsx` | Ánimo medio y cinco indicadores principales (o los nueve), con tendencia, minigráfico y, en un consell, la media de la ciudad. Pulsar uno pinta ese indicador en el mapa |
| Ánimo por perfil y evolución | `src/componentes/Graficos.tsx` | Ánimo por perfil de la selección, peor arriba (seis, o todos). Evolución con Recharts y líneas activables |
| Vecinos | `src/componentes/Vecinos.tsx` | Lista con búsqueda, filtro por perfil y orden. Ficha de vecino como panel lateral (hoja en móvil) con chat |
| Políticas | `src/componentes/Acciones.tsx` | Pestañas Activas, Del Pacte, Todas y por ámbito; búsqueda, «Solo disponibles», efectos, motivo de bloqueo, aviso de saturación y consell de destino |
| Crónica, informe y trazas | `src/componentes/Cronica.tsx` | «La Veu del Barri», informe final, registro del motor y cada llamada a la IA |
| Vista infantil | `src/componentes/VistaInfantil.tsx` | Vista del modo infantil (sección 2) |
| Avisos | `src/componentes/Avisos.tsx` | Eventos, reglas, confirmaciones y errores, que se cierran solos |
| Piezas comunes | `src/componentes/ui.tsx`, `src/lib/consells.ts` | Tarjeta, Chip, Barra (`role="meter"`), Sparkline, Delta, Tecla, Esqueleto, Vacío; colores y nombres de consell |
Se quitaron la plaza 2D de PixiJS (`Plaza.tsx`) y los mapas sin uso `MapaReal.tsx` (SVG de consells) y `MapaZonas.tsx` (cuadrícula esquemática). El mapa vivo («Lleida, en vivo») los sustituye: ahí se ven las personas caminar por las calles.

`src/lib/caminantes.ts` queda solo como re-export de los tipos `Calle` y `Punto`, que ahora están en `src/lib/red-calles.ts`. `MapaVivo.tsx` los importa de ahí. Su lógica y su test se quitaron porque solo los usaba la plaza.

## Sin redundancias

Cada dato se dice una vez: pasar de semana solo desde el panel de la situación (o la tecla N), el presupuesto solo en la cabecera, el barrio de Explora solo en su título (las tarjetas de dentro no lo repiten), el tipo de una opción no se muestra si se llama igual que la opción, la frase de la calle no repite el título de la situación, y las reacciones y pensamientos de una misma tanda nunca repiten frase (`repartidor` en `src/ia/offline.ts`).

No hay fila de pestañas de consell: el consell se elige en el mapa.

## 5. Accesibilidad y uso

- **Atajos** (en `page.tsx`; no actúan mientras se escribe):
  - **1–9** elige una opción de la situación abierta (en infantil, 1–3). Las opciones no disponibles no se eligen.
  - **N** pasa de semana cuando no hay situación abierta.
  - **← →** cambia de consell con el foco en la tarjeta de encima del mapa; **Esc** vuelve a toda Lleida.
  - **Esc** cierra la ficha de vecino.
- **Teclado y lectores de pantalla:** foco visible; `aria-pressed` y `aria-selected` en pestañas y filtros; `role="meter"` en las barras; `aria-live` en la situación, el resultado, la crónica, los avisos y la lista de la calle. Cada consell del mapa es un botón con nombre, valor y situación abierta.
- **Mapa:** el canvas tiene `role="img"` y un `aria-label` con el indicador y el número de vecinos en la calle. No se navega con el teclado y no hay una alternativa en lista (pendiente).
- **Movimiento:** con `prefers-reduced-motion` se apagan las animaciones (`src/app/globals.css`).
- **Color:** modo oscuro automático con `prefers-color-scheme`, con tokens en `src/app/globals.css`.
- **Estados vacíos y de carga:** en todas las secciones; esqueletos mientras responde la IA.
- **Sin conexión:** pensamientos y reacciones sin IA, en los dos modos, varían por vecino y semana (`src/ia/offline.ts`).

## Pendiente / ideas

El diseño original proponía esto y el código no lo hace todavía.

- **Pantalla de título** y rutas `/juego` y `/informe` (todavía no existen): idioma (es/ca), modo (completa/corta/práctica), semilla de texto y modo de IA (directa/caché/off). Hoy hay una portada y la introducción de cuatro pasos.
- **Cabecera ampliada:** saldo con tendencia, selector de idioma, pausa, atajos `T` (trazas) y `?` (ayuda), tamaño de texto A−/A/A+.
- **Lista de alertas** (tres por turno) y «¿Por qué esta alerta?» (hoy hay una sola situación por semana).
- **Gana o pierde por perfil con flechas ▲▼** antes de confirmar. Hoy las opciones muestran «Ganan» y «Pierden» con el delta crudo del dato, sin flechas.
- **Mapa:**
  - iconos de roce, evento y acción activa sobre cada consell;
  - panel del consell al pulsarlo (indicadores, historial, acciones, vecinos);
  - capas de seguridad de día y de uso del espacio (hoy hay siete capas, sin esas dos);
  - patrón de rayado en zonas críticas;
  - lista alternativa para lector de pantalla y navegación por teclado del mapa;
  - foco en L'Horta (Z13), que hoy no tiene calles (ver «Limitaciones actuales»);
  - prueba en móvil.
- **Vecinos en el mapa** (ideas de la antigua plaza PixiJS, ya quitada): sprites propios, bocadillos de pensamientos y quejas, icono de roce con diálogo, objetos que reflejan `limpieza`, `ruido` y `seguridad_noche`, control de velocidad, modo ligero y reducción de movimiento, límite de 40 sprites con degradado a 20, A\* o malla de navegación.
- **Gráficos:** indicadores de ciudad en radar, comparación antes y después tras cada decisión, mini-barras de la zona, decisiones por tipo en el final, tabla de datos alternativa.
- **Línea temporal** de semanas con eventos y decisiones, y crónica por semana; **tira de eventos** (hoy los eventos solo salen en el registro del motor).
- **Informe final** con gráfico inicio → fin, mapa final, momentos clave, «Jugar otra vez» y «Descargar JSON de la partida».
- **Idiomas es/ca:** `src/i18n/es.json` y `ca.json` (todavía no existen), traducción de datos y selector. Hoy todo está en castellano, también los textos infantiles. La decisión D3 sigue abierta en [../decisiones.md](../decisiones.md).
- **Modo infantil:** revisión de textos por docentes antes de usarlo con alumnado (ver [plan.md](plan.md)).
- **Accesibilidad pendiente de comprobar:** contraste de la paleta con una herramienta, navegación completa por teclado en el mapa, zoom al 200 %, sonido (apagado por defecto, ver [arte-y-sonido.md](arte-y-sonido.md)).
- **Estructura de componentes** más fina (`src/ui/...`, todavía no existe): hoy hay 19 archivos en `src/componentes`.
