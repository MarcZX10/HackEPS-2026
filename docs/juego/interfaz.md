# Interfaz

Estado: alineado con el código a 28/11/2026

Web de escritorio como objetivo principal (demo en pantalla o portátil). En pantallas pequeñas, las secciones se apilan en una sola columna. Next.js (App Router), Tailwind, Zustand, Recharts y PixiJS.

Hay **dos modos**, con el mismo motor: **adulto** (gestión de la ciudad, con presupuesto y políticas) e **infantil** (el barrio visto por niñas y niños). Se cambian con el selector de la cabecera.

## 1. Modo adulto: la portada

Una sola ruta (`/`, `src/app/page.tsx`). La portada enseña lo que hay que decidir esta semana y el mapa. Todo lo demás está en «Explora».

```
┌ Cabecera fija: logo · semana y mes · [Adulto | Infantil] · progreso · € presupuesto · [Siguiente semana] · ⋯ ┐
├ Guía de 3 pasos: 1 Lee lo que pasa · 2 Elige qué hacer · 3 Mira cómo reacciona la gente y pasa de semana ┤
├ Informe final (solo cuando la partida ha terminado) ┤
├──────────── Esta semana ─────────────────────┬──────────── Tu ciudad ─────────────────────┤
│ Situación abierta; tras decidir, el resultado │ Overview · Lleida (media de los 15)        │
│ (antes → después, reacciones de los vecinos)  │ pestañas de color, una por consell         │
│                                               │ Mapa de Lleida (pinta el indicador)        │
├──────────── Explora · El barrio · Vecinos · Políticas · Evolución · Crónica ──────────────┤
└ Pie: prototipo, datos ficticios y fuente de lo comprobado ┘
```

- **Esta semana** (`PanelSituacion.tsx`): con situación abierta, muestra las opciones con quién gana, quién pierde y qué cambia en el barrio. Sin situación, dice que la semana no tiene nada abierto y ofrece pasar. Tras decidir, muestra el resultado.
- **Tu ciudad**: `PestanasConsell.tsx` (Overview y una pestaña de color por consell, con el valor del indicador elegido y un punto si hay situación abierta; ← → cambia de consell cuando el foco está en las pestañas) y `MapaPrincipal.tsx`.
- **Explora** (`Explora.tsx`): cinco pestañas, una visible cada vez.
  - **El barrio:** indicadores (`Indicadores.tsx`) y ánimo por perfil (`Graficos.tsx`).
  - **Vecinos:** plaza 2D (`Plaza.tsx`) y lista de vecinos (`Vecinos.tsx`).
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

## 3. Mapa

`MapaPrincipal.tsx` es el único punto que monta el mapa, en adulto y en infantil. Hoy monta `MapaReal.tsx`, que dibuja los **15 consells de barri con límites aproximados** (OSM + Voronoi; ver [`../datos/mapa/README.md`](../datos/mapa/README.md)) y el río Segre.

**Estado: hecho.** `MapaReal.tsx` dibuja los 15 consells y el Segre con d3-geo (SVG). Al pasar el ratón o con el foco del teclado aparece un tooltip con el nombre y el valor; con un clic (o Intro/Espacio) se elige el consell y se vuelve a la media con un segundo clic. Los consells urbanos se recortan al núcleo urbano y L'Horta rodea la ciudad; el encuadre se centra en el núcleo urbano.

- **Pasar el ratón** (o el foco del teclado) muestra un aviso con el consell, el valor del indicador elegido y si hay situación abierta.
- **Pulsar un consell** lo elige; pulsarlo otra vez vuelve a la ciudad. Enter y espacio hacen lo mismo con el teclado.
- **Pinta el indicador elegido.** En adulto se elige con el selector de la tarjeta o al pulsar un indicador de «El barrio». En infantil no hay selector: pinta el indicador que esté elegido en ese momento (al empezar, convivencia).
- **Atribución:** «Límites aproximados · © OpenStreetMap contributors» bajo el mapa (licencia ODbL).
- `MapaZonas.tsx` (la cuadrícula esquemática de antes) **ya no está montado**. Queda en el código como alternativa si falla el GeoJSON.

## 4. Componentes

| Componente | Archivo | Qué hace |
| --- | --- | --- |
| Cabecera | `src/componentes/Cabecera.tsx` | Semana y mes, selector de modo, progreso del año (en pantallas grandes), € presupuesto y mantenimiento (solo adulto), botón de semana (bloqueado mientras haya una situación abierta) y menú ⋯ (partida de demo, partida aleatoria, ver introducción) |
| Selector de modo | `src/componentes/SelectorModo.tsx` | Adulto / Infantil. Se recuerda en `localStorage` |
| Introducción | `src/componentes/Intro.tsx` | Cuatro pasos la primera vez (decisiones, vecinos, mapa y «Explora», los dos modos). Se recuerda en `localStorage` |
| Guía | `src/componentes/Guia.tsx` | Tres pasos siempre visibles en adulto |
| Esta semana | `src/componentes/PanelSituacion.tsx` | Situación con opciones (ganan, pierden, barrio, coste y tipo), y tras decidir, el resultado y la reacción de cada vecino afectado |
| Pestañas de consell | `src/componentes/PestanasConsell.tsx` | Overview (media de la ciudad) y una pestaña de color por consell, con su valor y un punto si hay situación abierta |
| Mapa | `src/componentes/MapaPrincipal.tsx` → `MapaReal.tsx` | Punto único del mapa; monta el mapa real con límites aproximados, hover y selección |
| Explora | `src/componentes/Explora.tsx` | Las cinco pestañas: El barrio, Vecinos, Políticas, Evolución y Crónica |
| Indicadores | `src/componentes/Indicadores.tsx` | Ánimo medio y cinco indicadores principales (o los nueve), con tendencia, minigráfico y, en un consell, la media de la ciudad. Pulsar uno pinta ese indicador en el mapa |
| Ánimo por perfil y evolución | `src/componentes/Graficos.tsx` | Ánimo por perfil de la selección, peor arriba (seis, o todos). Evolución con Recharts y líneas activables |
| Plaza | `src/componentes/Plaza.tsx` | Plaza 2D (PixiJS) del consell elegido (Centre Històric en overview), con franjas del día, vecinos que caminan (color = ánimo) y nombre al pasar por encima. Está en «Explora › Vecinos» |
| Vecinos | `src/componentes/Vecinos.tsx` | Lista con búsqueda, filtro por perfil y orden. Ficha de vecino como panel lateral (hoja en móvil) con chat |
| Políticas | `src/componentes/Acciones.tsx` | Pestañas Activas, Del Pacte, Todas y por ámbito; búsqueda, «Solo disponibles», efectos, motivo de bloqueo y consell de destino |
| Crónica, informe y trazas | `src/componentes/Cronica.tsx` | «La Veu del Barri», informe final, registro del motor y cada llamada a la IA |
| Vista infantil | `src/componentes/VistaInfantil.tsx` | Vista del modo infantil (sección 2) |
| Avisos | `src/componentes/Avisos.tsx` | Eventos, reglas, confirmaciones y errores, que se cierran solos |
| Piezas comunes | `src/componentes/ui.tsx`, `src/lib/consells.ts` | Tarjeta, Chip, Barra (`role="meter"`), Sparkline, Delta, Tecla, Esqueleto, Vacío; colores y nombres de consell |

## 5. Accesibilidad y uso

- **Atajos** (en `page.tsx`; no actúan mientras se escribe):
  - **1–9** elige una opción de la situación abierta (en infantil, 1–3).
  - **N** pasa de semana cuando no hay situación abierta.
  - **← →** cambia de consell cuando el foco está en las pestañas de consell.
  - **Esc** cierra la ficha de vecino.
- **Teclado y lectores de pantalla:** foco visible; `aria-pressed` y `aria-selected` en pestañas y filtros; `role="meter"` en las barras; `aria-live` en la situación, el resultado, la crónica y los avisos. Cada consell del mapa es un botón con nombre, valor y situación abierta.
- **Movimiento:** con `prefers-reduced-motion` se apagan las animaciones (`src/app/globals.css`).
- **Color:** modo oscuro automático con `prefers-color-scheme`, con tokens en `src/app/globals.css`.
- **Estados vacíos y de carga:** en todas las secciones; esqueletos mientras responde la IA.
- **Sin conexión:** pensamientos y reacciones sin IA, en los dos modos, varían por vecino y semana (`src/ia/offline.ts`).

## Pendiente / ideas

El diseño original proponía esto y el código no lo hace todavía.

- **Pantalla de título** y rutas `/juego` y `/informe` (todavía no existen): idioma (es/ca), modo (completa/corta/práctica), semilla de texto y modo de IA (directa/caché/off). Hoy hay una portada y la introducción de cuatro pasos.
- **Cabecera ampliada:** saldo con tendencia, selector de idioma, pausa, atajos `T` (trazas) y `?` (ayuda), tamaño de texto A−/A/A+.
- **Lista de alertas** (tres por turno) y «¿Por qué esta alerta?» (hoy hay una sola situación por semana).
- **Gana o pierde por perfil** (flechas ▲▼) antes de confirmar y opciones deshabilitadas con motivo. Los chips actuales muestran los deltas crudos del dato.
- **Mapa:** iconos de roce, evento y acción activa sobre cada consell; panel del consell al pulsarlo (indicadores, historial, acciones, vecinos); animación de desplazamiento; capa de seguridad de día y de uso del espacio; patrón de rayado en zonas críticas; lista alternativa para lector de pantalla.
- **Plaza:** sprites propios, bocadillos de pensamientos y quejas, icono de roce con diálogo, objetos que reflejan `limpieza`, `ruido` y `seguridad_noche`, control de velocidad, modo ligero y reducción de movimiento, límite de 40 sprites con degradado a 20, A\* o malla de navegación.
- **Gráficos:** indicadores de ciudad en radar, comparación antes y después tras cada decisión, mini-barras de la zona, decisiones por tipo en el final, tabla de datos alternativa.
- **Línea temporal** de semanas con eventos y decisiones, y crónica por semana; **tira de eventos** (hoy los eventos solo salen en el registro del motor).
- **Informe final** con gráfico inicio → fin, mapa final, momentos clave, «Jugar otra vez» y «Descargar JSON de la partida».
- **Rostros de ánimo** como iconos propios, no emojis.
- **Idiomas es/ca:** `src/i18n/es.json` y `ca.json` (todavía no existen), traducción de datos y selector. Hoy todo está en castellano, también los textos infantiles. La decisión D3 sigue abierta en [../decisiones.md](../decisiones.md).
- **Modo infantil:** revisión de textos por docentes antes de usarlo con alumnado (ver [plan.md](plan.md)).
- **Accesibilidad pendiente de comprobar:** contraste de la paleta con una herramienta, navegación completa por teclado en la plaza, zoom al 200 %, sonido (apagado por defecto, ver [arte-y-sonido.md](arte-y-sonido.md)).
- **Estructura de componentes** más fina (`src/ui/...`, todavía no existe): hoy hay 19 archivos en `src/componentes`.
