# Arte y sonido

Estado: alineado con el código a 28/11/2026

Este documento es la guía de dirección visual. **Lo implementado hoy** es mucho menos: paleta propia en CSS (`--fondo #f6f1e9`, `--papel #fffdf8`, `--tinta #2b2622`, `--suave`, `--borde`, `--acento #b3261e`, `--verde #4f7d3a`, `--ambar #c98a1b`, en `src/app/globals.css`), fuente del sistema, los vecinos del mapa vivo (`MapaVivo.tsx`, canvas 2D, un punto de color por ánimo) e iconos SVG de Lucide (`lucide-react`) en toda la interfaz, con caras de ánimo propias (`CaraAnimo`, `src/componentes/iconos.tsx`). No se usan emojis. La antigua plaza PixiJS (`Plaza.tsx`, con bancos, árboles y farolas) se quitó: el mapa vivo la sustituye. No hay sprites, sonido ni `ATTRIBUTIONS.md`. Todo lo que sigue (paleta con tokens `barro`, `ribera`…, sprites, iconos de ánimo, tipografías, sonido) es **diseño pendiente**.

## 1. Dirección visual: original

Objetivo: una estética de **maqueta de barrio hecha a mano**, cálida y legible, que no recuerda a ningún simulador comercial.

**Lo que no se usa, de forma explícita:** nada de diamante verde sobre la cabeza, nada de barras de estado con el diseño de ningún juego existente, nada de idioma inventado ni de nombres o iconos de otros simuladores, nada de pose o proporciones de sus personajes. Los vecinos se distinguen por **forma y color propios** y el ánimo se muestra con iconos meteorológicos y vegetales, no con emoticonos genéricos ni indicadores sobre la cabeza.

| Principio | Cómo |
| --- | --- |
| Maqueta | Planta vista desde arriba con sombras suaves, como cartulina y madera ligera |
| Formas simples | Edificios y mobiliario como volúmenes planos con 2 o 3 tonos |
| Calidez | Paleta terrosa y tintada de luz de ciudad, sin neones |
| Claridad | Un vecino se reconoce por silueta + color de perfil + icono de ánimo |
| Honestidad | Dibujo esquemático. Rótulo «Esquema, no plano» |

## 2. Paleta

Tokens en `tailwind.config` (valores iniciales; comprobar contraste antes de congelar).

| Token | Uso | Valor sugerido |
| --- | --- | --- |
| `papel` | Fondo de interfaz | `#F6F1E7` |
| `tinta` | Texto | `#1F2430` |
| `barro` | Acento, botones | `#B5532F` |
| `ribera` | Agua (Segre), enlaces | `#2D6A8F` |
| `huerta` | Mejora, positivo | `#4F8A4B` |
| `ocre` | Aviso, medio | `#D9A441` |
| `ciruela` | Empeora, alerta | `#8A3B5C` |
| `piedra` | Neutros, plaza | `#C8C0B0` |
| `noche` | Fondo de franja noche | `#243247` |

**Mapa de calor:** gama secuencial de un solo color (de `piedra` claro a `ribera` oscuro) con rayado en el extremo crítico. Evitar rojo/verde como único diferenciador.

**Color por perfil** (solo identificador, no semántico): paleta categórica de 8 tonos distinguibles para daltonismo más una forma de marca por perfil. P1 a P5 tienen color fijo; el resto reutiliza con forma distinta.

## 3. Sprites y escena

| Elemento | Especificación |
| --- | --- |
| Tamaño de vecino | 24×24 px base, escalable ×2 |
| Estilo | Cuerpo = círculo con 2 apéndices de paso (animación de 2 fotogramas), silueta por edad (altura) y accesorio (bastón, mochila, carrito, perro, patinete, bicicleta) |
| Perfil | Color de la «chaqueta» y accesorio que lo caracteriza sin caricatura |
| Ánimo | Icono propio sobre el hombro (no sobre la cabeza), ver sección 4 |
| Variedad | Generación por parámetros: tono de piel (6), peinado (6), chaqueta (por perfil), altura (3). Tonos y rasgos no se asocian a ningún perfil |
| Plaza | Un único mapa de baldosas de 32 px; capas: suelo, mobiliario, fachadas, vecinos, bocadillos, luz de franja |
| Luz | Overlay de color por franja (mañana frío, tarde cálido, noche azul con puntos de farola, madrugada gris) |
| Animación | 2 fotogramas de andar, 1 de quieto, 1 de «hablando». Sin más |

Origen de las imágenes: **dibujadas por el equipo** a partir de formas geométricas (SVG exportado a PNG o dibujo en código). Los vecinos se pueden construir en código sin ningún archivo de imagen.

## 4. Iconos propios de estado de ánimo

Iconos meteorológicos y vegetales sencillos, 5 estados de `necesidades.json`. Cada uno con forma distinta (no solo color).

| Estado | Rango | Icono | Forma |
| --- | --- | --- | --- |
| desbordada | 0 a 20 | Gota sobre nube oscura | Nube + gota |
| harta | 20 a 40 | Nube | Nube lisa |
| a la expectativa | 40 a 60 | Línea ondulada (brisa) | Dos ondas |
| a gusto | 60 a 80 | Brote | Un tallo con 2 hojas |
| encantada | 80 a 100 | Brote doble con sol | Dos tallos + círculo |

Iconos adicionales para la interfaz: alerta (triángulo), roce (dos puntos conectados), saldo (moneda de cartón), tipos de acción (hoja = participación, escudo = vigilancia, manos = mediación, bombilla = infraestructura, megáfono = comunicación, libro = educación). Eventos con iconos propios: lluvia, calor, niebla, fiesta, rumor, protesta, obra.

Se dibujan como SVG de 24×24 con trazo 2 px, mismo estilo de línea que el resto de la interfaz.

## 5. Tipografía

- Una familia de texto con licencia abierta (por ejemplo, una sans humanista de Google Fonts con licencia OFL) y una para títulos con carácter, también de licencia abierta. Elegir al maquetar y comprobar que cubre el catalán (l·l, ç, accentos).
- Cuerpo ≥ 16 px; interlineado 1,5.

## 6. Placeholders gratuitos con licencia permisiva

Para avanzar mientras no hay arte propio. No se enlaza ninguna URL concreta: **buscar en Kenney.nl y en OpenGameArt con licencia CC0** y confirmar la licencia de cada paquete antes de usarlo.

| Necesidad | Dónde buscar | Licencia a exigir |
| --- | --- | --- |
| Mobiliario urbano, baldosas, personajes top-down | Kenney.nl (packs de tilesets urbanos y personajes) | CC0 |
| Sprites y sonidos sueltos | OpenGameArt, filtrando por CC0 | CC0 |
| Iconos | Iconos de un conjunto con licencia permisiva (por ejemplo MIT o similar) o los propios | MIT/CC0 |
| Fuentes | Google Fonts | OFL |

Reglas:

- Antes de usar un recurso, anotar en `ATTRIBUTIONS.md` su origen y licencia, aunque sea CC0.
- **No** usar paquetes que imiten un simulador comercial ni sprites con iconografía reconocible de otro juego.
- Los placeholders se sustituyen por arte propio antes de la demo si hay tiempo. Si no, se mantienen coherentes con la paleta (recolorear).

## 7. Sonido (opcional, apagado por defecto)

| Capa | Descripción | Origen |
| --- | --- | --- |
| Ambiente de plaza | Murmullo suave que sube con `actividad` y se vuelve más grave de noche | CC0 de OpenGameArt o grabación propia |
| Franja | Un único «clic» suave al cambiar de franja | Propio o CC0 |
| Decisión | Sonido breve al confirmar (sello de papel) | Propio o CC0 |
| Alerta | Tono corto no estridente | Propio o CC0 |
| Ruido de ciudad | Intensidad ligada a `ruido` (para sentirlo) | CC0 |
| Música | Opcional, tono tranquilo, sin voz, bucle de 1 a 2 min; silencio por defecto | CC0 |

- Control en cabecera con tres niveles: apagado (por defecto), efectos, todo. Todo mensaje importante tiene equivalente visual.
- Volumen general bajo; sin sonidos de alarma que asusten en una sala con público.
- Sin voz sintética en la demo (riesgo por el ruido de la sala).

## Pendiente / ideas

Todo lo descrito en las secciones 1 a 7 es propuesta de diseño que el código aún no implementa, salvo la paleta CSS y los vecinos del mapa vivo indicados arriba:

- Tokens de paleta (`papel`, `barro`, `ribera`, `huerta`, `ocre`, `ciruela`, `piedra`, `noche`) en Tailwind y mapa de calor de un solo color con rayado crítico (hoy el mapa usa un degradado de rojo a verde).
- Color y forma de marca por perfil, sprites de vecino con accesorios, animación de pasos y luz por franja con tilemap de 32 px.
- Iconos propios de ánimo (nube, brote…), de alerta, roce, saldo, tipos de acción y eventos.
- Tipografías con licencia abierta y cobertura de catalán.
- Placeholders CC0 (Kenney, OpenGameArt) y `ATTRIBUTIONS.md`.
- Sonido opcional apagado por defecto (ambiente de plaza, decisión, alerta).
