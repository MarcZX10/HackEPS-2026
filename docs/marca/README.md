# Marca de Lleida Viva

![Símbolo a varios tamaños, en claro y oscuro](vista-previa.png)

## El símbolo

`simbolo.svg` (64 × 64, esquinas de radio 15). Cuenta el juego en una imagen:

- **La Seu Vella sobre el turó**, el perfil por el que se reconoce Lleida. Es un dibujo propio y simplificado del campanario, no un escudo ni un logotipo institucional: el juego no es de la Paeria.
- **El Segre**, la franja roja que cruza el turó, como el río cruza el mapa del juego.
- **Tres personas** con los colores de ánimo del mapa (a gusto, regular, mal): la gente que camina por la ciudad y reacciona a tus decisiones.
- **El sol**: Lleida en vivo, de día.

Se lee bien desde 24 px. A 16 px (la pestaña del navegador) se quedan la torre, el turó, el río y el sol; las personas son solo puntos de color.

## Colores

Los mismos que la interfaz (`src/app/globals.css`), para que el símbolo y el juego se vean como una sola cosa.

| Uso | Color | Token de la interfaz |
| --- | --- | --- |
| Fondo del símbolo, río | `#b3261e` | `--acento-boton` |
| Torre y turó | `#fffdf9` | `--papel` (claro) |
| Sol | `#f2b84b` | propio del símbolo |
| Persona a gusto | `#4f9a3a` | `--bien` (claro) |
| Persona regular | `#d29a22` | `--regular` (claro) |
| Persona mal | `#c8463d` | `--mal` (claro) |

El símbolo no cambia en modo oscuro: el fondo rojo ya lo separa de cualquier fondo.

## Nombre

«Lleida Viva», en la tipografía del sistema, en negrita, junto al símbolo (en la cabecera: `src/componentes/Cabecera.tsx`). Sin tipografías web: la web no carga ninguna.

## Dónde se usa

| Archivo | Qué es | Cómo se hace |
| --- | --- | --- |
| `src/componentes/Logo.tsx` | Símbolo en la cabecera | Copia en JSX de `simbolo.svg` (con `useId` para el recorte) |
| `src/app/icon.svg` | Favicon | Copia de `simbolo.svg` |
| `src/app/apple-icon.png` | Icono al añadir a la pantalla de inicio en iOS (180 px, a sangre: iOS redondea las esquinas) | `exportar.py` |
| `public/icono-192.png`, `public/icono-512.png`, `public/icono-maskable-512.png` | Iconos del manifest (`src/app/manifest.ts`). El maskable deja el símbolo en el 80 % central | `exportar.py` |
| `src/app/opengraph-image.png` | Imagen al compartir el enlace (1200 × 630): nombre, lema y un mapa de Lleida con calles, límites aproximados de los consells, el Segre y gente de colores | `exportar.py`, con los datos de `docs/datos/mapa/` |
| `src/app/opengraph-image.alt.txt` | Texto alternativo de esa imagen | A mano |

En el mapa de la imagen para compartir, la gente es decorativa: los colores se reparten al azar con semilla fija, no salen de una partida.

## Cambiar la marca

1. Edita `simbolo.svg`.
2. Copia los mismos cambios en `src/componentes/Logo.tsx`.
3. Ejecuta `python scripts/marca/exportar.py` desde la raíz del repositorio. Necesita Playwright para Python (`pip install playwright` y `python -m playwright install chromium`). Regenera el favicon, los iconos, la imagen para compartir y `vista-previa.png`.
