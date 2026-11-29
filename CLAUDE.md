# Instrucciones para agentes (Claude Code y similares)

Lee también [AGENTS.md](AGENTS.md): Next.js 16 tiene cambios incompatibles con versiones anteriores, y su documentación está en `node_modules/next/dist/docs/`.

## Proyecto

Lleida Viva: juego web de convivencia para el reto HackEPS 2026 del Ajuntament de Lleida. Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Zustand 5, d3-geo y d3-zoom (mapa en `<canvas>`), lucide-react (iconos), Zod 4, `@anthropic-ai/sdk` y Vitest.

Toda la documentación está en [docs/README.md](docs/README.md), con una tabla que dice qué documento explica cada carpeta del código. Léela antes de cambiar algo grande.

## Comandos

- `npm run comprobar`: valida datos, tipos y tests. Tiene que pasar antes de dar algo por terminado.
- `npm run simular -- <semilla> <estrategia>`: partida completa sin interfaz.
- `npm run dev`: servidor de desarrollo. Para juzgar la fluidez, `npm run build && npm start`.
- `npm run lint`: ESLint (con las reglas del compilador de React).

## Arquitectura y reglas

- La única fuente de datos es `docs/datos/*.json`, que `src/motor/datos.ts` importa. No dupliques datos en el código.
- `src/motor/` es puro y determinista: sin React, sin red y sin `Math.random`. Usa `rng.ts` con el estado.
- La IA solo narra. `src/ia/cliente.ts` usa `claude-opus-5-5`, con fallbacks de servidor, para la crónica y el informe, y `claude-haiku-5-5` para los textos cortos. La salida es estructurada con Zod (`messages.parse`). Si no hay clave, se usa `src/ia/offline.ts`.
- No inventes datos reales de Lleida. Lo comprobado está en `docs/lleida/contexto.md`, con su fuente.
- Al cambiar código, actualiza su documento en el mismo commit (tabla de [docs/README.md](docs/README.md)). Si cambias parámetros del motor, `docs/juego/motor.md` y `docs/juego/vecinos.md`.
- **Todo texto visible nuevo va en los tres idiomas** (catalán por defecto, castellano e inglés): en `src/i18n/textos/<área>.ts`, con `es`, `ca` y `en`, y sin texto fijo en el componente. Los textos de los datos van en `docs/datos/i18n/` (`extraer.py`, luego `ca` y `en`, luego `npm run validar`). El motor calcula en castellano y no compara textos. Detalle en [docs/juego/idiomas.md](docs/juego/idiomas.md).
- No inventes cifras: lo que no esté medido o en los datos, dilo como estimación de diseño.
- Nada de emojis en la interfaz ni en los datos: iconos SVG de Lucide (`lucide-react`). En el código, importa el icono; en los datos, guarda su nombre en `icono` y añádelo a `ICONOS_DATOS` (`src/componentes/iconos.tsx`). Caras de ánimo: `<CaraAnimo>`. `npm run validar` rechaza emojis en los datos.
- Commits sin líneas de coautoría de IA.
