# Lleida Viva · HackEPS 2026 «Convivència en joc»

Juego web para el reto «Convivència en joc» del Ajuntament de Lleida. Decides en la Paeria y ves cómo lo viven los vecinos de los 15 consells de barri, cada uno con su personalidad, sus necesidades y su ánimo. Un motor determinista calcula las consecuencias de cada decisión. La IA (Claude) escribe los textos: crónica, reacciones, pensamientos y el informe final.

Tiene **dos modos** con el mismo motor: **adulto** (presupuesto y políticas) e **infantil** (el mismo barrio visto por niñas y niños, sin presupuesto). El mapa dibuja los 15 consells con límites **aproximados** de OpenStreetMap. No son límites oficiales.

Se juega en **catalán** (por defecto), **castellano** o **inglés**. El idioma se elige en Configuració y se guarda en el navegador; la IA responde en el idioma elegido (ver [docs/juego/idiomas.md](docs/juego/idiomas.md)).

**Versión publicada:** https://marczx10.github.io/HackEPS-2026/. Es la versión estática de GitHub Pages: no tiene servidor, así que **no llama a la IA**; los textos salen en modo sin conexión, en el propio navegador, en los tres idiomas. Cómo se publica, en [docs/despliegue.md](docs/despliegue.md).

> **Documentación:** en [docs/](docs/README.md) se puede seguir todo el proyecto: qué hace cada pieza, en qué archivo está, de dónde salen los datos y qué falta. Las cifras del proyecto están en [docs/README.md](docs/README.md#el-proyecto-en-cifras). Empieza por [docs/README.md](docs/README.md).

## Arrancar

Necesitas **Node 22 o superior** (`engines` de `package.json`; la CI usa Node 24) y **Python 3**, este último solo para `npm run validar`. El validador usa solo la biblioteca estándar.

```bash
npm install
cp .env.example .env.local   # opcional: pon ANTHROPIC_API_KEY para la IA real
npm run dev                  # http://localhost:3000
```

Sin clave, o con `LLEIDA_VIVA_SIN_IA=1`, el juego funciona en **modo sin conexión**: los textos los genera el motor a partir de sus números (`src/ia/offline.ts`). Ese mismo modo se activa si la llamada a la API falla. Con clave, el servidor la lee de `ANTHROPIC_API_KEY` o `ANTHROPIC_AUTH_TOKEN` (`src/ia/cliente.ts`); nunca llega al navegador. La llamada real a la API no se ha probado con una clave (ver [docs/juego/ia.md](docs/juego/ia.md), sección 11).

Para la demo conviene la versión de producción:

```bash
npm run build
npm run start                # http://localhost:3000
```

La visita guiada se abre con `http://localhost:3000/?demo=1` o con el botón «Visita guiada» de la cabecera. Es un guion de 13 pasos sobre el juego real (`docs/datos/demo.json`).

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en el puerto 3000 |
| `npm run build` | Build de producción |
| `npm run start` | Sirve el build de producción |
| `npm run start:local` | Sirve el build de producción en el puerto 3127 |
| `npm run preview:static` | Sirve la exportación estática (`PAGES=1`, la de GitHub Pages) para probarla en local. Ver [docs/despliegue.md](docs/despliegue.md) |
| `npm run lint` | ESLint con `eslint.config.mjs`. La CI también lo ejecuta |
| `npm run typecheck` | `next typegen` y `tsc --noEmit` |
| `npm test` | Tests con Vitest (todos los `src/**/*.test.ts`) |
| `npm run test:watch` | Tests en modo vigilancia |
| `npm run validar` | Valida `docs/datos/*.json` con `docs/datos/validar.py`: referencias, rangos y emojis |
| `npm run simular -- 2026 mediacion` | Simula una partida sin interfaz. Argumentos: semilla (2026 por defecto) y estrategia `azar` (por defecto), `primera`, `ultima`, `mediacion` o `sancion` |
| `npm run comprobar` | `validar` + `typecheck` + `test`. Pásalo antes de subir cambios. No incluye lint ni build |

### Scripts de diagnóstico

No tienen comando en `package.json`. Se ejecutan con `npx tsx`, solo imprimen en consola y no cambian datos.

| Script | Qué mide |
| --- | --- |
| `scripts/medir-impacto.ts [semilla]` | Cuánto mueven las decisiones el ánimo y los indicadores: compara la peor opción, no intervenir y la mejor, en 52 semanas |
| `scripts/medir-desplazamientos.ts [semilla]` | Qué desplazamientos entre consells produce una estrategia de sanciones |
| `scripts/medir-habitantes.ts` | Cuánto tarda en generar 1.200 residentes y en calcular sus estadísticas |
| `scripts/medir-grafo.ts` | Cuánto tarda en construirse el grafo de calles |
| `scripts/medir-contexto.ts` | Cuánto tarda en crear el mundo del mapa y en reaccionar a un cambio de foco |
| `scripts/medir-peatones.ts` | Cuánto se mueve la gente en 6 minutos simulados |
| `scripts/medir-coches.ts` | Coches y conductores tras 2 minutos simulados |

### Scripts del mapa

Regeneran los datos de `docs/datos/mapa/` a partir de OpenStreetMap. Requieren `npm install` (usan `@turf/turf` y `d3-delaunay`). Sin argumentos usan los ficheros crudos de `scripts/mapa/crudo/`. Con `--red` vuelven a descargarlos de Overpass y Nominatim. **Sobrescriben los datos**: revisa el diff antes de subirlo.

| Orden | Comando | Genera |
| --- | --- | --- |
| 1 | `node scripts/mapa/generar.mjs [--red]` | `consells.geojson` y `segre.geojson` |
| 2 | `node scripts/mapa/calles.mjs [--red]` | `calles.json`: calles, parques y plazas |
| 3 | `node scripts/mapa/vecindad.mjs` | `vecindad.json`: qué consells son vecinos |
| 4 | `node scripts/mapa/poblacion.mjs` | `poblacion.json`: peso de cada consell en el reparto de residentes (lee `calles.json`) |

## Qué hay

```
src/
├── motor/        simulación pura y determinista: turnos, efectos, reglas, vecinos y residentes
├── ia/           prompts, esquemas Zod, cliente de Claude y textos sin conexión
├── estado/       estado de la partida y de los residentes (Zustand)
├── lib/          red de calles, peatones, coches, gente del mapa y colores de los consells
├── componentes/  interfaz: portada, mapa vivo, fichas, Explora, visita guiada, modo infantil
├── i18n/         idiomas (ca, es, en): diccionarios de textos por área y superposición de datos
└── app/          página, layout, estilos (globals.css) y la ruta POST /api/ia
docs/
├── README.md     índice de toda la documentación
├── datos/        fuente única de datos (JSON), el validador y mapa/ con los datos geográficos
├── juego/        diseño y funcionamiento de cada parte
├── lleida/       hechos de Lleida comprobados, con fuente
├── analisis/     análisis previos a la construcción (históricos)
├── propuesta.md  análisis previo a la construcción (histórico)
├── decisiones.md decisiones tomadas y abiertas
└── reto.md       el reto y la lista de comprobación de la demo
scripts/          simulación y diagnóstico (simular.ts, medir-*.ts), mapa/ (generación de datos) e i18n/ (extracción de textos)
e2e/              pruebas de extremo a extremo con Playwright para Python (ver e2e/README.md)
.github/          plantillas de issues y de pull request, y la CI (workflows/comprobar.yml, pages.yml)
```

## Stack

Versiones según `package.json`.

| Capa | Tecnología | Dónde |
| --- | --- | --- |
| Framework | Next.js 16.4.6 (App Router), React 19.3.0, TypeScript | `next.config.ts`, `src/app/` |
| Estilos | Tailwind CSS 4.3.3 con `@tailwindcss/turbopack` | `src/app/globals.css` |
| Estado | Zustand 5 | `src/estado/partida.ts` |
| Mapa | `<canvas>` con d3-geo, d3-zoom y d3-selection | `src/componentes/MapaVivo.tsx` |
| Gráficas | SVG propio, sin librerías | `src/componentes/GraficaLineas.tsx`, `src/componentes/Graficos.tsx` |
| Iconos | lucide-react 1.70.0 (SVG) | `src/componentes/iconos.tsx` |
| Validación de la IA | Zod 4 | `src/ia/esquemas.ts` |
| IA | @anthropic-ai/sdk ^1.14.0. `claude-opus-5-5` para crónica e informe; `claude-haiku-5-5` para pensamientos, reacciones y conversación | `src/ia/cliente.ts`, `src/app/api/ia/route.ts` |
| Tests | Vitest ^5.1.2 | `src/**/*.test.ts` |
| Scripts | tsx ^4.23.15; @turf/turf y d3-delaunay, solo para generar el mapa | `scripts/` |

Lleida Viva no usa Recharts ni PixiJS. Las gráficas y el mapa se dibujan a mano sobre SVG y canvas.

## Normas básicas

- **La IA da voz; el motor decide los números.** Ningún texto de la IA cambia el estado de la partida.
- **Lleida real, problemas no medidos.** Los vecinos y las situaciones son ficticios o plausibles. Lo comprobado, con su fuente, está en [docs/lleida/contexto.md](docs/lleida/contexto.md).
- **Los datos se editan en `docs/datos/`** y después se ejecuta `npm run validar`. Los datos del mapa salen de `scripts/mapa/`.
- **Todo texto visible nuevo va en los tres idiomas** (catalán, castellano e inglés): en `src/i18n/textos/<área>.ts`. Los textos de los datos, en `docs/datos/i18n/`. Ver [docs/juego/idiomas.md](docs/juego/idiomas.md).
- **Mapa aproximado y atribuido.** Los límites de los consells vienen de OpenStreetMap y de un Voronoi: no son oficiales. La atribución «© OpenStreetMap contributors» (ODbL) va bajo el mapa y no se quita.

## Por dónde empezar

1. [docs/README.md](docs/README.md): índice de toda la documentación.
2. [docs/juego/plan.md](docs/juego/plan.md): qué está hecho y qué falta.
3. [docs/reto.md](docs/reto.md): el reto y la lista de comprobación de la demo.
4. [CONTRIBUTING.md](CONTRIBUTING.md): cómo trabajamos.
