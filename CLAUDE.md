# Instrucciones para agentes (Claude Code y similares)

Lee también [AGENTS.md](AGENTS.md): Next.js 16 tiene cambios incompatibles con versiones anteriores, y su documentación está en `node_modules/next/dist/docs/`.

## Proyecto

Lleida Viva: juego web de convivencia para el reto HackEPS 2026 del Ajuntament de Lleida. Next.js (App Router), TypeScript, Tailwind 4, Zustand, Recharts, PixiJS 8, Zod 4, `@anthropic-ai/sdk` y Vitest.

## Comandos

- `npm run comprobar`: valida datos, tipos y tests. Tiene que pasar antes de dar algo por terminado.
- `npm run simular -- <semilla> <estrategia>`: partida completa sin interfaz.
- `npm run dev`: servidor de desarrollo.

## Arquitectura y reglas

- La única fuente de datos es `docs/datos/*.json`, que `src/motor/datos.ts` importa. No dupliques datos en el código.
- `src/motor/` es puro y determinista: sin React, sin red y sin `Math.random`. Usa `rng.ts` con el estado.
- La IA solo narra. `src/ia/cliente.ts` usa `claude-opus-5-5`, con fallbacks de servidor, para la crónica y el informe, y `claude-haiku-5-5` para los textos cortos. La salida es estructurada con Zod (`messages.parse`). Si no hay clave, se usa `src/ia/offline.ts`.
- No inventes datos reales de Lleida. Lo comprobado está en `docs/lleida/contexto.md`, con su fuente.
- Si cambias parámetros del motor, actualiza `docs/juego/motor.md` y `docs/juego/vecinos.md`.
- Nada de emojis en la interfaz ni en los datos: iconos SVG de Lucide (`lucide-react`). En el código, importa el icono; en los datos, guarda su nombre en `icono` y añádelo a `ICONOS_DATOS` (`src/componentes/iconos.tsx`). Caras de ánimo: `<CaraAnimo>`. `npm run validar` rechaza emojis en los datos.
- Commits sin líneas de coautoría de IA.
