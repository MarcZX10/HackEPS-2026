# Arte y sonido

Estado: alineado con el código a 29/11/2026

Este documento separa dos cosas. **Lo que existe** en el código, con su archivo, y **lo que es dirección o idea** (sección 7). Si un valor o un recurso no aparece en la sección 1 o en la sección 2 a 5, no está implementado.

Fuentes del código: `src/app/globals.css` (tokens y estilos base), `src/app/layout.tsx` (idioma y título; no carga fuentes), `src/lib/consells.ts` (colores de consell), `src/componentes/MapaVivo.tsx` (paletas, dibujo del mapa y colores del ánimo), `src/componentes/iconos.tsx` (iconos y caras).

## 1. Lo que existe hoy

| Tema | Qué hay | Dónde |
| --- | --- | --- |
| Paleta de la interfaz | Tokens CSS en `:root`, con variante oscura automática | `src/app/globals.css` (sección 2) |
| Colores de consell | 15 colores fijos, uno por consell, más un color neutro para toda la ciudad | `COLOR_CONSELL` y `COLOR_OVERVIEW` en `src/lib/consells.ts` (sección 3) |
| Color del indicador | Degradado de rojo a verde sobre el consell, según el valor | `colorIndicador` en `MapaVivo.tsx` (sección 3) |
| Paletas del mapa | Tres: día con tema claro, día con tema oscuro y noche | `PALETAS` en `MapaVivo.tsx` (sección 3) |
| Tipografía | Pila del sistema; sin fuentes web | `--font-sans` en `globals.css`; `font-serif` de Tailwind en titulares (sección 4) |
| Iconos | Lucide (`lucide-react` 1.70.0), en SVG, en toda la interfaz. Sin emojis | Todos los componentes; `src/componentes/iconos.tsx` (sección 5) |
| Caras de ánimo | Seis caras de Lucide por nivel de ánimo | `CaraAnimo` en `iconos.tsx` (sección 5) |
| Personas y coches del mapa | Círculos coloreados por ánimo; coches como rectángulos a escala | `MapaVivo.tsx` (sección 3) |
| Foco y desplazamientos | Círculo que late y flecha discontinua roja | `MapaVivo.tsx` (sección 3) |
| Noche | Paleta «noche» en las franjas de noche y madrugada; faros en los coches | `MapaVivo.tsx` |
| Movimiento | Animaciones y transiciones de la página, y las transiciones entre vistas, se apagan con el movimiento reducido (`data-reducido`: el ajuste «Reducido», o «Sistema» con `prefers-reduced-motion`). La visita guiada no viaja, y el mapa empieza en pausa | `globals.css`; `src/lib/ajustes.ts`; `Recorrido.tsx`; `MapaVivo.tsx` |
| Atribución | «© OpenStreetMap contributors · límites aproximados» bajo el mapa | `MapaVivo.tsx` |

**No existe:** sprites o siluetas de personas (solo círculos), accesorios, animación de pasos, tilemap o baldosas, overlay de color por franja, sonido, rótulo «Esquema, no plano», archivo `ATTRIBUTIONS.md` y `tailwind.config` (con Tailwind 4 los tokens van en `@theme` dentro de `globals.css`). Tampoco hay ningún recurso de terceros: todo el dibujo lo hace el código.

## 2. Paleta de la interfaz

Valores de `src/app/globals.css`. El modo claro está en `:root`. El modo oscuro cambia solo los tokens de la tabla bajo `:root[data-oscuro]`; los que no aparecen en la columna oscura mantienen el valor claro. El tema se elige en Ajustes (Sistema, Claro u Oscuro; ver [interfaz.md](interfaz.md), sección 1.9).

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--fondo` | `#f4efe6` | `#171513` | Fondo de página (`body`) |
| `--papel` | `#fffdf9` | `#211e1b` | Tarjetas, botón secundario, campos |
| `--hundido` | `#efe8dc` | `#2c2824` | Pistas, fondo de barras, filas al pasar el ratón |
| `--tinta` | `#26211d` | `#f1ebe3` | Texto principal |
| `--suave` | `#6b6056` | `#b3a798` | Texto secundario |
| `--borde` | `#e3d9ca` | `#3a342e` | Bordes |
| `--acento` | `#b3261e` | `#ec6a60` | Color de marca: borde de una opción al pasar el ratón, marco de la visita guiada y fondo del símbolo de la marca ([../marca/README.md](../marca/README.md)) |
| `--acento-hover` | `#94201a` | `#f06a60` | Acento al pasar el ratón |
| `--acento-boton` / `--acento-boton-hover` | `#b3261e` / `#94201a` | igual | Fondo del botón principal (`.boton-primario`), con texto blanco (6,5:1 en claro y en oscuro) |
| `--sobre-acento` | `#ffffff` | `#1a0f0d` | Texto sobre `--acento` (`text-sobre-acento`) |
| `--borde-control` | `#9a8b78` | `#7a7064` | Bordes de campos, opciones y botones secundarios |
| `--foco` | `#8a5d00` | `#e8b04a` | Anillo de foco (`:focus-visible`). 5,67:1 sobre papel en claro |
| `--verde` | `#4f7d3a` | `#8cc474` | Token de Tailwind (`--color-verde`). Ningún componente lo usa hoy |
| `--ambar` | `#c98a1b` | `#e8b04a` | Token de Tailwind (`--color-ambar`) |
| `--bien` | `#4f9a3a` | `#6cbf55` | Ánimo alto, cambios positivos, barras y puntos |
| `--regular` | `#d29a22` | `#e6b23c` | Ánimo medio; avisos de «regla» |
| `--mal` | `#c8463d` | `#e66a60` | Ánimo bajo, cambios negativos, avisos de error, barras y puntos |
| `--regular-texto` | `#8a5d00` | `#e6b23c` | Texto de calidad regular (contraste AA sobre papel) |
| `--bien-suave` / `--bien-texto` | `#e3f1dc` / `#2f6b20` | `#20331a` / `#9fd88a` | Chips y fondos positivos |
| `--mal-suave` / `--mal-texto` | `#f8e0dd` / `#9b2c24` | `#3a1f1c` / `#f3a39b` | Chips y fondos negativos |
| `--info-suave` / `--info-texto` | `#e1ecf7` / `#2b5a8a` | `#1c2a38` / `#9cc3ea` | Chips informativos (Pacte 2026, aviso de saturación) y avisos de evento |
| `--sombra` | Dos sombras suaves, opacidad 0,05–0,06 | Opacidad 0,25–0,3 | Tarjetas |

Tokens de Tailwind en `@theme inline`: `fondo`, `papel`, `tinta`, `suave`, `borde`, `acento`, `verde` y `ambar`. Se usan como `bg-papel`, `text-suave` o `border-borde`. Los demás se usan como `var(--nombre)`, por ejemplo `bg-[var(--hundido)]`.

Otras reglas de estilo, en `globals.css`:

- Tarjeta (`.tarjeta`): borde de 1 px, radio de 16 px, sombra `--sombra`.
- Botón (`.boton`): radio de 10 px, texto de 14 px en negrita. Hay variantes `boton-primario` y `boton-secundario`.
- Foco: contorno de 3 px en `--foco`, con desfase de 2 px y un halo de papel. No cambia la forma del elemento.
- Fondo del cuerpo: `--fondo` con texto `--tinta`.
- Clases propias en `@layer components`: `.boton-primario` (texto blanco sobre `--acento-boton`), `.boton-secundario` (borde `--borde-control`), `.texto-consell` (color de consell oscurecido un 60 % en claro y aclarado un 70 % en oscuro) y `.fondo-consell` (fondo de consell oscurecido un 60 % con texto blanco). Los contrastes de las dos últimas se calculan con `contraste()` en `src/lib/consells.ts` y están en sus tests.

Los tonos `--bien-texto`, `--mal-texto`, `--regular-texto` e `--info-texto` son los que se usan para texto sobre papel. `--bien`, `--regular` y `--mal` son para barras, puntos y bordes.

Los colores del ánimo y de los indicadores no son tokens: vienen de funciones (`colorCalidad` para barras y `colorCalidadTexto` para texto, en `src/lib/consells.ts`; `colorAnimo`, en `iconos.tsx`) con los umbrales de la sección 5.

## 3. Mapa y consells

### Colores de consell

`COLOR_CONSELL` en `src/lib/consells.ts`. Se usa en el borde superior de las tarjetas, en la ficha de vecino, en las etiquetas de consell y en el color de los coches (el del consell de casa del conductor).

| Consell | Color | | Consell | Color |
| --- | --- | --- | --- | --- |
| Z01 | `#d64545` | | Z09 | `#8b6a4f` |
| Z02 | `#f08a24` | | Z10 | `#1f8fb8` |
| Z03 | `#d9b310` | | Z11 | `#7cb342` |
| Z04 | `#5a9e4b` | | Z12 | `#c2571a` |
| Z05 | `#2f9e8f` | | Z13 | `#4c8c3f` |
| Z06 | `#3f78c4` | | Z14 | `#9c6fb0` |
| Z07 | `#8a5cc2` | | Z15 | `#6d7f8f` |
| Z08 | `#e0699a` | | Toda la ciudad | `#7a6a58` (`COLOR_OVERVIEW`) |

### Color del indicador sobre el consell

`colorIndicador` en `MapaVivo.tsx`: `hsl(H 65% L% / A)`.

- `H = calidad × 1,2`: de 0 (rojo) a 120 (verde). La calidad es el valor del indicador, salvo en ruido, que se invierte (`100 − valor`).
- `L` es 48 en el claro y 60 en el oscuro y en la noche.
- `A` depende de si el consell está elegido. Valores de `PALETAS.alfa` (atenuado, normal, elegido): claro 0,08 / 0,22 / 0,32; oscuro 0,05 / 0,16 / 0,30; noche 0,05 / 0,17 / 0,30.

El relleno va de rojo a verde. Lo que distingue un consell de otro es su número y el borde de su color propio (`COLOR_CONSELL`). La propuesta de un mapa de calor de un solo color está en la sección 7.

### Paletas del mapa

`PALETAS` en `MapaVivo.tsx`. Tres paletas: `claro` (día con tema claro), `oscuro` (día con tema oscuro) y `noche` (franja de noche o madrugada, con cualquier tema). El mapa lee el tema al empezar y cada vez que cambia el esquema del sistema (`color-scheme` y `--tinta`).

| Elemento | Claro | Oscuro | Noche |
| --- | --- | --- | --- |
| Fondo | `#efe6d6` | `#1c1a18` | `#1d2333` |
| Parques | `rgba(108,160,90,.55)` | `rgba(86,140,84,.42)` | `rgba(70,120,70,.45)` |
| Calles | `#fffdf8` | `#57514b` | `#566078` |
| Calles principales (trunk, primary, secondary) | `#fffdf8` | `#80776d` | `#717c9c` |
| Borde de calle | `rgba(120,104,84,.55)` | `#0d0c0b` | `#0f131d` |
| Río Segre | `#3b8fd0` | `#4a9ae0` | `#3b8fd0` |
| Números y texto de consell | `#26211d` | `#f3ede5` | `#f1ebe3` |
| Halo de los textos | `#fffdf8` | `#1c1a18` | `#1d2333` |
| Nombres de plaza | `#5b4f43` | `#e6ddd1` | `#e9e2d6` |
| Nombres de calle | `#7a6c5d` | `#c2b8ab` | `#c9c2b6` |
| Foco, texto bueno / malo | `#2f6b20` / `#a52a22` | `#9be08a` / `#ff9a8f` | `#9be08a` / `#ff9a8f` |
| Borde de las personas | `rgba(255,253,248,.9)` | `rgba(20,18,16,.75)` | `rgba(15,19,29,.75)` |

Las calles se dibujan con su anchura real en metros (`ANCHO_CALLE` en `src/lib/peatones.ts`) y un grosor mínimo en píxeles al alejarse. En las paletas oscuras son grises, no blancas, para que no deslumbren.

### Personas, coches y marcas

| Elemento | Forma | Color | Tamaño |
| --- | --- | --- | --- |
| Persona del mapa (protagonista) | Círculo con borde de la paleta | Ánimo: rojo `#c8463d` (menos de 35), ámbar `#d29a22` (35 a 55), verde `#4f9a3a` (55 o más) | Radio de 4 px a zoom 1, hasta 7,2 px al acercarse; 3,4 px si está parada; 6 px bajo el puntero |
| Persona anónima (residente) | Círculo con borde fino | Los mismos tres colores, según el ánimo de su residente | De 2,7 px con la ciudad entera a 7,2 px al acercarse |
| Coche | Rectángulo redondeado a escala real: 4,4 × 1,85 m; furgoneta 5,6 × 2,1 m | Color del consell de casa del conductor | Largo mínimo de 7 px y ancho mínimo de 3,4 px |
| Parabrisas y conductor | Rectángulo oscuro; círculo con el color de ánimo del conductor (solo en marcha) | | |
| Faros | Cono amarillo `rgba(255,240,180,.35)` (noche y madrugada) | | |
| Foco de la situación | Círculo rojo `rgba(200,40,40,.16)` con borde `rgba(200,40,40,.9)`, que late. Texto «! [título] · [plaza]» | Tras decidir, verde `rgba(79,154,58,.18)` con borde `rgba(79,154,58,.9)`, y sin «!» | |
| Consell con situación abierta | Círculo rojo con una «!» blanca, por encima del centro del consell | `#c62828` y `#ffffff` | |
| Flecha de desplazamiento | Curva discontinua con punta | Rojo `rgba(200,40,40,.85)` | 3 px a escala; las rayas se mueven |
| Persona seguida | Anillo rojo `#b3261e` alrededor del punto y su primer nombre | | |

Las personas no tienen forma por perfil ni accesorios: el perfil solo aparece en el texto del pasar el ratón.

## 4. Tipografía

- **Fuente:** pila del sistema, definida en `--font-sans` (system-ui, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif). `layout.tsx` no carga ninguna fuente web.
- **Titulares con carácter:** `font-serif` de Tailwind (serif del sistema) en «La Veu del Barri» y en «El Diari dels Petits».
- **Mapa:** los textos del canvas usan `system-ui` (`800 16px system-ui` para los números de consell; `600 10px system-ui` para las plazas).
- **Tamaños reales:** la mayoría de textos usan `text-sm` (14 px) y `text-xs` (12 px). Las tarjetas de la situación y las descripciones usan 15 px. La vista infantil usa 17 px. No hay un mínimo de 16 px para el cuerpo.
- **Números:** los valores e indicadores usan `tabular-nums`.

## 5. Iconos y caras

- **Lucide** (`lucide-react` 1.70.0). Todos los iconos son SVG importados por nombre. `.lucide` no se encoge dentro de los botones (`globals.css`).
- **Caras de ánimo** (`CaraAnimo` en `iconos.tsx`): Angry (menos de 20), Frown (menos de 40), Annoyed (menos de 55), Meh (menos de 75), Smile (menos de 90) y Laugh (90 o más). El color es el de `colorAnimo`: rojo menos de 35, ámbar menos de 55, verde en el resto.
- **Indicadores** (`ICONO_INDICADOR`): convivencia `Handshake`, seguridad de día `Sun`, seguridad de noche `Moon`, inclusión `Accessibility`, actividad `PartyPopper`, ruido `Volume2`, limpieza `Brush`, uso del espacio `Compass` y confianza `Landmark`.
- **Franjas** (`ICONO_FRANJA`, `MapaVivo.tsx`): mañana `Sunrise`, tarde `Sun`, noche `Moon` y madrugada `MoonStar`.
- **Lo que pasa en la calle** (`ICONO_FRASE`, `MapaVivo.tsx`): reunirse `Users`, dispersión `ArrowUpRight`, evitar `Ban`, uso de la mejora `Sparkles` y calma `Smile`.
- **Iconos de datos** (`ICONOS_DATOS` en `iconos.tsx`): los nombres vienen en `docs/datos/situaciones-infantiles.json`. Si un nombre no existe, sale `CircleHelp`. El validador (`docs/datos/validar.py`) comprueba que los nombres de los datos estén en `ICONOS_DATOS` y que no haya emojis.
- **Sin emojis:** el validador rechaza emojis en los datos. En `src/` no hay ninguno (comprobado el 29/11/2026 con un escaneo de caracteres de símbolos y emojis).

## 6. Sonido

No hay sonido. No hay `AudioContext`, `Audio` ni biblioteca de audio en `src/`. La propuesta está en la sección 7.

## 7. Dirección y pendiente (no implementado)

Esta es la propuesta de diseño. El código no la tiene.

### Dirección visual

Objetivo: una maqueta de barrio hecha a mano, cálida y legible. Sin copiar iconografía, personajes ni barras de estado de otros juegos.

| Principio | Cómo |
| --- | --- |
| Maqueta | Planta vista desde arriba, con sombras suaves, como cartulina y madera ligera |
| Formas simples | Edificios y mobiliario como volúmenes planos con dos o tres tonos |
| Calidez | Paleta terrosa, con luz de ciudad y sin neones |
| Claridad | Cada persona se reconoce por silueta, color de perfil e icono de ánimo |
| Honestidad | Dibujo esquemático, con el rótulo «Esquema, no plano» |

### Pendiente

- **Paleta de marca:** descartada. Hoy la paleta es la de `globals.css` (ver [../decisiones.md](../decisiones.md)).
- **Mapa de calor de un solo color**, con rayado en la zona crítica, en lugar del degradado de rojo a verde.
- **Color y forma por perfil:** paleta de 8 tonos distinguibles para daltonismo, más una forma propia por perfil.
- **Personas con forma:** silueta por edad, accesorios (bastón, mochila, carrito, perro, patinete, bicicleta), dos fotogramas de paso, un fotograma de quieto y uno de «hablando». Sprites de 24×24 px, escalables ×2.
- **Luz por franja:** overlay de color (mañana frío, tarde cálido, noche azul con farolas, madrugada gris) y un mapa de baldosas de 32 px con capas de suelo, mobiliario, fachadas, personas, bocadillos y luz.
- **Iconos propios de ánimo** (nube, brote, brote con sol) en lugar de las caras de Lucide: descartados, se queda `CaraAnimo` con Lucide. Los iconos de alerta, roce, saldo, tipos de acción y eventos (lluvia, calor, niebla, fiesta, rumor, protesta, obra) siguen pendientes.
- **Tipografía con licencia abierta:** descartada. Tipografía del sistema (ver [../decisiones.md](../decisiones.md)).
- **Movimiento del mapa:** que el paseo de la gente respete el movimiento reducido. Hoy, con él, el mapa empieza en pausa y no tiene latidos ni rayas en movimiento.
- **Placeholders** de Kenney.nl y OpenGameArt con licencia CC0, y `ATTRIBUTIONS.md` con el origen de cada recurso: descartados. Hoy no se usa ningún recurso de terceros.

### Sonido (descartado)

El juego no tiene sonido (ver [../decisiones.md](../decisiones.md)). Esta propuesta se conserva por si se retoma:

- Ambiente de la plaza, que sube con el indicador de actividad y se vuelve más grave de noche.
- Un clic suave al cambiar de franja, un sello breve al decidir y un tono corto para las alertas.
- Ruido de ciudad ligado al indicador de ruido.
- Música opcional: tono tranquilo, sin voz, bucle de 1 a 2 minutos. Silencio por defecto.
- Control en la cabecera con tres niveles: apagado (por defecto), efectos y todo. Cada aviso importante tiene también su equivalente visual.
- Volumen bajo, sin alarmas y sin voz sintética en la demo.
