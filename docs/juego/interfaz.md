# Interfaz

Estado: alineado con el código a 28/11/2026

Web de escritorio como objetivo principal (demo en pantalla o portátil), con rejillas que se apilan en pantallas pequeñas. Next.js (App Router), Tailwind, Zustand, Recharts y PixiJS.

## 1. Pantalla

Hay **una sola pantalla**: `/` (`src/app/page.tsx`, componente `Inicio`). No existen `/juego`, `/informe` ni pantalla de título. `src/app/layout.tsx` fija `lang="es"` y el título «Lleida Viva».

Disposición actual:

```
┌───────────────────────────────────────────────────────────────┐
│ Lleida Viva · Semana N · mes      [Partida de demo][Nueva]    │
│ (alerta de error)   (InformeFinal arriba si la partida acabó) │
├─────────────────────────────────┬─────────────────────────────┤
│ MapaZonas                       │ PanelSituacion              │
│ Plaza (PixiJS)                  │ FichaVecino                 │
│ Evolucion (líneas)              │ ListaVecinos                │
├────────────────┬────────────────┴──────────┬──────────────────┤
│ SatisfaccionPerfiles │ Acciones             │ Cronica          │
│                      │                      │ Trazas           │
│                      │                      │ InformeFinal*    │
└──────────────────────┴──────────────────────┴──────────────────┘
```

Rejilla de dos columnas (`1.25fr / 1fr`) en pantallas grandes y tres columnas abajo. «Partida de demo» crea la partida con la semilla 2026; «Nueva partida», con una semilla aleatoria. (*) El botón «Pedir informe» abajo solo aparece si la partida no ha terminado.

## 2. Componentes reales

| Componente | Archivo | Qué hace |
| --- | --- | --- |
| `Inicio` | `src/app/page.tsx` | Cabecera, botones de partida, composición de paneles, pie con aviso de datos ficticios |
| `MapaZonas` | `src/componentes/MapaZonas.tsx` | Mapa esquemático SVG de los 15 consells de barri en cuadrícula 5×4 (disposición de diseño, no a escala). Selector de capa (convivencia, ruido, seguridad de noche, inclusión, limpieza, confianza, actividad); el ruido invierte el color. Clic o `Intro` selecciona zona; marca ❗ donde hay situación abierta; rótulo «Esquema, no a escala. Valores iniciales ficticios» |
| `Plaza` | `src/componentes/Plaza.tsx` | Vista 2D PixiJS de una plaza del Centre Històric (Z01): vecinos con rutina en Z01 en la franja elegida (mañana, tarde, noche, madrugada) caminan; el color indica el ánimo (rojo < 35, ámbar < 60, verde); los de peor ánimo se mueven más despacio; muestran el emoji de su último pensamiento; pulsar abre la ficha. Arte provisional con formas simples |
| `PanelSituacion` | `src/componentes/PanelSituacion.tsx` | Semana, zona, lugar y franja; título, descripción, opciones con tipo, coste y chips de efectos (con color y retardo); «lo que está en juego». Tras decidir muestra «Has decidido…», las reacciones de los vecinos (postura con color) y el botón «Pasar a la semana N» |
| `FichaVecino`, `ListaVecinos` | `src/componentes/Vecinos.tsx` | Ficha (ánimo, pensamiento, 6 barras de necesidades con `role="meter"`, detalle plegable con historia, rasgos, rutina y relaciones, y conversación con IA) y lista de vecinos filtrada por zona, con ánimo y variación |
| `SatisfaccionPerfiles`, `Evolucion` | `src/componentes/Graficos.tsx` | Recharts: barras horizontales del ánimo medio por perfil (color por tramo) y líneas por semana de convivencia, ruido, seguridad de noche, inclusión y confianza |
| `Acciones` | `src/componentes/Acciones.tsx` | Políticas por ámbito (botones de filtro); presupuesto y mantenimiento por semana; marca «Pacte» en las reales; botón Activar (deshabilitado con el motivo) o Retirar; coste, mantenimiento y duración; «Qué puede salir mal» plegable. Las de alcance zona se activan en la zona seleccionada o, si no hay, en la más tensa |
| `Cronica`, `Trazas`, `InformeFinal` | `src/componentes/Cronica.tsx` | «La Veu del Barri» (titular, entradilla, voces, pista y «Registro del motor» plegable); panel «Uso de la IA (trazabilidad)» con las últimas 30 llamadas; informe final (retrato, han ganado, han perdido, desplazado, pregunta final) |
| `usePartida` | `src/estado/partida.ts` | Store Zustand: estado del motor, historial para el gráfico, zona, vecino y capa seleccionados, pensamientos, reacciones, crónica, informe, conversación, trazas, `cargando` y `error`. Llama al motor y a `/api/ia`; la UI nunca muta el estado del motor |

Flujo de una semana: se abre una situación, se elige una opción (`decidir`, llama a la IA para las reacciones), opcionalmente se activan o retiran políticas y se pulsa «Pasar a la semana N» (`avanzar`: motor, y en paralelo crónica y pensamientos). Si la partida termina (semana 52 o un `FIN_*`) se pide el informe automáticamente.

## 3. Accesibilidad y estilos implementados

- Paleta propia en `src/app/globals.css` (`fondo`, `papel`, `tinta`, `suave`, `borde`, `acento`, `verde`, `ambar`), foco visible de 3 px.
- Zonas del mapa operables con teclado (`role="button"`, `tabIndex`, `Intro`/`Espacio`, `aria-pressed`, `aria-label` con el valor); botones de filtro con `aria-pressed`; barras de necesidades con `role="meter"`; paneles de situación y crónica con `aria-live="polite"`; el canvas de la plaza es `aria-hidden` (los nombres de quienes están en la plaza salen en texto debajo).
- El estado no depende solo del color en la ficha (número y etiqueta) y en la lista (número y flecha ▲/▼), pero el mapa y el gráfico de perfiles sí usan color con el valor escrito.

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
