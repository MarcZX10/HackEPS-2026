# Interfaz

Estado: alineado con el código a 29/11/2026

Web de escritorio como objetivo principal. En pantallas pequeñas, las secciones se apilan en una columna. Stack de la interfaz: Next.js 16 (App Router), React 19, Tailwind CSS 4 (tokens en `src/app/globals.css`), Zustand 5 (estado en `src/estado/partida.ts`), d3-geo, d3-zoom y d3-selection (mapa), y iconos de lucide-react 1.70.0. Las gráficas son SVG propio (`GraficaLineas.tsx`). No hay Recharts ni PixiJS.

Hay **dos modos**, con el mismo motor:

- **Adulto**: gestión de la ciudad, con presupuesto y políticas.
- **Infantil**: el barrio visto por niñas y niños.

El selector de la cabecera cambia de modo (`SelectorModo.tsx`). La elección se guarda en `localStorage` (clave `lleida-viva-modo`) y se recupera una sola vez al cargar (`restaurarModo`, llamada desde `page.tsx`). Hasta entonces (`modoListo` en el store) el contenido principal está oculto (`invisible`) y el selector no marca ningún modo, para que al recargar no aparezca un instante el modo adulto; la restauración no se anima (`animarModo`), solo los cambios que hace la persona. Cambiar de modo empieza una partida nueva con semilla 2026.

Toda la pantalla es una ruta, `/` (`src/app/page.tsx`). `layout.tsx` fija el idioma inicial (`ca-ES`, catalán) y el título; el idioma elegido se aplica después (ver [idiomas.md](idiomas.md)).

## 1. Modo adulto: la portada

### 1.1 Esquema de la pantalla

```
┌ Cabecera fija (Cabecera.tsx) ───────────────────────────────────────────────────┐
│ L Lleida Viva · Semana N de 52 · mes   [Adulto | Infantil]  [Visita guiada]  € X  ⋯ │
├─────────────────────────────────────────────────────────────────────────────────┤
│ Informe de la partida (solo cuando la partida ha terminado)                     │
├───────────────────────────────────────┬─────────────────────────────────────────┤
│ Esta semana (PanelSituacion.tsx)      │ Tu ciudad (ConsellActual.tsx)           │
│  · situación y opciones, o            │ Lleida, o el consell elegido, con su    │
│  · resultado de la decisión, o        │ valor en el indicador elegido           │
│  · semana sin situación               │ Lleida, en vivo (MapaPrincipal.tsx)     │
├───────────────────────────────────────┴─────────────────────────────────────────┤
│ Explora · toda Lleida  [El barrio | Vecinos | Políticas | Evolución | Crónica]   │
└─────────────────────────────────────────────────────────────────────────────────┘
Encima de todo: ficha de vecino (FichaVecino), visita guiada (VisitaGuiada)
y avisos (Avisos), abajo en móvil y arriba a la derecha, bajo la cabecera, en pantallas grandes.
```

En escritorio (desde 1024 px, `lg`) la decisión va a la izquierda y el mapa a la derecha, con el mapa algo más ancho. Debajo, «Explora» ocupa todo el ancho. El contenido máximo es de 1320 px.

### 1.2 Cabecera (`Cabecera.tsx`)

- Símbolo de la marca (`Logo.tsx`, ver [../marca/README.md](../marca/README.md)), título, «Semana N de 52» y el mes (`mes(estado)` del motor).
- Selector de modo (`SelectorModo.tsx`). En móvil solo muestra iconos y el texto se oculta.
- Botón **Visita guiada**: aparece si no hay visita en marcha. Tiene `aria-label` «Visita guiada» y su `title` dice «Visita guiada paso a paso». El texto se ve desde `md`.
- **Presupuesto** en euros (formato es-ES, sin decimales), con «Presupuesto:» para lectores de pantalla. Solo en adulto. Si el saldo queda en negativo, ver el aviso en la sección 1.8.
- Botón **Ajustes** (engranaje, `BotonAjustes` en `Ajustes.tsx`): abre el panel de ajustes (sección 1.9).
- Menú **⋯** (`MenuPartida`): «Partida de ejemplo (siempre la misma)», «Nueva partida aleatoria» y «Descargar la partida (JSON)». Es un menú de botones, no un `role="menu"`: lleva `aria-expanded` y `aria-controls`, el foco va al primer botón al abrir, Esc o un clic fuera lo cierran y Esc devuelve el foco al botón ⋯.

No hay botón para pasar de semana en la cabecera. Se pasa desde el panel «Esta semana» o con la tecla N.

### 1.3 Esta semana (`PanelSituacion.tsx`)

Hay tres estados:

- **Con situación abierta.** Muestra el consell y el lugar, el título, la descripción y las opciones. Cada opción muestra:
  - Su texto, su tipo (con icono) y su coste (`COSTE`: «Gratis», «€», «€€», «€€€», «€€€€» o «Ahorra»). El nombre del tipo no se repite si es igual al texto de la opción.
  - **Ganan** y **Pierden**: los perfiles con delta positivo o negativo, en chips verdes o rojos, con su delta.
  - **Barrio**: los indicadores que cambian, en verde o rojo según `subirEsBueno`. Si el efecto tarda, añade «· en N sem.» (`retardo`).
  - **No disponible**: la opción aparece con `aria-disabled` (sigue siendo enfocable), con un chip rojo que lleva un icono de prohibido y el motivo (por ejemplo, «No disponible: hace falta educadores de calle activos»). El motivo se ve en la tarjeta y lo lee el lector de pantalla (`aria-describedby`). Viene de `opcionDisponible` (`src/motor/simulacion.ts`) y de `docs/datos/condiciones.json` (ver [motor.md](motor.md), 11). También no está disponible una opción con coste que no cubre el saldo, salvo «No intervenir», que es gratis.
  - **Aviso de saturación**: si la opción está disponible y su medida ya ha rendido menos en este consell (`saturacion`, menos del 99 %), aparece el chip «Ya lo has hecho aquí: rinde un X %». Ver [motor.md](motor.md), 6.1.
  - Al pie, «Lo que está en juego» (el `trade_off` de la situación). Cada opción muestra su tecla (1 a 9), y el botón de pasar de semana, la N (`Tecla`, solo desde `sm`).
- **Tras decidir** (`ResultadoDecision`). Muestra:
  - El título de la situación, el consell y la opción elegida.
  - **En el barrio, ahora**: los indicadores que han cambiado en el consell, con antes → después y el delta. El ruido se invierte al colorear.
  - **Más adelante**: los efectos con retardo, con su semana.
  - **Cómo lo viven los vecinos**: hasta seis protagonistas con más cambio de memoria (`resultado.cambios`, desde medio punto). Cada uno tiene un botón con su inicial, que abre su ficha, y su delta. Su frase y su postura («A favor», «En contra» o «Dividida») llegan de la IA. Mientras llega, se ve un esqueleto. En infantil no se pide ninguna reacción.
  - El botón **Pasar a la semana N+1**, con la tecla N. En la semana 52 dice «Ver el final del año» (en el modo infantil, «¡Ver cómo acaba el año!»). Mientras la IA escribe la crónica, muestra «Escribiendo la crónica…» y queda ocupado.
- **Sin situación abierta** (`SinSituacion`). Dice que esta semana no tiene nada abierto y ofrece el mismo botón para pasar de semana.

### 1.4 Tu ciudad (`ConsellActual.tsx`)

Una tarjeta que dice qué se está viendo: **Lleida** (media de la ciudad) o un consell, con su valor en el indicador elegido (`capa`). Es un grupo (`role="group"`) con sus botones.

- Pulsar un consell en el mapa lo elige. **Consell anterior** y **Consell siguiente** recorren los consells (Lleida entra al principio y al final de la vuelta). Con un consell elegido, **Volver a toda Lleida** quita la elección.
- Con el foco en la tarjeta, ← y → recorren los consells y Esc vuelve a Lleida.
- El valor de la tarjeta está en una región `aria-live="polite"`.

Lo elegido manda en toda la pantalla: indicadores, mapa, vecinos, gráficas y políticas.

### 1.5 Explora (`Explora.tsx`)

La sección tiene un título («Explora · toda Lleida» o «Explora · [consell]») y cinco pestañas. Solo se ve una. La pestaña activa está en el store (`pestana`, por defecto «El barrio»). Fuera de pantalla no se calcula ni se pinta (`content-visibility: auto`).

Las pestañas siguen el patrón ARIA: `role="tablist"`, cada botón con `role="tab"`, `aria-selected` y `aria-controls` apuntando al panel (`panel-explora`), y `tabIndex` móvil (solo la activa recibe Tab). En móvil las pestañas pasan a dos filas si no caben (`flex-wrap`), sin scroll oculto. ← y → cambian de pestaña, con Inicio y Fin para la primera y la última. Esas teclas no se propagan, para que la visita guiada no las recoja. El cambio entre pestañas usa `useDeferredValue` y `ViewTransition` (`pestana-entra` y `pestana-sale`, en `globals.css`); con movimiento reducido no se anima.

| Pestaña | Componentes | Qué muestra |
| --- | --- | --- |
| El barrio | `Indicadores.tsx`, `Graficos.tsx` (`SatisfaccionPerfiles`) | Ánimo medio, cinco indicadores principales y ánimo por perfil |
| Vecinos | `Vecinos.tsx` (`ListaVecinos`) | Lista de los 1.240 vecinos, de 60 en 60 (sección 4.2) |
| Políticas | `Acciones.tsx` | Las 60 políticas de `docs/datos/acciones.json`, con filtros y avisos |
| Evolución | `Graficos.tsx` (`Evolucion`), `GraficaLineas.tsx` | Gráfica de líneas con indicadores activables |
| Crónica | `Cronica.tsx` (`Cronica`, `InformeFinal`, `Trazas`) | La Veu del Barri, informe de la partida y uso de la IA |

**El barrio.** La tarjeta «Indicadores» tiene:

- **Ánimo medio**: la media de toda la gente de la selección (protagonistas y residentes), con la variación de la semana y «de N vecinos».
- **Cinco principales** (`PRINCIPALES`): convivencia, seguridad de noche, ruido, limpieza e inclusión. Cada uno muestra su valor con el color de calidad (`colorCalidad`: menos de 35 rojo, menos de 55 ámbar, el resto verde), un minigráfico (`Sparkline`), la variación frente a la semana anterior y, en un consell, la media de la ciudad.
- **«Ver los 9 indicadores»** muestra `INDICADORES_ZONA`. Son nueve: los cinco principales, más seguridad de día, actividad, uso del espacio y confianza.
- Pulsar un indicador lo pinta en el mapa (`elegirCapa`). Los nueve se pueden pintar: son los de `CAPAS` (`src/lib/consells.ts`).
- **Choques en el barrio** (`ConflictosBarrio`, en la misma pestaña): solo aparece si hay alguno. Por consell y franja, dice quién quiere vida y quién quiere calma (ver [vecinos.md](vecinos.md), sección 6). Muestra hasta seis.

La tarjeta «Ánimo por perfil» (`SatisfaccionPerfiles`) lista los perfiles que hay en la selección, con su media, su variación y una barra. Va de peor a mejor. Muestra los seis con menos ánimo («Ver solo los 6 con menos ánimo») y «Ver los N perfiles» muestra todos.

**Evolución.** Siete líneas (`LINEAS`): convivencia, ruido, seguridad de noche, inclusión, confianza, limpieza y actividad. Por defecto están activas convivencia, ruido, seguridad de noche y confianza. Pulsar un chip activa o quita la línea. Los datos son el historial de la semana (`historia`), de la ciudad o del consell elegido. Hasta que hay dos semanas, dice «La gráfica aparece al pasar la primera semana».

**Políticas.** Ver sección 1.6.

**Crónica.** Ver sección 1.7.

### 1.6 Políticas (`Acciones.tsx`)

- **Pestañas**: «Activas (N)», «Del Pacte» (las acciones con `real: true`), «Todas» y una por ámbito (diez ámbitos en `acciones.json`).
- **Búsqueda** por nombre o descripción, y el filtro **Solo disponibles** (oculta las que no se pueden activar; las activas siempre se ven).
- Cada política muestra:
  - Su nombre, un chip «Pacte 2026» si es real, y una línea con «Barrio» o «Ciudad», coste de entrada en texto (`COSTE`: Gratis, €, €€, €€€, €€€€ o Ahorra), mantenimiento semanal y duración.
  - El botón **Activar** o **Retirar**, con su nombre en `aria-label`. Si no se puede activar, «Activar» está deshabilitado y el motivo se ve en la tarjeta.
  - La descripción, los efectos en chips (verdes o rojos según el signo y `subirEsBueno`) y, si está activa, «Activa en [consell] desde la semana N hasta la M».
  - Si no se puede activar, el motivo con un icono de prohibido.
  - Si se puede activar pero rinde menos en el consell de destino, «Ya la usaste hace poco: rinde un X %».
  - Un desplegable «Qué puede salir mal» con `efectos_secundarios`.
- **Consell de destino**: el elegido en el mapa o, si no hay ninguno, el más tenso (`zonaMasTensa`). Solo afecta a las políticas de barrio. Las de ciudad no tienen consell.
- En el encabezado de la tarjeta, «Mantenimiento −N/sem.» con el total de las políticas activas.

### 1.7 Crónica (`Cronica.tsx`)

- **La Veu del Barri**: titular, entradilla, citas de las voces (cada nombre abre su ficha) y una pista. Lleva «Edición semana N». Hasta que sale la primera edición, dice «La primera edición sale al acabar la semana». Mientras se genera, se ve un esqueleto.
- **Informe de la partida** (`InformeFinal`): sin informe, un botón «Pedir informe (semana N)». Con informe, muestra el retrato, «Han ganado» y «Han perdido» (perfil y por qué), «Desplazado, no resuelto», la pregunta final y «Actualizar informe». El informe se pide solo al terminar la partida, desde `avanzar`, o a mano.
- **Uso de la IA** (`Trazas`, solo en modo adulto): las últimas 40 llamadas, con tarea, modelo, milisegundos, tokens de entrada, de salida y leídos de la caché, y «sin conexión» cuando aplica. Debajo, el total de la partida. Un chip cuenta las llamadas hechas con Claude. Sobre la IA, ver [ia.md](ia.md).

Cuando la partida termina, el informe también aparece arriba de la portada (`page.tsx`).

### 1.8 Avisos (`Avisos.tsx`)

Son mensajes flotantes (abajo en móvil; en pantallas grandes, arriba a la derecha bajo la cabecera, para no tapar los controles del mapa), dentro de una región `aria-live="polite"`. Los de tipo error llevan `role="alert"`. Cada tipo tiene su icono y el borde de color:

| Tipo | Origen | Icono | Borde |
| --- | --- | --- | --- |
| `evento` | «Evento: …» del registro del motor | `CalendarDays` | `--info-texto` |
| `regla` | Reglas que saltan, como los desplazamientos | `Settings` | `--regular` |
| `info` | «Termina: …» y avisos generales | `CircleCheck` | `--bien` |
| `error` | Fallos de la IA o del motor, y el saldo en negativo | `TriangleAlert` | `--mal` |

`avisar()` (`partida.ts`) muestra como máximo tres a la vez: al llegar un cuarto, se quita el más antiguo. Los avisos de error no se cierran solos: se quitan con su botón ×. Los demás se cierran a los 5 segundos, y se pausan mientras el ratón o el foco están encima. `avanzar()` avisa de hasta cuatro entradas del registro del motor de la semana, y el aviso de saldo en negativo va siempre el primero.

### 1.9 Ajustes (`Ajustes.tsx`, `src/lib/ajustes.ts`)

Un `<dialog>` modal (`showModal()`; Esc, «Listo», la X o un clic en el velo lo cierran y el foco vuelve al engranaje). Cada grupo es un `fieldset` con radios nativos: Tab entra en el grupo y las flechas cambian de opción.

| Ajuste | Opciones (por defecto, la primera) | Qué hace |
| --- | --- | --- |
| Idioma | Català, Castellano, English | Cambia toda la página al momento: cabecera, situación, Explora, mapa, ficha de vecino y visita guiada. Se guarda con el resto de ajustes. Detalle en [idiomas.md](idiomas.md) |
| Tema | Sistema, Claro, Oscuro | «Sistema» sigue al dispositivo y cambia con él mientras la página está abierta. Cambia la interfaz y el mapa al momento |
| Tamaño del texto | Normal, Grande | Grande sube la raíz al 112,5 %: como todo está en `rem`, crece la interfaz entera (el texto del mapa no) |
| Movimiento | Sistema, Reducido, Completo | Reducido quita animaciones y transiciones, la visita guiada salta de paso a paso sin viajar y el mapa empieza en pausa al cargar. «Completo» anima aunque el sistema pida menos movimiento |
| Atajos de teclado | Activados | Del 1 al 4 y N (sección 6). Es estado de la partida (`atajos`, clave `lleida-viva-atajos`) |

**Restablecer** vuelve a los valores por defecto.

Idioma, tema, texto y movimiento se guardan juntos en `localStorage` (clave `lleida-viva-ajustes`) y se aplican como atributos de `<html>`, que es lo que lee el CSS: `data-oscuro` (tema efectivo oscuro), `data-reducido` (movimiento efectivo reducido) y `data-texto="grande"`. El idioma va al atributo `lang`. Un script en el `<head>` (`SCRIPT_AJUSTES`) los pone antes del primer pintado, así no hay destello de tema claro al recargar en oscuro. El mapa y la visita guiada no preguntan al sistema: leen los atributos y escuchan el evento `lleida-viva-ajustes` de `window`.

El mismo script pone `data-restaurando` si el modo guardado es el infantil, o si el idioma guardado no es el catalán: el contenido se oculta hasta que `page.tsx` lo restaura, para que no se vea un instante el adulto ni otro idioma. Sin nada de eso guardado no se oculta nada.

## 2. Modo infantil (`VistaInfantil.tsx`)

El modo infantil se elige con **Infantil** en el selector de la cabecera. No tiene presupuesto, políticas, Explora ni la tarjeta «Tu ciudad», y no tiene chat con los vecinos ni reacciones de la IA: sus frases vienen de los datos. Es una sola columna, de arriba abajo:

1. **Quién soy.** Nil (C1, perfil P10) dice «¡Hola! Soy Nil.» y lo que sigue.
2. **Qué pasa.** La situación: el consell y el lugar, la pregunta, la descripción, tres opciones grandes (cada una con un icono y su texto) y, al pie, «lo que está en juego». Sin situación abierta, dice «Esta semana todo está tranquilo». Tras decidir, pasa a «¿Cómo se sienten?».
3. **¡Siguiente semana!** Aparece solo sin situación abierta y con la partida sin terminar (tecla N).
4. **¿Cómo está Lleida?** Cinco termómetros con nombres sencillos:

   | Nombre | Indicador |
   | --- | --- |
   | Diversión | `actividad` |
   | Seguro | `seguridad_dia` |
   | Limpio | `limpieza` |
   | Amigos | `convivencia` |
   | Todos caben | `inclusion` |

   Cada uno lleva una cara de ánimo y una barra. Los colores son más severos que en adulto: rojo menos de 30, ámbar menos de 50 y verde el resto (`colorNino`).

5. **Mapa** (`MapaPrincipal` en versión compacta): sin título ni selector de indicador. Tiene las mismas franjas, el reloj, el mapa y «Qué pasa en la calle» que en adulto (sección 3). Pinta siempre la convivencia. Tocar un consell lo elige; tocarlo otra vez vuelve a toda la ciudad.
6. **El Diari dels Petits.** La crónica semanal: titular y entradilla. Sin crónica, dice «El periódico sale al final de cada semana». Mientras se escribe, muestra «Escribiendo la crónica…».

**Fin de partida.** Al terminar la semana 52 (o con un final), la pantalla cambia a «¡Se ha acabado el año en el barrio!». Muestra el balance del informe (quién ha ganado y quién ha perdido, en palabras sencillas: «Han ganado», «Han perdido») y el botón **Volver a empezar**, que empieza una partida nueva con semilla 2026. El informe se pide al terminar, y el balance aparece cuando llega.

**¿Cómo se sienten?** Tras elegir, aparecen los personajes y los perfiles de la situación:

- Primero, quien sale en la situación. Después, por lo que le afecta la decisión.
- Cada uno lleva un icono de personaje y un gesto (sonrisa si gana, ceño si pierde, cara neutra si no cambia), con su texto para lectores de pantalla («contento», «triste» o «igual»). El color de la tarjeta sigue el efecto: verde o rojo.
- La frase es la de la opción para ese perfil (`reacciones` en `situaciones-infantiles.json`). Si la opción no la trae, sale una de cuatro frases genéricas según el efecto (`SIN_CAMBIO`, `LE_GUSTA` o `NO_LE_GUSTA`), que no se repiten dentro de la misma lista. En infantil no se pide ninguna frase a la IA.
- Al pie: «Fíjate: casi nunca todo el mundo está contento».

**Datos infantiles** (`docs/datos/situaciones-infantiles.json`):

- **Personajes C1–C6**: Nil (C1, P10), Pilar (C2, P5), Jordi (C3, P1), «Pau y su grupo» (C4, P2), Rosa (C5, P3) y Marta (C6, P11). Si el archivo no trae personajes, `VistaInfantil` usa seis por defecto.
- **Situaciones K01–K24**: 24 situaciones con tres opciones cada una, con `validado: false`.
- Los textos infantiles de la IA están en `src/ia/prompts.ts` (`sistemaPara(tarea, modo)`) y en `src/ia/offline.ts`.

Los textos infantiles no están revisados por docentes (ver [plan.md](plan.md)).

## 3. Mapa: «Lleida, en vivo»

`MapaPrincipal.tsx` es el único punto que monta el mapa, en adulto y en infantil. Carga `MapaVivo.tsx` con `next/dynamic` y `ssr: false`, porque usa `<canvas>` y `Path2D`. Mientras carga, muestra un esqueleto. En adulto, `MapaVivo` aparece con su título, «Lleida, en vivo», y el selector de indicador. En infantil, va en modo `compacto`.

### 3.1 Dónde está cada cosa

| Parte | Archivo |
| --- | --- |
| Dibujo, zoom, clic y pasar el ratón | `src/componentes/MapaVivo.tsx` |
| Personas protagonistas, coches, foco, reacciones, desplazamientos y resumen | `src/lib/peatones.ts` (lógica pura, sin React ni `Math.random`) |
| Grafo de calles y búsqueda de rutas (A*) | `src/lib/red-calles.ts` |
| Residentes que caminan (la gente anónima) | `src/lib/transeuntes.ts` |
| Colores de consell y nombres de indicador | `src/lib/consells.ts` |
| Datos | `docs/datos/mapa/` ([README](../datos/mapa/README.md)) |

`src/lib/caminantes.ts` solo reexporta los tipos `Calle` y `Punto`. Los nombres que caben en el mapa los decide `src/lib/rotulos.ts` (sección 3.2).

Si el mapa falla al pintarse, `LimiteMapa` (`src/componentes/LimiteMapa.tsx`, un límite de error de `next/error`) muestra «El mapa no se ha podido dibujar», con un botón «Reintentar el mapa». El resto del juego sigue funcionando.

### 3.2 Qué se dibuja

- **Proyección.** d3-geo (`geoMercator`) ajustada a los 14 consells urbanos. L'Horta (Z13) no entra en el ajuste. El dibujo usa unas coordenadas base de 1000 × 720 (`W`, `H`). El grafo de calles usa otra proyección, local y en metros, con origen en el centro de la caja de datos (`aMetros`).
- **Orden de las capas** (de abajo arriba), para que lo importante nunca quede tapado por la gente:
  1. **Capa fija** (`pintarFija`, canvas cacheado fuera de React): fondo, consells coloreados por el indicador, parques, calles (dos pasadas: borde y relleno), el río Segre y el borde de cada consell. Sin textos.
  2. **Gente y coches**, en cada fotograma: residentes que caminan, coches y protagonistas.
  3. **Rótulos** (`pintarRotulos`, otro canvas cacheado y transparente, con la misma clave que la capa fija): nombres de las plazas (desde zoom 4,5), nombres de las calles (desde zoom 6) y número de cada consell, con halo para leerse sobre la gente. Las calles se nombran por importancia: trunk, primary y secondary, y las peatonales solo de cerca (desde zoom 9). Los nombres no se pisan (separación de 180 × 28 px en pantalla), y como mucho se escriben 12 calles y 8 plazas. Son estimaciones de diseño, no medidas (`src/lib/rotulos.ts`).
  4. **Avisos y señales**, en cada fotograma: círculo «!» de la situación abierta, flechas de desplazamiento, foco con su etiqueta, nombres de los protagonistas (al acercarse o bajo el puntero) y la persona señalada o seguida.
- **Calles con anchura real.** Cada tipo de vía tiene una anchura en metros (`ANCHO_CALLE` en `peatones.ts`): trunk 24, primary 20, secondary 16, tertiary 12, unclassified 9, residential 9, living_street 7 y pedestrian 10. Sin dato, 9. Al acercarse se dibujan con esa anchura. Al alejarse, cada tipo tiene un grosor mínimo en píxeles (`GROSOR`: de 1,1 px en residential a 3,2 px en trunk) para que se vea la red.
- **Teselas.** Las calles se reparten en una rejilla de 8 × 6 (`TESELAS_X`, `TESELAS_Y`), con un `Path2D` por tipo de vía en cada tesela. Solo se trazan las que se ven.
- **Consells.** El relleno es el color del indicador (ver [arte-y-sonido.md](arte-y-sonido.md), sección 3). El borde es el color propio del consell (`COLOR_CONSELL`): 4 px si está elegido, 3,2 px bajo el puntero y 1,8 px en el resto.
- **Parques y río** se colorean con las paletas de [arte-y-sonido.md](arte-y-sonido.md), sección 3.

### 3.3 Zoom, arrastre y encuadre

- **Zoom** de 1× a 14× (`scaleExtent([1, 14])`): rueda, pellizco o arrastrar. El doble clic no hace zoom (`dblclick.zoom` se desactiva).
- **Botones «+» y «−»** (arriba a la derecha, `Acercar` y `Alejar`) multiplican o dividen por 1,6.
- **Botones de desplazamiento**: cuatro flechas debajo de los de zoom, con su `aria-label`. Mueven el mapa con `translateBy` de d3-zoom.
- **Volver a ver toda la ciudad**: pulsar «Volver a toda Lleida» en la tarjeta «Tu ciudad», o pulsar el consell otra vez en el mapa.
- **Encuadre de un consell**: al elegirlo, el mapa se acerca hasta 8× y centra la caja del consell. Lo anima en 450 ms con una curva hecha a mano (sin `d3-transition`). L'Horta (Z13) no tiene encuadre propio: vuelve a la vista de la ciudad.

### 3.4 Franjas, reloj y velocidad

- **Franjas** (botones con `aria-pressed`): Mañana, Tarde (por defecto), Noche y Madrugada. En móvil van en una rejilla de cuatro columnas, todas a la vista, y el reloj y la pausa en su propia fila.
- **Reloj** (`Clock`, «hh:mm») en la barra de franjas. Empieza en la hora de la franja (`HORA_FRANJA`: 9:00, 17:00, 22:00 y 3:00) y avanza con la simulación.
- **Velocidad fija de 5×** (`VELOCIDAD = 5`). No se puede cambiar. Así la gente se mueve a un ritmo visible sin parecer acelerada.
- **Pausa.** Botón junto al reloj; su etiqueta dice lo que hará: «Pausar la animación del mapa» o «Reanudar la animación del mapa». En pausa no avanzan personas ni coches, y el reloj se queda parado; la hora sigue visible. Con `prefers-reduced-motion` el mapa empieza en pausa.
- **Qué rehace el mundo.** Cambiar de franja crea otras personas anónimas (`crearGente(grafo, franja, 11)`) y un mundo nuevo para los protagonistas (`crearMundo`, con semilla `turno × 7 + 3`). Cambiar de semana rehace el mundo de los protagonistas, pero no las personas anónimas. El ánimo no rehace nada: `actualizarAnimos` solo ajusta la velocidad base de cada persona.
- **Memoria entre modos.** Los mundos se guardan fuera del componente (`MUNDO_GUARDADO`, `GENTE_GUARDADA`). Cambiar de modo no los reinicia.
- De noche y de madrugada, el mapa usa la paleta «noche» y los coches llevan faros.

### 3.5 Los 40 protagonistas en la calle

Los protagonistas (`docs/datos/vecinos.json`) salen a la calle en `crearMundo` (`peatones.ts`):

- **Quién sale.** Un protagonista sale si tiene rutina en la franja y su zona tiene nodos en el grafo. De mañana y de tarde salen todos. De noche sale dos de cada tres, y de madrugada uno de cada cinco (`Math.floor`), elegidos al azar con el generador del mundo.
- **Velocidad** según el perfil (`rangoVelocidad`): bici (P7) de 4,0 a 5,0 m/s; personas mayores (P5 o 70 años o más) de 0,75 a 1,0; niños (P10) de 1,0 a 1,2, y corren a 2,2 m/s un 10 % del tiempo; jóvenes (P2 y P13) de 1,3 a 1,5; repartidores (P12) de 1,5 a 1,7; el resto de 1,2 a 1,4. Tope de 2,3 m/s, salvo la bici. El ánimo ajusta el paso entre ×0,92 y ×1,08 (`factorAnimo`).
- **Destinos.** Cada persona elige, dentro de su zona, una plaza (peso 3), un parque (peso 2) o un nodo de calle (peso 1). La ruta es el camino más corto por A* sin autovías (`sinTrunk`), de como mucho 1.500 m. Prueba hasta cinco destinos.
- **De noche**, quien tiene perfil P4, P5, P6 o P10 evita las zonas con `seguridad_noche` por debajo de 40 (`PERFILES_EVITAN_NOCHE`, `SEGURIDAD_NOCHE_MIN`).
- **Acera.** En una calle con coches, la persona camina por la acera, entre 0,4 y 2,5 m del borde. En una calle peatonal va por todo el ancho. Cruza la calzada con probabilidad 0,12 por cada 100 m (`PROB_CRUCE_POR_M`), salvo la bici.
- **Paradas.** Micro-paradas de 2 a 8 s (1,5 % por segundo andando, y 0,4 veces eso si `limpieza` está por debajo de 35). Al llegar a una calle, para entre 5 y 30 s. En una plaza o parque pasea alrededor del centro (8 a 25 m en plazas, 15 a 40 m en parques) durante 60 a 300 s en plazas o 120 a 600 s en parques, con pausas de 5 a 40 s.
- **Separación.** Dos personas a pie a menos de 1,6 m se apartan (`SEPARACION_PERSONAS`).
- **Grupos.** Familias y amistades (relaciones `familia` o `amistad`) van juntas. El seguidor va 1 m detrás del líder y 1,2 m hacia el centro de la calle.
- **Ruido de noche.** P1 y P5 se quedan la mitad de tiempo al parar en una calle con `ruido` por encima de 65.

Al pasar el ratón por un protagonista, se ve su nombre, su perfil, su ánimo y, si lo tiene, el motivo de lo que hace. Pulsarlo abre su ficha.

### 3.6 Coches

- **Hasta 14 coches** (`coches: 14` en `MapaVivo`). Cada coche tiene un conductor, que es un protagonista. Quien va en grupo no conduce, porque sus compañeros irían andando a su lado.
- **Quién conduce.** Siempre P17 (conductores) y P12 (repartidores, en furgoneta). Nunca P5, P7, P8 ni P10. Los demás, si tienen entre 25 y 70 años y su rutina de la franja está fuera de su consell de casa, con probabilidad 0,3 (`PROB_CONDUCIR`). De noche sale la mitad de los que quieren conducir, y de madrugada una décima parte (`FACTOR_CONDUCTORES`).
- **Al empezar**, el 40 % de los coches (`PROB_APARCADO_AL_INICIO`) están aparcados y su conductor va a pie.
- **Velocidad.** De 8,3 a 13,9 m/s en trunk, primary y secondary; de 5,5 a 8,3 m/s en el resto (`VEL_COCHE`, `VEL_COCHE_LENTO`). Frenan al girar más de 45° a menos de 5 m del giro, sin bajar de 5 m/s.
- **Rutas.** Del nodo de carretera más cercano a su casa a un nodo de carretera de su zona de rutina, con un máximo de 4.000 m.
- **Al llegar**, aparcan en el carril derecho y el conductor sigue a pie.
- **Furgoneta (P12).** Hace de 3 a 5 paradas (`PARADAS_REPARTO`) de 30 a 90 s. El repartidor camina de 10 a 20 m y vuelve a la furgoneta.
- **Dibujo.** Un rectángulo a escala real: 4,4 × 1,85 m, o 5,6 × 2,1 m la furgoneta, con un mínimo visible. Su color es el del consell de casa del conductor. La cabeza del conductor, si va en marcha, tiene el color de su ánimo. Un coche aparcado se ve al 55 % de opacidad.

Al pasar el ratón: «Coche de [conductor]», con «Conduciendo» o «Aparcado: ha seguido a pie». Pulsar abre la ficha del conductor.

### 3.7 Foco y corrillo

- **Foco.** La situación abierta marca el punto donde se junta la gente: la plaza de la zona más cercana al centro de la zona (`puntoFoco`). Si la zona no tiene plazas, el nodo central de la zona. Lo que se dibuja:
  - Un círculo rojo que late, con el texto «! [título] · [plaza]».
  - En el consell de la situación, un círculo rojo con «!» por encima del centro.
  - Tras decidir, el círculo y el texto pasan a verde, sin «!». El círculo del consell desaparece porque la situación ya está cerrada.
- **Corrillo.** Van al foco los protagonistas que salen en la franja con un perfil de la situación en ese consell, y hasta cuatro de consells vecinos con ese perfil (`FOCO_VECINOS_EXTRA`). Allí pasean despacio (0,15 a 0,3 m/s) a 6–12 m del punto, durante 240 a 600 s, con pausas de 30 a 90 s. Al acabar, con probabilidad 0,7 (`PROB_VOLVER_FOCO`), vuelven al foco en su siguiente ruta.
- **Cambio de situación.** Nadie se teletransporta. Quien deja el foco vuelve a su rutina, y quien acude al foco camina hacia él desde donde está. Cada persona sale hacia el nodo más cercano y toma la ruta nueva al llegar (`redirigir`, modo `transito`).

### 3.8 Reacción de la calle

Tras decidir, la calle reacciona. La reacción tiene dos fases en el tiempo del mundo: 900 s simulados con efecto completo (`VENTANA_REACCION`), y después 900 s en los que baja a cero (`DILUCION_REACCION`). A 5× eso son 3 minutos reales de efecto completo y otros 3 de desvanecimiento. Dura mientras el resultado esté en pantalla, hasta que se pasa de semana.

| Tipo de medida | Qué pasa en la calle |
| --- | --- |
| Sanción | El corrillo se dispersa. Quien sale perjudicado en su perfil se va, algo más rápido (×1,2), hacia el consell vecino con más convivencia que tenga red de calles. Quien no sale perjudicado se queda la mitad de tiempo en el corrillo |
| Mediación, participación o educación | El corrillo se vuelve mixto («Hablando en la mediación»). Se unen de dos a cuatro protagonistas de otros perfiles de la zona. El grupo mixto se queda 1,5 veces más |
| Obra (infraestructura) | Hasta tres personas de la zona van a estrenar la mejora («Estrenan la mejora»). Las plazas de la zona pesan hasta 1,8 veces más como destino, y quien está en una plaza o parque de la zona se queda 1,5 veces más |
| No intervenir | Quien sale perjudicado y estaba a menos de 150 m del foco cambia de destino («Evitan la plaza»). Mientras dura, los perjudicados de la zona no eligen destinos a menos de 150 m del foco |
| Comunicación o mixta | Una persona de otro perfil de la zona se une al corrillo, que se queda 1,2 veces más |

En la sanción, el motivo que sale al pasar el ratón nombra el destino. Ver la sección 10 sobre qué nombre aparece.

### 3.9 Desplazamientos

Cuando el motor registra un desplazamiento (ver [motor.md](motor.md), 6.3 y 8.3), el mapa dibuja una **flecha roja discontinua**, curva y con punta, del consell de origen al de destino. Va de centroide a centroide (`CENTROIDES` de `vecindad.json`). Se ve la semana en que ocurre y las seis siguientes. Sus rayas se mueven.

Mientras la flecha está vigente, dos o tres jóvenes (perfiles P2 y P13) del consell de origen que van por su cuenta pasan a una plaza del de destino, con el motivo «Ahora quedan en [consell]». Esto se recalcula cada vez que cambia el contexto de la calle.

### 3.10 «Qué pasa en la calle ahora»

Bajo el mapa, una lista que se recalcula cada 2 segundos (`resumenCalle`, en `peatones.ts`). Solo se vuelve a pintar si cambia el texto. Genera hasta seis frases, pero el mapa muestra las tres primeras. El encabezado aparece solo si hay más de una.

| Tipo | Icono | Cuándo |
| --- | --- | --- |
| `reune` | `Users` | Hay un corrillo en el foco, o un grupo mixto tras una mediación |
| `dispersa` | `ArrowUpRight` | Hay gente que se va a otro consell tras una sanción |
| `evita` | `Ban` | Hay gente que evita la plaza del foco, o un consell de noche, con su seguridad |
| `usa` | `Sparkles` | Hay gente que estrena la mejora |
| `tranquilo` | `Smile` | No pasa nada de lo anterior: «Calma en la calle» |

- **Nombres.** Hasta dos personas se nombran por su primer nombre. Con más de dos, y todas con nombre, dice «[nombre] y N más». Si no, dice cuántas son y de qué perfil (`PLURAL_PERFIL`).
- Cada frase es un botón: pulsarla elige el consell que indica.

### 3.11 Pasar el ratón y pulsar

El mapa busca lo que hay bajo el puntero, por este orden, con un radio de 9 px de pantalla:

| Qué | Al pasar el ratón | Al pulsar |
| --- | --- | --- |
| Protagonista | Nombre, perfil, ánimo y, si lo tiene, el motivo | Abre su ficha |
| Coche | «Coche de [conductor]» y si conduce o está aparcado | Abre la ficha del conductor |
| Residente que camina | Nombre y edad, perfil, consell de casa, qué hace (Caminando, Paseando por una calle peatonal o «Se ha parado un momento») y ánimo | Abre su ficha y el mapa lo sigue |
| Consell | Nombre, valor del indicador elegido y «Hay una situación abierta», si la hay | Lo elige, o vuelve a la ciudad si ya estaba elegido |

- **Zoom 2 (`ZOOM_GENTE`).** Con la ciudad entera a la vista, el clic elige consell, para que la multitud no lo tape. Solo a partir de zoom 2 se puede pulsar a un residente que camina. Los protagonistas se pueden pulsar siempre.
- **Nombres en el mapa.** Los nombres de los protagonistas aparecen al pasar el ratón o a partir de zoom 5. El residente seguido muestra su nombre.
- **Seguir a una persona.** La persona seguida tiene un anillo rojo. El mapa se deja de seguir al cerrar su ficha o al cambiar de franja.

### 3.12 Pie y leyenda

- Leyenda de colores de las personas (a gusto, regular, mal) abajo a la izquierda, y el control de zoom.
- Pie: «© OpenStreetMap contributors · límites aproximados».
- En adulto, el selector del mapa ofrece los nueve indicadores de `CAPAS`, incluidos seguridad de día y uso del espacio.
- Hay además una lista «Consells de Lleida» con un botón por consell y su valor, para elegir sin puntero. Está oculta (`sr-only`) hasta que uno de sus botones recibe el foco: entonces se ve sobre el mapa, arriba a la izquierda.

### 3.13 Cuánta gente hay

Son estimaciones de diseño, no datos medidos.

| | Mañana | Tarde | Noche | Madrugada |
| --- | ---: | ---: | ---: | ---: |
| Residentes que caminan (`CANTIDAD`) | 1.000 | 1.200 | 450 | 90 |
| Protagonistas que salen | Todos | Todos | Dos de cada tres | Uno de cada cinco |
| Coches | Hasta 14 | Hasta 14 | Hasta 14, la mitad de quienes quieren conducir | Hasta 14, una décima parte |

- **Residentes que caminan** (`src/lib/transeuntes.ts`) aparecen en proporción a los metros de calle de vivienda de cada consell (`PESO_APARICION`, en la tabla de [README del mapa](../datos/mapa/README.md)). Fuera de los consells no aparece nadie.
- **Perfiles por franja** (`MEZCLA_PERFILES`). De madrugada no hay niños.
- **Cómo caminan.** De esquina en esquina, eligiendo la siguiente calle al azar con preferencia por las peatonales y las residenciales (`PREFERENCIA`). Nunca por autovías. A 0,9–1,6 m/s (un 10 % más de madrugada). Con un paso irregular como el de los protagonistas, y una parada de 3 a 28 s en algunas esquinas (`PROB_PARADA`).
- **Quiénes son.** Cada persona anónima es un residente (sección 4.1) del consell por el que pasa. Un residente camina como mucho una vez por franja. Si no hay libres en su consell, se toma otro. Si se acaban, se repite.
- **Color.** Según el ánimo de su residente.

## 4. Población y listas

### 4.1 Protagonistas y residentes

- **Los 40 protagonistas** (`docs/datos/vecinos.json`) tienen historia escrita a mano, voz y relaciones. Ocho son de la demo (`demo: true`). Pueden conversar con la IA desde su ficha, en modo adulto.
- **Los 1.200 residentes** los genera `src/motor/poblacion.ts` con la semilla 2026, siempre la misma (`RESIDENTES = 1200`). Sus fichas las hace `generarHabitante` (`src/motor/habitantes.ts`):
  - Nombre: combinación de `docs/datos/nombres.json`, con nombre y apellido del mismo grupo de origen.
  - Edad: un tramo por perfil (`EDAD`), que es una estimación de diseño.
  - Pronombres: él o ella, al azar.
  - Ocho rasgos de personalidad (`rasgos.json`), entre 5 y 95, sin relación con el perfil.
  - Necesidades importantes: la media de los protagonistas de su perfil, con un ±30 % de variación.
  - Preocupación y valores: frases de su perfil en `perfiles.json`.
  - Rutina de cuatro franjas. De mañana y de tarde, un 30 % sale a un consell vecino.
  - Historia: una frase con la edad, el barrio y sus dos rasgos más marcados.
- **Reparto por consell**: los pesos de `docs/datos/mapa/poblacion.json` (metros de calle de vivienda). L'Horta no tiene pesos, así que no tiene residentes. La mezcla de perfiles es `MEZCLA_RESIDENTES`, una estimación de diseño.
- **Estado de cada residente**: necesidades y ánimo con `necesidadesObjetivo` y `animoBase` (`src/motor/vecinos.ts`), más la memoria de las decisiones de los protagonistas de su perfil. Los de su mismo consell cuentan el doble (`memoriaDePerfil`).
- **Cuándo se recalcula.** `src/estado/poblacion.ts` lo recalcula en trozos de 150 personas, con una tarea entre trozo y trozo, después de cada cambio de estado. La primera vez, 300 ms después de cargar. La variación semanal (`ultimoCambio`) se toma frente al cálculo de la semana anterior.
- **Consultas.** `usePoblacion()` da los residentes y su estado. `residentesDeZona(zona)` da los índices de los que viven en un consell o pasan por él en su rutina.

Los residentes no tienen chat ni pensamiento de la IA. Su ficha, como la de los protagonistas, sí muestra necesidades, preocupación, personalidad y rutina.

### 4.2 Vecinos: la lista

`ListaVecinos` (`Vecinos.tsx`) reúne a los protagonistas y a los residentes de la selección. Con la ciudad entera son **1.240** (40 + 1.200).

- **Orden fijo**: peor ánimo primero.
- **Filtros**: buscador por nombre o por nombre de perfil, y un selector de perfil. La búsqueda se aplica con `useDeferredValue` y cada fila usa `content-visibility`, para que teclear no se trabe con 1.240 filas.
- **Páginas de 60** (`PAGINA`). El botón «Ver N más (M por ver)» añade la siguiente.
- **Contador**: «X de Y», según los filtros.
- Cada fila muestra el avatar con la inicial (color del consell de casa), la cara de ánimo, el nombre, el perfil y la variación.
- Pulsar un protagonista abre su ficha. Pulsar un residente abre su ficha generada. Pulsar la misma fila la cierra.

### 4.3 Ficha de vecino (`FichaVecino`)

Está en `Vecinos.tsx`, como un `<dialog>` abierto con `showModal()`: es modal de verdad, el resto de la página queda inerte, y Esc lo cierra el navegador. En escritorio es un panel lateral de 440 px a la derecha (desde 768 px, `md`); en móvil, una hoja que sube desde abajo y ocupa hasta el 88 % de la altura. Solo se monta mientras hay alguien elegido. Al abrir, el foco va al nombre; al cerrar, vuelve a quien la abrió. Un clic en el fondo la cierra.

- **Cabecera**: avatar, nombre y edad, perfil y pronombres, y el consell de casa (pulsarlo elige ese consell). El botón de cierre («Cerrar ficha») tiene un icono de cruz.
- **Estado de ánimo**: etiqueta, valor, variación de la semana y un minigráfico con su historia de ánimo. Los residentes no tienen historia, así que no lo muestran.
- **Lo que piensa**: su última frase, de la IA o sin conexión. Los pensamientos se generan cada semana para los diez primeros protagonistas de la selección (`visibles`). Un residente no tiene pensamiento: lo dice la ficha.
- **Necesidades**: seis barras (descanso, seguridad, vida social, moverse, entorno y pertenencia).
- **Le preocupa**: su preocupación.
- **Personalidad, rutina y relaciones** (desplegable): historia, los ocho rasgos en barras, la rutina por franja con su lugar y su consell, las relaciones (cada una abre la ficha de esa persona, las de tensión en rojo) y su forma de hablar.
- **Hablar con** (solo protagonistas y solo en modo adulto): tres preguntas sugeridas, un campo de texto y el botón «Enviar». Si el campo está vacío, «Enviar» avisa y no envía. Cada vecino tiene su propio hilo. Si la IA lo ha devuelto, debajo de cada respuesta sale «Su ánimo va mejor», «sigue igual» o «va peor».
- **Cierre**: el botón de cierre, un clic en el fondo oscuro o Esc.

## 5. Visita guiada

### 5.1 Cómo se abre

- Con el botón **Visita guiada** de la cabecera.
- Con `?demo=1` en la dirección: se abre al cargar.

Son 13 pasos, en `VisitaGuiada.tsx`. El guion es `docs/datos/demo.json`:

- Partida de semilla 2026 (`DATOS.demo.semilla`).
- Botellón de la situación S116 en Z02: se elige la sanción (C) y, en la mediación, la opción B.
- Segunda situación S300 en Z01: se elige la mediación (C).
- Infantil: K01, con la opción A.

| # | Id | Pieza que resalta (`data-demo`) | Qué pasa |
| ---: | --- | --- | --- |
| 1 | `bienvenida` | Ninguna | Prepara la partida de demo: modo adulto, semilla 2026, sin consell ni vecino y pestaña «El barrio» |
| 2 | `mapa` | `mapa` | Presenta el mapa |
| 3 | `situacion` | `situacion` | Fuerza la situación S116 en Z02 |
| 4 | `opciones` | `opciones` | Explica cómo se leen las opciones |
| 5 | `sancion` | `opcion-C` | Espera a que el visitante elija la sanción, o lo hace «Hazlo por mí» |
| 6 | `dispersion` | `mapa` | Fuerza el desplazamiento desde Z02 (si no lo hay ya) y muestra la flecha |
| 7 | `resultado` | `resultado` | Explica el resultado y las reacciones |
| 8 | `mediacion` | `opcion-B` | Pasa de semana, fuerza S300 en Z01 y espera la elección («Hazlo por mí» la hace) |
| 9 | `calle` | `calle` | Explica «Qué pasa en la calle» |
| 10 | `informe` | `informe` | Abre la pestaña Crónica y pide el informe |
| 11 | `infantil` | `infantil-opciones` | Cambia a infantil, fuerza K01 y espera la elección |
| 12 | `sienten` | `infantil-sienten` | Explica «¿Cómo se sienten?» |
| 13 | `fin` | Ninguna | Cierra. «Jugar libremente» vuelve a adulto o empieza una partida nueva con semilla 2026 |

### 5.2 Cómo funciona por dentro

**Estado.** La visita es el número de paso (`demo`) en el store. `irDemo(n)` lo cambia, y `null` cierra la visita. `VisitaGuiada.tsx` no tiene estado propio.

**Cada paso** tiene: `objetivo` (el valor de `data-demo` que resalta), `alEntrar` (la preparación), `accion` (el botón «Hazlo por mí»), `bloqueaSiguiente` y `esperaResultado`.

**Preparación.** Al entrar en un paso, la preparación se ejecuta después de pintar la tarjeta nueva: primero un `requestAnimationFrame` y luego un `setTimeout` de 0 ms. Se marca como hecha al ejecutarse, así que si el efecto se cancela, se vuelve a programar. Las preparaciones cambian el store con `setState` y, en el caso de `conEstado`, con un único cambio.

**Pasos que esperan.** En los pasos 5, 8 y 11, `bloqueaSiguiente` desactiva el botón «Siguiente» hasta que el visitante decide (la opción resaltada o «Hazlo por mí»). Cuando llega el resultado de la situación esperada (`esperaResultado`), la visita avanza sola a los 900 ms.

**Bucle de posicionamiento (`Recorrido.tsx`).** Un bucle de `requestAnimationFrame` coloca el recuadro y la tarjeta:

1. Busca la pieza con `querySelector('[data-demo="…"]')`. Si no aparece en 1,5 s, sigue sin ella y el velo oscurece toda la pantalla.
2. La encuadra una vez por paso con `scrollIntoView` centrado. En móvil, si su centro cae fuera de la mitad superior de la pantalla, la sube al 30 % desde arriba.
3. Mide la pieza con `getBoundingClientRect` y da al recuadro 8 px de margen.
4. Coloca la tarjeta (`colocarTarjeta`): a la derecha de la pieza; si no cabe, a la izquierda; si no, debajo o encima, según el espacio que quede. Tiene 380 px de ancho y 16 px de margen con los bordes de la ventana.
5. Escribe la posición con `transform` y el tamaño en el DOM, sin re-renderizar.
6. Se duerme tras 45 fotogramas sin cambios. Lo despiertan el scroll (en fase de captura), el cambio de tamaño, un `ResizeObserver` sobre el cuerpo y la tarjeta, y un `MutationObserver` sobre el cuerpo.

El recuadro se dibuja con un borde de 3 px en `--acento` y una sombra de `100vmax` que oscurece el resto. Sin pieza, hay un velo entero.

**Viaje.** Al cambiar de paso, el recuadro y la tarjeta van de la posición anterior a la nueva en 320 ms, con una curva cúbica de salida (`suave`). El avance cuenta como mucho 20 ms por fotograma, así que si un fotograma tarda, no hay salto. Con `prefers-reduced-motion`, el viaje no existe.

**Móvil.** La tarjeta es una hoja desde abajo de hasta el 52 % de la altura, sin posición calculada.

**Teclado.** → o Enter (si el foco no está en un botón) pasa de paso, salvo que el paso esté bloqueado. ← vuelve. Esc sale. Con el foco en un campo, las teclas son del campo.

**Foco.** El título del paso recibe el foco en el siguiente fotograma, sin desplazar la página (para lectores de pantalla). La barra de progreso es un `role="progressbar"`.

**Restos.** Ninguno. La visita no usa `localStorage`, y la introducción de cuatro pasos ya no existe.

## 6. Iconos y piezas comunes

**Iconos** (`src/componentes/iconos.tsx`):

- Todos son de Lucide. Se importan por nombre y no hay emojis.
- `ICONOS_DATOS` es la lista de iconos que pueden venir de los datos, por nombre (por ejemplo, `Handshake` en `situaciones-infantiles.json`). Si un nombre nuevo sale en los datos, hay que añadirlo también aquí: `docs/datos/validar.py` lo comprueba. Un nombre desconocido muestra `CircleHelp`.
- `CaraAnimo` pone una cara de seis niveles según el ánimo: `Angry` (menos de 20), `Frown` (menos de 40), `Annoyed` (menos de 55), `Meh` (menos de 75), `Smile` (menos de 90) y `Laugh` (90 o más). El color lo da `colorAnimo`: rojo por debajo de 35, ámbar por debajo de 55 y verde en el resto.
- `ICONO_INDICADOR` tiene un icono por indicador, y `IconoIndicador` lo pinta.

Ver [arte-y-sonido.md](arte-y-sonido.md), sección 5, para la lista completa.

**Piezas** (`src/componentes/ui.tsx`):

- `Tarjeta`: título, icono, acciones y un borde superior de 4 px del color que se le pase.
- `Chip`: tonos `bien`, `mal`, `neutro` e `info`. Los de `bien` y `mal` llevan icono (check o cruz) y un «(favorable)» o «(desfavorable)» para lectores: el color no es lo único.
- `Pastilla`: etiqueta redondeada para zonas, series y opciones. Con `color` lleva un punto; con `relleno`, el fondo del consell y texto blanco.
- `Tecla`: un atajo de teclado en una caja pequeña. Solo se ve desde `sm`. Lo usan las opciones (1 a 9) y el botón de pasar de semana (N).
- `Barra`: un `role="meter"` con su valor de 0 a 100 y su etiqueta. Se anima con `transform` (no con `width`).
- `Sparkline`: minigráfico de línea en SVG.
- `Delta`: flecha y número. Con `invertido`, el delta negativo es el bueno (ruido). Para lectores, la frase completa («sube 3, mejora»).
- `OrigenTexto`: etiqueta «Escrito por IA (Claude)» o «Texto automático sin conexión», según la última traza de ese tipo.
- `Esqueleto`: líneas que parpadean mientras llega un dato.
- `Vacio`: icono y texto cuando no hay nada que mostrar.

Los colores de consell con texto o fondo (`.texto-consell`, `.fondo-consell`) y las clases de botón (`.boton`, `.boton-primario`, `.boton-secundario`) están en `globals.css`, en `@layer components`. Ver [arte-y-sonido.md](arte-y-sonido.md), sección 2.

## 7. Accesibilidad y teclado

**Atajos** (en `page.tsx`). No actúan mientras se escribe en un campo, con Ctrl, Alt o Meta, con un diálogo abierto (la ficha, la visita), con la partida terminada ni con el interruptor «Atajos de teclado» apagado (Ajustes). Ese interruptor está activado por defecto y se guarda en `localStorage`.

| Tecla | Dónde | Qué hace |
| --- | --- | --- |
| 1–9 | En cualquier parte | Elige la opción de la situación abierta. En infantil, 1 a 3. Las opciones no disponibles no se eligen |
| N | En cualquier parte, sin situación abierta | Pasa de semana |
| ← → | Con el foco en la tarjeta «Tu ciudad» | Cambia de consell |
| Esc | Con el foco en la tarjeta «Tu ciudad» | Vuelve a toda Lleida |
| Esc | Con la ficha de vecino abierta | Cierra la ficha |
| → o Enter, ← y Esc | En la visita guiada | Siguiente, anterior y salir |

**Lo que ya está hecho:**

- **Foco visible**: contorno de 3 px en `--foco` (`#8a5d00` en claro y `#e8b04a` en oscuro), con un halo de papel. No cambia la forma del elemento (`globals.css`). Los elementos con `tabindex="-1"` no lo muestran.
- **Estados de los controles**: `aria-pressed` en los filtros, en los indicadores, en las franjas y en el selector de modo (un grupo de dos botones). Las pestañas de Explora son `role="tab"` con `aria-selected` y `aria-controls`, con las flechas, Inicio y Fin (sección 1.5). Las opciones no disponibles usan `aria-disabled` y su motivo se lee.
- **Barras**: `role="meter"` con valor, mínimo, máximo y etiqueta.
- **Directo**: una sola región para la partida (`anuncio`, sr-only en `page.tsx`), con frases cortas: «Semana N: título en consell», «Decisión aplicada» y «Crónica publicada». Los avisos tienen su propia región, y los de error llevan `role="alert"`. El valor de «Tu ciudad» también se anuncia (`aria-live="polite"`). La crónica no tiene región propia: se anuncia una vez.
- **Gráficas**: `role="img"` con su resumen, y una tabla oculta (`sr-only`) con los mismos valores semana a semana.
- **Mapa**: el canvas es `role="img"` con un `aria-label`. Dice cuántos vecinos hay, qué indicador colorea el mapa y cómo elegir un consell. Las frases de «Qué pasa en la calle» son botones, y hay una lista oculta de consells con botones (sección 3.12).
- **Consell elegido**: «Tu ciudad» es un grupo con «Consell anterior», «Consell siguiente» y, con un consell elegido, «Volver a toda Lleida».
- **Movimiento**: el movimiento reducido (ajuste «Reducido», o «Sistema» con `prefers-reduced-motion`) apaga las animaciones y transiciones de la página (`globals.css`), las transiciones entre vistas y el viaje de la visita guiada. En el mapa empieza en pausa: sin latidos ni rayas en movimiento.
- **Color y texto**: tema Sistema, Claro u Oscuro y texto grande en Ajustes (sección 1.9).

**Lo que falta** (ver también [arte-y-sonido.md](arte-y-sonido.md) y la sección 11):

- El mapa no se navega con el teclado: solo hay una lista oculta de consells y los botones de zoom y desplazamiento.
- Con movimiento reducido, el mapa empieza en pausa, pero al reanudar el reloj las personas y los coches siguen andando. Ver las secciones 10 y 11.
- Los tooltips solo responden al puntero.
- El contraste de los colores de consell y del texto está calculado con la fórmula WCAG en `src/lib/consells.ts` (con tests). El zoom al 200 % y el lector de pantalla completo, sin comprobar.

## 8. Rendimiento

Cada optimización está en el código. Los números son de la ejecución del 29/11/2026 en el equipo de desarrollo, con `npx tsx`. No son garantías para otro equipo.

### 8.1 Carga del mapa

- **El grafo de calles** (`crearGrafo`) no se construye al cargar el módulo. Se construye en una tarea aparte, después del primer pintado (`requestAnimationFrame` y `setTimeout`). Las calles se ven enseguida; las personas, un instante después.
- **Las proyecciones** de nodos se calculan una vez (`nodosBase`), y los lugares (plazas y parques por consell) también (`cacheLugares`).
- **Los trazados** de consells, parques y río se crean una vez (`Path2D`). Las calles, en teselas (8 × 6).
- **El mundo** de los protagonistas se crea en una tarea aparte cuando ya hay uno. La primera vez, se crea en el montaje.

Medido con `scripts/medir-grafo.ts` (4 pasadas): `crearGrafo` tarda entre 19 y 44 ms, sobre 5.528 nodos.

### 8.2 Dibujo

- **Capa fija y capa de rótulos cacheadas.** El fondo, los consells, los parques, las calles y el río, por un lado, y los nombres y números, por otro, se pintan en dos canvas que viven fuera del componente (`LIENZOS.fija` y `LIENZOS.rotulos`); en cada fotograma solo se copian. Se repinta si cambian el tamaño, el tema, el indicador, la zona elegida, el estado de los consells, la noche o el consell bajo el puntero (`distinta`).
- **Mientras el mapa se mueve**, la capa fija no se repinta: se reutiliza escalada. Se repinta nítida al parar (140 ms quieto), o antes si la imagen ya está estirada más de 1,6 veces.
- **Ciudad entera.** Al alejarse, lo que la capa reutilizada no cubre se rellena con una capa de la ciudad entera (`LIENZOS.general`), preparada en `requestIdleCallback` (con un plazo de 2 s y, si no existe, un `setTimeout` de 400 ms).
- **Solo lo visible.** Se trazan las teselas que se ven y solo las personas dentro de la pantalla.
- **Tres trazados para las personas anónimas**, uno por color de ánimo, en vez de uno por persona.
- **Un bucle de dibujo persistente.** Se crea una sola vez y lee el último estado de React desde una ref (`vivo`). No se reinicia con cada cambio del juego.
- **Tamaño del lienzo** con `ResizeObserver`. No se lee `getBoundingClientRect` en cada fotograma, porque fuerza el cálculo de la disposición.
- **Puntero.** `pointermove` usa `offsetX` y `offsetY`. El consell bajo el puntero se decide con `isPointInPath` sobre los trazados que ya existen (no con `geoContains`), y se procesa como mucho un movimiento por fotograma.
- **Tema** leído al empezar y al cambiar el esquema del sistema. No se lee en cada fotograma.
- **Bucle parado** cuando el mapa no está en pantalla (`IntersectionObserver`) o la pestaña está oculta (`visibilitychange`).
- **Medición.** En desarrollo, el mapa guarda el tiempo medio de dibujo de 60 fotogramas en `window.__mapaMs`.

### 8.3 Estado y re-renderizados

- **Suscripciones mínimas.** `page.tsx` solo se suscribe al modo, al anuncio y a si la partida ha terminado. Los atajos leen el estado al pulsar (`getState`), sin suscribirse. `Cabecera` se suscribe solo a la semana, el presupuesto y el mes.
- **Respuestas tardías.** El store lleva un contador de generación que sube al empezar una partida nueva, al cambiar de modo y al pasar de semana. Una respuesta de la IA que llega con otra generación se descarta, y no toca lo que se ve (`src/estado/partida.ts`).
- **Tareas en curso.** `cargando` muestra una sola tarea (crónica, informe, reacciones o conversación, en ese orden de prioridad). Terminar una no borra el indicador de otra que sigue en marcha.
- **Selectores con `useShallow`** en los componentes. `ResultadoDecision` e `InformeFinal` solo se suscriben a la semana, al fin de partida y a lo que muestran.
- **Reloj y globo del puntero** se escriben en el DOM directamente (`relojRef.textContent`, el estilo del globo). El componente no se re-renderiza cada minuto simulado ni con cada movimiento del puntero.
- **«Qué pasa en la calle»** se recalcula cada 2 s, y solo actualiza el estado si el texto cambia.
- **Cambios de ánimo** no rehacen las rutas: `actualizarAnimos` solo cambia la velocidad.
- **Cambios de situación** no rehacen el mundo: `actualizarContexto` reencamina a cada persona desde donde está. Medido con `scripts/medir-contexto.ts`: entre 0,2 y 2,6 ms.
- **Modo.** `cambiarModo` hace un solo cambio en el store.
- **Explora** usa `content-visibility: auto`. Fuera de pantalla no se calcula ni se pinta.

### 8.4 Cálculo de la simulación

- **Índices.** Las claves de celda son números (`claveCeldaNum`), no cadenas. El índice espacial de nodos (`indiceDe`) y la base por grafo (`baseDe`) se calculan una vez y se guardan en `WeakMap`.
- **A\*** (`rutaMasCorta`) usa una cola binaria con claves numéricas y un límite de nodos expandidos.
- **Tramos** para las personas anónimas (`tramosDe`) se calculan una vez por grafo.
- **Residentes.** `poblacion(DATOS)` se genera una vez por `Datos` (`WeakMap`). Los índices por consell se calculan una vez (`residentesDeZona`).
- **Estadísticas de residentes** se recalculan en trozos de 150 personas, con una tarea entre trozo y trozo (`src/estado/poblacion.ts`).

Medido con `scripts/medir-contexto.ts`, en el mismo equipo y el mismo día:

| Operación | Tiempo |
| --- | --- |
| `crearMundo` (primera llamada) | 48,9 ms |
| `crearMundo` (siguientes) | 9,8 a 10,1 ms |
| `actualizarContexto` | 0,2 a 2,6 ms |
| 60 pasos de simulación (un segundo simulado) | 4,5 a 9,4 ms |

### 8.5 Visita guiada

- **Preparación después de pintar**: la tarjeta nueva se ve antes de que cambie el estado de la pantalla.
- **Escritura directa**: el recuadro y la tarjeta se mueven con `transform` en cada fotograma, sin transiciones CSS ni re-renderizados.
- **Viaje limitado**: como mucho 20 ms de avance por fotograma.
- **Bucle dormido** cuando nada se mueve, y despertado por el scroll, el tamaño o los cambios del DOM.
- **Sombra de 100vmax**: con 9999 px, la capa del compositor era enorme.

## 9. Componentes

| Archivo | Qué hace |
| --- | --- |
| `src/app/page.tsx` | Portada. Modo, informe final, atajos de teclado, enlace «Saltar al juego» y la región de anuncios |
| `src/app/layout.tsx` | Raíz HTML: idioma inicial `ca-ES` (el elegido se aplica con `SCRIPT_AJUSTES` y el store), título, descripción y colores de la barra del navegador (`viewport`) |
| `src/app/error.tsx` | Error de la aplicación: «Algo ha fallado» y el botón «Reintentar» |
| `src/app/globals.css` | Tokens de color (claro y oscuro), `@theme`, capas de base y componentes, foco, transiciones entre vistas y movimiento reducido |
| `src/componentes/Cabecera.tsx` | Semana, mes, selector de modo, visita guiada, presupuesto, botón de Ajustes y menú ⋯ |
| `src/componentes/Ajustes.tsx`, `src/lib/ajustes.ts` | Panel de ajustes; guardado y aplicación de tema, texto y movimiento (sección 1.9) |
| `src/componentes/SelectorModo.tsx` | Adulto o infantil. El modo lo lee y lo guarda la partida |
| `src/componentes/PanelSituacion.tsx` | «Esta semana»: situación, opciones, resultado o semana sin situación |
| `src/componentes/ConsellActual.tsx` | «Tu ciudad»: Lleida o el consell elegido, con su valor y los botones de consell anterior y siguiente |
| `src/componentes/MapaPrincipal.tsx` | Carga `MapaVivo` en el navegador, sin SSR, dentro de `LimiteMapa` |
| `src/componentes/LimiteMapa.tsx` | Límite de error del mapa: aviso y «Reintentar el mapa» |
| `src/componentes/MapaVivo.tsx` | Mapa «Lleida, en vivo»: dibujo, zoom, clic, pasar el ratón, pausa y reloj |
| `src/componentes/Explora.tsx` | Las cinco pestañas, con roles ARIA y transiciones |
| `src/componentes/Indicadores.tsx` | Ánimo medio, los indicadores (cinco o nueve) y los choques del barrio (`ConflictosBarrio`) |
| `src/componentes/Graficos.tsx` | Ánimo por perfil (`SatisfaccionPerfiles`) y evolución (`Evolucion`) |
| `src/componentes/GraficaLineas.tsx` | Gráfica de líneas en SVG, con tooltip y tabla oculta para lectores de pantalla |
| `src/componentes/Vecinos.tsx` | Lista de vecinos (`ListaVecinos`) y ficha (`FichaVecino`, un `<dialog>`) |
| `src/componentes/Acciones.tsx` | Políticas: pestañas, búsqueda, activar y retirar, avisos |
| `src/componentes/Cronica.tsx` | La Veu del Barri, informe de la partida y uso de la IA |
| `src/componentes/VistaInfantil.tsx` | Modo infantil, en una columna, con la tarjeta de fin de año |
| `src/componentes/VisitaGuiada.tsx` | Los 13 pasos y sus preparaciones |
| `src/componentes/Recorrido.tsx` | El recuadro, la tarjeta, el viaje y el teclado de la visita |
| `src/componentes/Avisos.tsx` | Avisos flotantes de eventos, reglas, información y errores |
| `src/componentes/iconos.tsx` | Iconos de Lucide por nombre, caras de ánimo e iconos de indicador |
| `src/componentes/ui.tsx` | Tarjeta, chip, pastilla, tecla, barra, minigráfico, delta, origen del texto, esqueleto y estado vacío |
| `src/componentes/ayudas.ts` | Funciones puras de la interfaz (sin React): exportar la partida, totales de trazas y medias de ánimo |
| `src/lib/consells.ts` | Colores y nombres de consell e indicador, umbrales de calidad, contraste (`textoSobre`, `oscurecer`), `CAPAS` y `COSTE` |
| `src/lib/rotulos.ts` | Qué nombres de calle y de plaza caben en el mapa, y en qué orden |
| `src/lib/peatones.ts` | Simulación de la calle: personas, coches, foco, reacciones y desplazamientos |
| `src/lib/red-calles.ts` | Grafo de calles, búsqueda del nodo más cercano y A* |
| `src/lib/transeuntes.ts` | Personas anónimas que caminan por esquinas |
| `src/lib/caminantes.ts` | Solo reexporta los tipos `Calle` y `Punto` |
| `src/estado/partida.ts` | Estado de la interfaz (Zustand): partida, zona, pestaña, avisos pausables, visita, IA (con su generación), anuncios y atajos |
| `src/estado/poblacion.ts` | Estado de los 1.200 residentes, en trozos |
| `src/motor/poblacion.ts` | Los 1.200 residentes y su reparto por consell |
| `src/motor/habitantes.ts` | Ficha de cada residente, y sus necesidades y ánimo |

Las llamadas a la IA pasan por `src/app/api/ia/route.ts`. Ver [ia.md](ia.md).

## 10. Limitaciones actuales

- **L'Horta (Z13)** no tiene calles ni residentes. Si la situación es de L'Horta, el foco cae en el centro de la caja de calles y se rotula «Z13». No es un sitio real.
- **Nombres de consell en el mapa.** Los motivos de «Evita [consell] de noche» y «Se van a [consell] tras la sanción» salen con el id del consell (Z05) o con el nombre de una plaza de ese consell, no con el nombre del consell. `MapaVivo` no pasa `nombres` en el contexto de la calle (ver `resumenCalle` y `nombreZona` en `peatones.ts`).
- **Infantil**: la pantalla no muestra la semana ni el mes (la cabecera sí). Las opciones no llevan número visible: se eligen con 1, 2 o 3.
- **Tooltips** dependen del puntero. Con el teclado, no hay tooltips.
- **Movimiento**: con el movimiento reducido, el mapa empieza en pausa y no tiene latidos ni rayas, pero la gente sigue andando al reanudar (sección 7).
- **Móvil**: el mapa se ha mirado a 360 px en el navegador (captura, sin teléfono real). La cabecera a 360 px no se ha comprobado en el navegador.
- **Textos infantiles** no revisados por docentes.
- **IA**: la conexión real no se ha probado con una clave de la API. Ver [ia.md](ia.md).

## 11. Pendiente e ideas

Lo que el diseño original proponía y el código no hace todavía:

- **Pantalla de título** y rutas `/juego` e `/informe`: descartadas. La portada y la visita guiada hacen ese papel (ver [decisiones.md](../decisiones.md)). Las opciones de modo de IA (directa, caché o sin IA) no están en el código. El idioma sí: está en Ajustes (ver [idiomas.md](idiomas.md)).
- **Cabecera ampliada**: saldo con tendencia, atajos `T` (trazas) y `?` (ayuda). El tamaño de texto ya está en Ajustes y la pausa del mapa en el mapa (sección 3.4).
- **Flechas ▲▼** de ganancia o pérdida por perfil antes de confirmar. Hoy las opciones muestran «Ganan» y «Pierden» con el delta crudo, sin flechas.
- **Mapa**:
  - Iconos de roce y de evento sobre cada consell, y de acción activa.
  - Panel del consell al pulsarlo, con indicadores, historial, acciones y vecinos.
  - Foco en L'Horta, que hoy no tiene calles.
  - Prueba en móvil.
  - Navegación por teclado del mapa (hoy solo hay una lista oculta de consells).
  - Bocadillos con pensamientos y quejas sobre la gente, y objetos que reflejan limpieza, ruido y seguridad de noche.
- **Gráficos**: radar de los indicadores de la ciudad, comparación antes y después de cada decisión, mini-barras de la zona, decisiones por tipo en el informe y tabla alternativa.
- **Tira de eventos** en el tiempo. Hoy los eventos salen en los avisos y en el registro del motor. La línea temporal se sustituye por la gráfica de evolución (ver [decisiones.md](../decisiones.md)).
- **Informe final** con mapa final y momentos clave. Ya tiene la evolución del ánimo, «Jugar otra vez» y la descarga del JSON de la partida (menú ⋯).
- **Modo infantil**: revisión de los textos por docentes antes de usarlo con alumnado (ver [plan.md](plan.md)).
- **Accesibilidad pendiente**: navegación completa por teclado en el mapa y zoom al 200 %. El sonido está descartado (ver [decisiones.md](../decisiones.md)).
- **Estructura de componentes** más fina (`src/ui/…`). Hoy hay 22 archivos en `src/componentes`, con sus tests.
