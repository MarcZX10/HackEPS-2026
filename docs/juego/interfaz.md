# Interfaz

Estado: alineado con el código a 28/11/2026

Web de escritorio como objetivo principal (demo en pantalla o portátil), con rejillas que se apilan en pantallas pequeñas. Next.js (App Router), Tailwind, Zustand, Recharts y PixiJS.

## 1. Pantalla

Una sola ruta (`/`, `src/app/page.tsx`). **La selección de consell manda en toda la pantalla.**

```
┌ Cabecera fija: logo · semana y mes · progreso del año · € presupuesto · [Siguiente semana] · ⋯ ┐
├ Overview · Lleida (media de los 15)                                            55 Convivencia ┤
├ [1 Centre Històric 54] [2 Noguerola 46] [3 Pardinyes 56] … pestañas de color, scroll horizontal ┤
├──────────── columna principal (lg: 7/12) ────────────┬──── lateral (lg: 5/12) ──────────────┤
│ Indicadores de la selección (ánimo + 9, tendencia)    │ Situación → Resultado de la decisión │
│ Mapa de consells (pinta el indicador elegido)         │ Ficha de vecino                       │
│ Plaza 2D del consell elegido (PixiJS)                 │ Lista de vecinos (buscar, filtrar)    │
│ Evolución (líneas activables)                         │                                       │
├────────────── Ánimo por perfil · Políticas · Crónica + Informe + Uso de la IA ────────────────┤
```

- **Escritorio (≥1024 px):** todo a la vez, en 2 columnas y una fila inferior de 3.
- **Móvil y tableta:** navegación inferior con 5 secciones (Decidir, Ciudad, Vecinos, Políticas, Crónica). La ficha de vecino se abre como hoja deslizante desde abajo.
- **Modo oscuro** automático (`prefers-color-scheme`), con tokens en `src/app/globals.css`.

## 2. Componentes reales

| Componente | Archivo | Qué hace |
| --- | --- | --- |
| Cabecera | `src/componentes/Cabecera.tsx` | Semana, progreso del año, presupuesto y mantenimiento, botón de semana (bloqueado mientras haya una situación abierta) y menú (demo, partida aleatoria, ver introducción) |
| Pestañas de consell | `src/componentes/PestanasConsell.tsx` | «Overview» con la media de la ciudad y, debajo, una pestaña de color por consell con el valor del indicador elegido y un punto rojo si hay situación abierta. Se navega con ← → |
| Indicadores | `src/componentes/Indicadores.tsx` | Ánimo medio y 9 indicadores de la selección, con tendencia semanal, minigráfico y, en un consell, la media de la ciudad. Al pulsar uno, el mapa pasa a pintar ese indicador |
| Mapa | `src/componentes/MapaZonas.tsx` | Cuadrícula esquemática (no geográfica) con el color de cada consell; atenúa los no elegidos |
| Plaza | `src/componentes/Plaza.tsx` | Plaza 2D del consell elegido (Centre Històric en overview), con franjas del día, vecinos que caminan (color = ánimo, velocidad = ánimo) y nombre al pasar por encima |
| Situación y resultado | `src/componentes/PanelSituacion.tsx` | Opciones con quién gana, quién pierde y qué cambia en el barrio; tras decidir, antes → después de la zona, efectos retardados y reacción de cada vecino afectado |
| Vecinos | `src/componentes/Vecinos.tsx` | Lista con búsqueda, filtro por perfil y orden. Ficha con evolución del ánimo, necesidades, rasgos, rutina, relaciones (pulsables) y chat con preguntas sugeridas |
| Gráficos | `src/componentes/Graficos.tsx` | Ánimo por perfil de la selección (HTML, peor arriba) y evolución con Recharts |
| Políticas | `src/componentes/Acciones.tsx` | Pestañas Activas, Del Pacte, Todas y por ámbito; búsqueda, «solo disponibles», efectos, motivo de bloqueo y consell de destino |
| Crónica, informe y trazas | `src/componentes/Cronica.tsx` | «La Veu del Barri», informe final y registro de cada llamada a la IA |
| Avisos | `src/componentes/Avisos.tsx` | Eventos, reglas, confirmaciones y errores, que se cierran solos |
| Introducción | `src/componentes/Intro.tsx` | Tres pasos la primera vez (se recuerda en localStorage) |
| Navegación móvil | `src/componentes/NavMovil.tsx` | Barra inferior en pantallas pequeñas |
| Piezas comunes | `src/componentes/ui.tsx`, `src/lib/consells.ts` | Tarjeta, Chip, Barra, Sparkline, Delta, Tecla, Esqueleto, Vacío; colores y nombres de consell |

## 3. Accesibilidad y experiencia de uso

- **Atajos:** 1–9 elige una opción, N pasa de semana, ← → cambia de consell y Esc cierra la ficha. Están desactivados mientras se escribe.
- **Teclado y lectores de pantalla:** foco visible, `aria-pressed`/`aria-selected` en pestañas y filtros, `role="meter"` en las barras y `aria-live` en la situación, la crónica y los avisos.
- **Movimiento:** con `prefers-reduced-motion` se apagan las animaciones.
- **Estados vacíos y de carga** en todas las secciones (esqueletos mientras responde la IA).
- **Sin conexión:** las reacciones y los pensamientos sin IA varían por vecino y semana (`src/ia/offline.ts`).

## Pendiente / ideas

El diseño original proponía esto y el código no lo hace todavía.

- **Pantalla de título** y rutas `/juego`, `/informe`: idioma (es/ca), modo (completa/corta/práctica), semilla de texto, modo de IA (directa/caché/off). Hoy hay una sola ruta sin ajustes.
- **Cabecera ampliada:** saldo con tendencia, selector de idioma, pausa, atajos (`T` trazas, `?` ayuda), tamaño de texto A−/A/A+.
- **Lista de alertas** (3 por turno) y «¿Por qué esta alerta?» (hoy hay una sola situación por semana).
- **Gana/pierde por perfil** (flechas ▲▼) en cada opción antes de confirmar y opciones deshabilitadas con motivo (los chips actuales muestran los deltas crudos del dato).
- **Mapa:** iconos de roce, evento y acción activa sobre cada zona; panel de zona al hacer clic (indicadores, historial, acciones, vecinos); animación de desplazamiento; capa de seguridad de día, uso del espacio; lista alternativa para lector de pantalla; patrón de rayado en zonas críticas.
- **Plaza:** sprites propios, bocadillos de pensamientos y quejas, icono de roce con diálogo, objetos que reflejan `limpieza`, `ruido` y `seguridad_noche`, control de velocidad, modo ligero y reducción de movimiento, límite de 40 sprites con degradado a 20, A\* o malla de navegación.
- **Gráficos:** indicadores de ciudad en radar, comparación antes/después tras cada decisión, mini-barras de la zona, decisiones por tipo en el final, marca del inicio en el gráfico de perfiles, tabla de datos alternativa.
- **Línea temporal** de semanas con eventos y decisiones y crónica por semana; **tira de eventos** (hoy los eventos solo salen en el «Registro del motor»).
- **Informe final** con gráfico inicio→fin, mapa final, momentos clave, «Jugar otra vez» y «Descargar JSON de la partida».
- **Rostros de ánimo** como iconos propios, no emojis.
- **Idiomas es/ca:** `src/i18n/es.json` y `ca.json`, traducción de datos y selector. Hoy todo está en castellano y la IA responde en castellano. La decisión D3 sigue abierta en [../decisiones.md](../decisiones.md).
- **Accesibilidad pendiente de comprobar:** contraste de la paleta con herramienta, navegación completa por teclado en la plaza, zoom al 200 %, `prefers-reduced-motion`, sonido (apagado por defecto, ver [arte-y-sonido.md](arte-y-sonido.md)).
- **Estructura de componentes** más fina (`src/ui/...`): hoy son 7 archivos en `src/componentes`.
