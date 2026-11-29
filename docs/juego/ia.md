# IA: llamadas, esquemas y prompts

Estado: alineado con el código a 28/11/2026

## 1. Principio

**La IA narra y da voz; el motor determinista decide los números.** Ninguna salida de la IA modifica el estado: el servidor devuelve texto y la UI lo guarda aparte (`src/estado/partida.ts`). Los prompts empiezan con «No cambies números: el estado que recibes es la verdad del juego».

## 2. Piezas

| Archivo | Qué hace |
| --- | --- |
| `src/app/api/ia/route.ts` | `POST /api/ia`, único punto de entrada. Cuerpo `{ tarea, estado, ...parámetros }`, validado con Zod (`discriminatedUnion`). Responde `{ datos, traza }` |
| `src/ia/cliente.ts` | `pedir()`: llama a Claude con salida estructurada o devuelve el texto sin conexión. Solo servidor (`import "server-only"`) |
| `src/ia/prompts.ts` | Prompts de sistema (texto común más una tarea). Son la fuente de verdad: **no se copian aquí** |
| `src/ia/esquemas.ts` | Esquemas Zod de todo lo que la IA devuelve |
| `src/ia/contexto.ts` | Contexto compacto que se manda a Claude: `fichaVecino`, `resumenCiudad`, `resumenZona` |
| `src/ia/offline.ts` | Textos sin conexión generados a partir del estado |

## 3. Llamadas

| Tarea (`tarea`) | Modelo | Prompt (`prompts.ts`) | Esquema (`esquemas.ts`) | Cuándo la lanza la UI |
| --- | --- | --- | --- | --- |
| `pensamientos` | `claude-haiku-5-5` | `SISTEMA_PENSAMIENTOS` | `Pensamientos` | Al avanzar de semana, junto a la crónica. Hasta 10 vecinos: los de la zona elegida o, sin zona, los marcados `demo` |
| `reacciones` | `claude-haiku-5-5` | `SISTEMA_REACCIONES` | `Reacciones` | Tras decidir. Los 6 vecinos cuya memoria más ha cambiado por la decisión, con su cambio |
| `conversacion` | `claude-haiku-5-5` | `SISTEMA_CONVERSACION` | `Respuesta` | Al preguntar en la ficha de un vecino (pregunta de máx. 400 caracteres) |
| `cronica` | `claude-opus-5-5` | `SISTEMA_CRONICA` | `Cronica` | Al avanzar de semana |
| `informe` | `claude-opus-5-5` | `SISTEMA_INFORME` | `Informe` | Al terminar la partida o con el botón «Pedir informe» |

Límites de la ruta: `pensamientos` hasta 12 ids, `reacciones` hasta 8. `max_tokens`: Opus 4000 (informe 6000), Haiku 2000.

Esquemas, en una línea cada uno (detalle y límites de palabras en `esquemas.ts`):

- `Pensamientos`: lista de `{ id, pensamiento }` (sin emoji: la cara la pone la interfaz según el ánimo).
- `Reacciones`: lista de `{ id, frase, postura: "a favor" | "en contra" | "dividida" }`.
- `Cronica`: `{ titular, entradilla, voces[≤3] { id, cita }, pista }`.
- `Informe`: `{ titulo, retrato, ganadores[], perdedores[], desplazados, pregunta_final }`.
- `Respuesta`: `{ respuesta, animo_percibido: "mejor" | "igual" | "peor" }`.
- `SituacionNueva` (definido, sin uso todavía): título, descripción, 3 a 6 perfiles, 3 a 4 opciones con `efectos` enteros de −3 a 3. Ver «Pendiente / ideas».

## 4. Cliente (`cliente.ts`)

- **Modelos** (`MODELOS`): `largo` = `claude-opus-5-5` (crónica, informe) y `corto` = `claude-haiku-5-5` (pensamientos, reacciones, conversación).
- **Esfuerzo:** `effort: "low"` en las dos familias (`output_config`).
- **Salida estructurada:** Haiku con `client.messages.parse` y `zodOutputFormat`; Opus con `client.beta.messages.parse` y `betaZodOutputFormat`.
- **Fallbacks de servidor en Opus:** beta `server-side-fallback-2026-07-01` con `fallbacks: "default"`, por si el modelo rechaza la petición.
- **Caché de prompt:** el prompt de sistema va como bloque de texto con `cache_control: { type: "ephemeral" }`. Es fijo (sin fechas ni ids) para que se reutilice en toda la partida. La traza guarda los tokens leídos de caché.
- **Mensaje de usuario:** `Contexto del juego (JSON): …` con el contexto de `contexto.ts`.
- **Sin temperatura, sin reintentos, sin tiempo límite propio** (los valores de temperatura y reintentos del diseño original están en «Pendiente / ideas»).
- Si la API devuelve `refusal` o una salida que no valida, se trata como error.

## 5. Modo sin conexión

`pedir()` devuelve el resultado de `respaldo()` (de `offline.ts`) con `sin_conexion: true` cuando:

1. `LLEIDA_VIVA_SIN_IA=1`, o
2. no hay `ANTHROPIC_API_KEY` ni `ANTHROPIC_AUTH_TOKEN`, o
3. la llamada falla (límite de peticiones, sin conexión con la API, error de la API, salida inválida o rechazo). La traza lleva el motivo en `error`.

`offline.ts` genera, desde el estado del motor y sin IA: `pensamientosOffline` (peor necesidad y tendencia del ánimo), `reaccionesOffline` (postura según el cambio), `cronicaOffline` (titular con el peor indicador y entradilla con el registro de la semana), `informeOffline` (ganadores y perdedores por ánimo medio) y `respuestaOffline`. El juego sigue siendo jugable sin red.

`.env.example`: `ANTHROPIC_API_KEY=` y `LLEIDA_VIVA_SIN_IA=0`. La clave nunca llega al navegador.

## 6. Trazas (panel «Uso de la IA»)

Cada respuesta incluye una `Traza`: `tarea`, `modelo`, `ms`, `tokens_entrada`, `tokens_salida`, `cache_leida`, `sin_conexion`, `error`. La UI (`usePartida`) guarda las últimas 30 y el componente `Trazas` (en `src/componentes/Cronica.tsx`) las lista con modelo, latencia, tokens, caché y, si procede, «sin conexión» y su causa.

## 7. Límites de contenido

Están en `COMUNES` de `src/ia/prompts.ts`: castellano cercano (catalán si la «voz» lo indica), vecinos ficticios, sin datos inventados de Lleida, sin estereotipos, las personas en situación de calle o recién llegadas nunca son «el problema», sin recomendar qué elegir, sin cambiar números.

## Pendiente / ideas

El diseño original proponía esto y el código no lo hace todavía.

- **Modo libre (`generar_situacion`):** `SISTEMA_SITUACION` y el esquema `SituacionNueva` existen, pero no hay ruta ni botón. Falta la validación determinista previa a que entre una situación (una opción `no_intervenir` de coste cero, cada opción con efectos positivos y negativos, retardos solo sobre claves de `efectos`, perfiles existentes, filtro de términos) y marcarla `generada: true`, `validado: false`.
- **Diálogos entre vecinos** (`dialogo`, Haiku) cuando coinciden con tensión.
- **Idioma catalán:** variable `idioma` en las entradas y prompt de salida en catalán.
- **Validaciones de coherencia con el motor:** que la postura de las reacciones coincida con el signo del cambio, que `quienGana` y `quienPierde` salgan de los datos, corrección automática de etiquetas, un reintento si el esquema falla.
- **Campos más ricos en los esquemas:** factor citado y tono en pensamientos, valoración por perfil, momentos clave y `aQuienDejasteAtras` obligatorio en el informe.
- **Filtro de salida** con lista de términos (`src/ia/filtro.ts`) y texto pregenerado y revisado para los perfiles sensibles (P8, P9) y los discursos de odio (S304 a S307, S327).
- **Caché y precache de la partida de demo:** memoria, `localStorage`/IndexedDB y `src/ia/precache/DEMO-1.json`; modos `directa`/`cache`/`off` seleccionables en la interfaz; tiempos límite (6 s Haiku, 20 s Opus).
- **Panel de trazas ampliado:** entrada y salida de cada llamada con los números del motor que la originan, contadores reales/caché/offline, exportación a JSON, atajo `T`.
- **Temperatura** por tarea (0,7 / 0,5 / 0,3) si el SDK y los modelos la admiten; presupuesto máximo de tokens y límite de ritmo por sesión.
- **Etiqueta visible «generado por IA»** en los textos.
- **Estimación de coste por partida:** sin medir. Hay que medir con las trazas (tokens reales) y los precios vigentes (Q4 de [../decisiones.md](../decisiones.md)); una partida de 52 semanas lanza 52 crónicas, unas 52 tandas de pensamientos y una tanda de reacciones por decisión.
