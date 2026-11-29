# Cómo colaborar

## Flujo

1. Coge una tarea de la sección «Pendiente» de [docs/juego/plan.md](docs/juego/plan.md), o un issue, y pon tu nombre. Lo que solo puede hacer una persona está en «Pendiente solo para personas», en el mismo documento.
2. Crea una rama desde `main`: `git switch -c tu-nombre/lo-que-haces`.
3. Haz cambios pequeños. Antes de hacer commit, ejecuta:

   ```bash
   npm run comprobar   # valida datos, tipos y tests
   npm run lint        # ESLint
   ```

4. Actualiza el documento de la parte que cambias (ver [Qué documento actualizar](#qué-documento-actualizar)).
5. Abre un PR contra `main`. La CI (`.github/workflows/comprobar.yml`) corre en cada push a `main` y en cada PR: valida los datos, comprueba los tipos, pasa el lint, ejecuta los tests y hace el build con `LLEIDA_VIVA_SIN_IA=1`.
6. Si el PR cambia una decisión, anótala en [docs/decisiones.md](docs/decisiones.md).

## Dónde va cada cosa

| Quiero… | Toco… |
| --- | --- |
| Añadir o cambiar una situación, vecino, acción, evento o regla | `docs/datos/*.json` y después `npm run validar` |
| Cambiar cómo se calculan las consecuencias | `src/motor/` y un test en `src/motor/motor.test.ts` |
| Cambiar cómo caminan la gente y los coches por el mapa | `src/lib/peatones.ts`, `src/lib/transeuntes.ts`, con sus tests en `src/lib/*.test.ts` |
| Cambiar lo que dice la IA | `src/ia/prompts.ts` (texto), `src/ia/esquemas.ts` (forma de la salida) o `src/ia/offline.ts` (textos sin conexión) |
| Cambiar qué modelo usa cada tarea | `MODELOS` en `src/ia/cliente.ts` |
| Añadir una pantalla o un panel | `src/componentes/` y `src/app/page.tsx`. Las pestañas de «Explora» están en `src/componentes/Explora.tsx` |
| Cambiar el mapa | `src/componentes/MapaVivo.tsx`. Los datos del mapa se regeneran con `scripts/mapa/` |
| Añadir o cambiar un texto visible | `src/i18n/textos/<área>.ts`, con `es`, `ca` y `en` (ver [docs/juego/idiomas.md](docs/juego/idiomas.md)) |
| Cambiar un texto de los datos del juego | `docs/datos/*.json`, luego `python scripts/i18n/extraer.py`, y `ca` y `en` en `docs/datos/i18n/`. Después, `npm run validar` |
| Cambiar la IA sin conexión | `src/ia/offline.ts` y sus frases en `src/i18n/textos/ia.ts`, en los tres idiomas |
| Añadir un dato real de Lleida | `docs/lleida/contexto.md`, **con fuente** |

## Qué documento actualizar

Si cambias una parte, cambia también su documento en el mismo PR. El mapa completo está en [docs/README.md](docs/README.md).

| Si cambias… | Actualiza |
| --- | --- |
| `src/motor/`: parámetros, fórmulas, turnos | [docs/juego/motor.md](docs/juego/motor.md) y [docs/juego/vecinos.md](docs/juego/vecinos.md) |
| `docs/datos/*.json` o `docs/datos/validar.py` | [docs/datos/README.md](docs/datos/README.md) |
| `src/ia/`, `src/app/api/ia/` | [docs/juego/ia.md](docs/juego/ia.md) |
| `src/componentes/`, `src/app/`, `src/lib/` | [docs/juego/interfaz.md](docs/juego/interfaz.md) |
| Modo infantil (K01–K24, C1–C6, `src/componentes/VistaInfantil.tsx`) | [docs/juego/modo-infantil.md](docs/juego/modo-infantil.md) |
| Visita guiada (`docs/datos/demo.json`, `src/componentes/VisitaGuiada.tsx`) | [docs/juego/demo.md](docs/juego/demo.md), y [docs/reto.md](docs/reto.md) si cambia lo que cumple la demo |
| Colores y temas (`src/app/globals.css`) | [docs/juego/arte-y-sonido.md](docs/juego/arte-y-sonido.md) |
| `docs/datos/mapa/` o `scripts/mapa/` | [docs/datos/mapa/README.md](docs/datos/mapa/README.md) |
| Comandos o scripts | [README.md](README.md) |
| Un hecho de Lleida | [docs/lleida/contexto.md](docs/lleida/contexto.md), con su fuente |
| Una decisión | [docs/decisiones.md](docs/decisiones.md) |
| `src/i18n/`, `docs/datos/i18n/`, `scripts/i18n/` | [docs/juego/idiomas.md](docs/juego/idiomas.md) |
| `e2e/` | [e2e/README.md](e2e/README.md) |
| Una tarea terminada | [docs/juego/plan.md](docs/juego/plan.md) |

## Normas

- **Motor puro:** `src/motor/` y `src/lib/` no importan React ni hacen llamadas de red. Las funciones de `src/motor/simulacion.ts` reciben un `Estado` y devuelven otro nuevo: copian el estado con `structuredClone`.
- **Determinismo:** todo lo aleatorio del motor pasa por `src/motor/rng.ts`, con la semilla de la partida. Con la misma semilla y las mismas decisiones, el resultado es el mismo. Fuera del motor, `Math.random` solo elige la semilla de una partida nueva (`src/estado/partida.ts`).
- **La clave de la API solo en el servidor:** `src/ia/cliente.ts` importa `server-only`. La clave va en `.env.local`, que está en `.gitignore`. Nunca la pongas en el código ni la subas.
- **Sin emojis en la interfaz ni en los datos.** Usa iconos SVG de Lucide (`lucide-react`). En el código, importa el icono. En los datos, guarda su nombre en `icono` y añádelo a `ICONOS_DATOS` en `src/componentes/iconos.tsx`. Las caras de ánimo van con `<CaraAnimo>`. `npm run validar` rechaza emojis en los datos y comprueba que el icono de cada personaje del modo infantil existe en `ICONOS_DATOS`.
- **No inventar datos de Lleida.** Solo entra lo comprobado, con su fuente, en [docs/lleida/contexto.md](docs/lleida/contexto.md). Las situaciones son ficticias o plausibles y no describen incidencias reales.
- **Sin estereotipos:** los rasgos son individuales. Las personas en situación de calle o recién llegadas nunca son «el problema».
- **Nada sin medir:** si escribes una cifra, di de dónde sale: un dato, el código o una medición. Si es una estimación de diseño, dilo.
- **Idioma del código:** el código y la documentación van en castellano. Los textos del juego van en **tres idiomas**: catalán (por defecto), castellano e inglés. Todo texto visible nuevo entra en `src/i18n/textos/` con `es`, `ca` y `en`, y los datos traducibles en `docs/datos/i18n/`. Normas y glosario en [docs/juego/idiomas.md](docs/juego/idiomas.md).
- **Commits:** en castellano y en imperativo («Añade…», «Corrige…»). Sin líneas de coautoría de IA en el mensaje.

## Despliegue

Cada `push` a `main` ejecuta `.github/workflows/pages.yml`, que publica una versión estática en GitHub Pages: **https://marczx10.github.io/HackEPS-2026/**. Esa versión no tiene servidor: **la IA va en modo sin conexión**, en el navegador (`src/ia/local.ts`), en los tres idiomas. Para probar la exportación en local, `PAGES=1 LLEIDA_VIVA_SIN_IA=1 npm run build` y luego `npm run preview:static`. El detalle, en [docs/despliegue.md](docs/despliegue.md).

Si cambias algo que afecta a la exportación (rutas, `next.config.ts`, `public/`), comprueba la versión estática antes de subirlo.

## Ver la partida sin interfaz

```bash
npm run simular -- 42 sancion     # semilla 42, siempre la opción de sanción
```

Muestra los indicadores, la satisfacción por perfil y las reglas que han saltado. Sirve para equilibrar números sin abrir el navegador. Los demás comandos y los scripts de diagnóstico están en el [README](README.md).
