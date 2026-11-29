# Documentación de Lleida Viva

Aquí se puede seguir todo el proyecto sin abrir el código. Cada documento describe el código tal como está hoy y enlaza a los demás en vez de repetirlos.

Lleida Viva es el juego web del equipo para el reto «Convivència en joc» del Ajuntament de Lleida (HackEPS 2026). Decides en la Paeria qué hacer con situaciones de convivencia en los 15 consells de barri y ves cómo lo vive cada vecino. Tiene dos modos con el mismo motor: adulto (presupuesto y políticas) e infantil (el barrio visto por niñas y niños).

## Por dónde empezar

| Si quieres… | Lee |
| --- | --- |
| Arrancar el proyecto y conocer los comandos | [../README.md](../README.md) |
| Entender el reto y qué pide la demo | [reto.md](reto.md) |
| Saber cómo se juega, semana a semana | [juego/bucle-de-juego.md](juego/bucle-de-juego.md) |
| Ver el índice del diseño del juego | [juego/README.md](juego/README.md) |
| Preparar la demo para el jurado | [juego/demo.md](juego/demo.md) |
| Cambiar idioma o traducir un texto (catalán, castellano, inglés) | [juego/idiomas.md](juego/idiomas.md) |
| Ver cómo se publica la web (GitHub Pages) | [despliegue.md](despliegue.md) |
| Saber qué está hecho y qué falta, y qué necesita una persona del equipo | [juego/plan.md](juego/plan.md), secciones «Pendiente» y «Pendiente solo para personas» |
| Ver qué se ha decidido y qué sigue abierto | [decisiones.md](decisiones.md) |
| Saber qué es real de Lleida y con qué fuente | [lleida/contexto.md](lleida/contexto.md) |
| Colaborar en el repositorio | [../CONTRIBUTING.md](../CONTRIBUTING.md) |

## Qué documento explica cada parte del código

| Código | Qué hace | Documento |
| --- | --- | --- |
| `src/motor/` | Motor puro y determinista: turnos, decisiones, efectos, eventos, reglas, vecinos, población de residentes | [juego/motor.md](juego/motor.md), [juego/vecinos.md](juego/vecinos.md) |
| `src/estado/` | Estado de la partida (Zustand) y estado de los 1.200 residentes, calculado en trozos | [juego/motor.md](juego/motor.md), [juego/interfaz.md](juego/interfaz.md) |
| `src/ia/`, `src/app/api/ia/` | Llamadas a Claude, esquemas, prompts y modo sin conexión | [juego/ia.md](juego/ia.md) |
| `src/componentes/` | Interfaz: portada, mapa vivo, fichas, Explora, visita guiada, modo infantil, iconos | [juego/interfaz.md](juego/interfaz.md), [juego/modo-infantil.md](juego/modo-infantil.md), [juego/demo.md](juego/demo.md) |
| `src/lib/` | Red de calles, peatones, coches y gente que camina por el mapa | [juego/interfaz.md](juego/interfaz.md) |
| `src/app/globals.css` | Colores, temas claro y oscuro | [juego/arte-y-sonido.md](juego/arte-y-sonido.md) |
| `docs/marca/`, `scripts/marca/`, `src/componentes/Logo.tsx` | Símbolo de Lleida Viva, favicon, iconos de app, imagen para compartir y su exportación | [marca/README.md](marca/README.md) |
| `src/i18n/`, `docs/datos/i18n/`, `scripts/i18n/` | Idiomas: catalán (por defecto), castellano e inglés; diccionarios de textos y datos traducidos | [juego/idiomas.md](juego/idiomas.md) |
| `docs/datos/*.json` | Fuente única de datos del juego | [datos/README.md](datos/README.md) |
| `docs/datos/mapa/`, `scripts/mapa/` | Límites de los consells, río, calles, vecindad y reparto de la población | [datos/mapa/README.md](datos/mapa/README.md) |
| `scripts/` | Simulación sin interfaz y scripts de medición | [../README.md](../README.md) |
| `e2e/` | Pruebas de extremo a extremo con Playwright para Python | [../e2e/README.md](../e2e/README.md) |
| `.github/workflows/` | Integración continua y publicación en GitHub Pages | [despliegue.md](despliegue.md), [../CONTRIBUTING.md](../CONTRIBUTING.md) |
| `next.config.ts`, `public/manifest.webmanifest` | Build normal y exportación estática (`PAGES=1`) | [despliegue.md](despliegue.md) |

## El proyecto en cifras

Contadas en los datos y el código actuales. Si cambian, se actualizan en el documento de su parte y aquí.

| | |
| --- | --- |
| Consells de barri | 15 (`zonas.json`) |
| Perfiles de vecino | 17 (`perfiles.json`) |
| Vecinos | 1.240: 40 protagonistas con historia propia (`vecinos.json`) y 1.200 residentes generados (`src/motor/poblacion.ts`) |
| Situaciones | 104 en modo adulto (`situaciones.json`) y 24 en modo infantil, con 6 personajes (`situaciones-infantiles.json`) |
| Políticas, eventos y reglas | 60, 35 y 40 (`acciones.json`, `eventos.json`, `reglas.json`) |
| Semanas por partida | 52 |
| Tests | 324 en 23 archivos (`npm test`, medido el 29/11/2026) |
| Idiomas | 3 (catalán por defecto, castellano y inglés) y 19 diccionarios de textos (`src/i18n/textos/`) |

## Estructura de `docs/`

```
docs/
├── README.md          este índice
├── reto.md            el reto y la lista de comprobación de la demo
├── despliegue.md      cómo se publica (GitHub Pages automático, o con servidor y IA real)
├── sobre-el-projecte.md  presentación del proyecto en catalán (inspiración, construcción, retos, aprendizajes)
├── decisiones.md      decisiones tomadas y abiertas
├── juego/             diseño y funcionamiento de Lleida Viva (índice en juego/README.md)
├── marca/            símbolo, colores y cómo se exportan los iconos
├── datos/             datos del juego (fuente única) y su validador
│   └── mapa/          datos geográficos de Lleida y cómo se generan
├── lleida/            hechos comprobados de Lleida (contexto.md) y el primer diseño (diseno.md, histórico)
├── propuesta.md       análisis previo a la construcción (histórico)
├── analisis/          análisis previos a la construcción (históricos)
└── repte-hackEPS-2026.pdf   enunciado oficial
```

`propuesta.md`, `analisis/` y `lleida/diseno.md` son del análisis inicial: se conservan como referencia y no describen el estado actual.

## Normas de la documentación

- **Fuente única:** los datos viven en `docs/datos/*.json`; los documentos los resumen y enlazan.
- **Cada dato en un sitio:** si algo ya está explicado en otro documento, se enlaza.
- **Nada sin medir:** las cifras salen del código, de los datos o de una medición con su script. Lo que es una estimación de diseño se dice.
- **Lleida real:** solo hechos con fuente ([lleida/contexto.md](lleida/contexto.md)). Las situaciones son plausibles, no medidas (`validado: false`).
- **Al cambiar el código, se actualiza su documento** (tabla de arriba) en el mismo commit.
