# IA: llamadas, esquemas y prompts

Estado: alineado con el código a 29/11/2026.

## 1. Principio

La IA narra y da voz. El motor determinista calcula todos los números (ver [motor.md](motor.md)).

La ruta `/api/ia` devuelve solo texto. `src/estado/partida.ts` guarda ese texto aparte del `Estado` del motor. Ninguna respuesta de la IA cambia la partida. El prompt común lo dice en `COMUNES` de `src/ia/prompts.ts`: «No cambies números: el estado que recibes es la verdad del juego. Tú solo das voz».

## 2. Piezas

| Archivo | Qué hace |
| --- | --- |
| `src/app/api/ia/route.ts` | `POST /api/ia`, único punto de entrada. Valida el cuerpo con `Cuerpo` (Zod, `discriminatedUnion` sobre `tarea`), llama a `pedir()` y responde `{ datos, traza }` |
| `src/ia/cliente.ts` | `pedir()`: llama a Claude o devuelve el texto sin conexión. Exporta `MODELOS` y el tipo `Traza`. Solo servidor (`import "server-only"`) |
| `src/ia/prompts.ts` | Prompts de sistema: `COMUNES` y `COMUNES_INFANTIL` más un prompt por tarea y modo. `sistemaPara(tarea, modo)` elige el prompt |
| `src/ia/esquemas.ts` | Esquemas Zod de lo que devuelve la IA |
| `src/ia/contexto.ts` | `fichaVecino`, `resumenCiudad`, `resumenZona`: el contexto JSON que se envía |
| `src/ia/offline.ts` | Textos sin conexión: `pensamientosOffline`, `reaccionesOffline`, `cronicaOffline`, `informeOffline`, `respuestaOffline`, con sus variantes infantiles |
| `src/ia/ia.test.ts` | 5 pruebas: prompts por modo y textos sin conexión infantiles. No llaman a la API |
| `src/estado/partida.ts` | Lanza las llamadas (`decidir`, `avanzar`, `preguntar`, `pedirInforme`) con la función `ia()`, que hace un `fetch` a `/api/ia` |

## 3. Tareas

| Tarea (`tarea`) | Modelo | Prompt adulto / infantil | Esquema | Cuándo la lanza la interfaz |
| --- | --- | --- | --- | --- |
| `pensamientos` | `claude-haiku-5-5` | `SISTEMA_PENSAMIENTOS` / `SISTEMA_PENSAMIENTOS_INFANTIL` | `Pensamientos` | Al pasar de semana (`avanzar`), a la vez que la crónica. Hasta 10 vecinos: los que viven en la zona elegida o pasan por ella; sin zona, los 8 con `demo: true` de `docs/datos/vecinos.json` |
| `reacciones` | `claude-haiku-5-5` | `SISTEMA_REACCIONES` / `SISTEMA_REACCIONES_INFANTIL` | `Reacciones` | Tras `decidir`. Hasta 6 vecinos de `DATOS.vecinos` con el mayor cambio de memoria (`resultado.cambios`) |
| `conversacion` | `claude-haiku-5-5` | `SISTEMA_CONVERSACION` / `SISTEMA_CONVERSACION_INFANTIL` | `Respuesta` | Al enviar una pregunta en la ficha de uno de los 40 vecinos (`preguntar`). Pregunta de hasta 400 caracteres |
| `cronica` | `claude-opus-5-5` | `SISTEMA_CRONICA` / `SISTEMA_CRONICA_INFANTIL` | `Cronica` | Al pasar de semana (`avanzar`) |
| `informe` | `claude-opus-5-5` | `SISTEMA_INFORME` / `SISTEMA_INFORME_INFANTIL` | `Informe` | Al terminar la partida (`avanzar` con `partidaTerminada`) o con «Pedir informe» (`InformeFinal` en `src/componentes/Cronica.tsx`) |

La ruta limita los ids: `pensamientos` admite hasta 12 y `reacciones` hasta 8.

Los prompts de sistema del modo adulto están en `src/ia/prompts.ts`:

- **Pensamientos:** primera persona, íntimo y concreto, máximo 25 palabras.
- **Reacciones:** lo que el vecino dice en voz alta, máximo 30 palabras, coherente con el cambio de ánimo.
- **Crónica:** titular, entradilla, hasta tres citas y una pista neutral para «La Veu del Barri».
- **Informe:** retrato de la ciudad, quién gana y quién pierde, qué se ha desplazado y una pregunta final.
- **Conversación:** respuesta en primera persona del vecino, máximo 60 palabras. Puede desconfiar o agradecer según su ánimo.
- **Situación (`SISTEMA_SITUACION`):** sin uso (ver «Pendiente»).

En el modo infantil, `COMUNES_INFANTIL` añade: público de 8 a 12 años, frases cortas, nada de miedo, peligros, violencia ni insultos. Los prompts infantiles piden lenguaje sencillo, la crónica con titular de 12 palabras como máximo y un informe de 4 a 6 frases.

### Parámetros de cada llamada (`pedir()`, `src/ia/cliente.ts`)

| | Haiku (`tipo: "corto"`) | Opus (`tipo: "largo"`) |
| --- | --- | --- |
| Método del SDK | `client.messages.parse` con `zodOutputFormat` (`@anthropic-ai/sdk/helpers/zod`) | `client.beta.messages.parse` con `betaZodOutputFormat` (`@anthropic-ai/sdk/helpers/beta/zod`) |
| `max_tokens` | 2000 | 4000 (6000 en el informe) |
| `output_config.effort` | `"low"` | `"low"` |
| `betas` y `fallbacks` | No | `betas: ["server-side-fallback-2026-07-01"]` y `fallbacks: "default"` |
| `system` | Bloque de texto con `cache_control: { type: "ephemeral" }` | Igual |
| `messages` | Un mensaje de usuario: `Contexto del juego (JSON):` seguido del JSON de `contexto` | Igual |
| Temperatura | No se fija | No se fija |

Notas sobre estos parámetros:

- El prompt de sistema es fijo: no lleva fechas ni ids. Así la caché se puede reutilizar durante la partida. La traza guarda los tokens leídos de caché (`cache_leida`). No se ha medido cuánta caché se aprovecha.
- Reintentos y tiempo límite: el código no fija ninguno. El SDK instalado usa 2 reintentos (`maxRetries`) y 10 minutos de tiempo límite (`DEFAULT_TIMEOUT`, en `node_modules/@anthropic-ai/sdk/client.js`).
- Si la respuesta es `refusal` o no valida contra el esquema, `pedir()` lo trata como error.

### Esquemas (`src/ia/esquemas.ts`)

| Esquema | Campos | Límites que aplica Zod |
| --- | --- | --- |
| `Pensamientos` | `pensamientos[]` de `{ id, pensamiento }` | Ninguno. «Máximo 25 palabras» solo está en el prompt y en `describe()` |
| `Reacciones` | `reacciones[]` de `{ id, frase, postura }`. `postura`: «a favor», «en contra» o «dividida» | Ninguno. La interfaz no muestra la postura |
| `Cronica` | `titular`, `entradilla`, `voces[]` de `{ id, cita }`, `pista` | `voces` como máximo 3. Lo demás de longitud, solo en el prompt |
| `Informe` | `titulo`, `retrato`, `ganadores[]` y `perdedores[]` de `{ perfil, por_que }`, `desplazados`, `pregunta_final` | Ninguno |
| `Respuesta` | `respuesta`, `animo_percibido` («mejor», «igual» o «peor») | Ninguno. La interfaz no usa `animo_percibido` |
| `SituacionNueva` | Título, descripción, 3 a 6 perfiles, 3 o 4 opciones (`id` A-D, `tipo`, `coste`, `efectos` enteros de −3 a 3), `trade_off` | Sin uso (ver «Pendiente») |

## 4. Contexto que se envía (`src/ia/contexto.ts`)

| Tarea | Contexto JSON |
| --- | --- |
| `pensamientos` | `{ ciudad: resumenCiudad(estado), vecinos: [fichaVecino…] }` |
| `reacciones` | `{ decision, zona: resumenZona(…) de la última decisión, vecinos: [fichaVecino + cambio_por_la_decision] }` |
| `cronica` | `{ ciudad: resumenCiudad(estado) }` |
| `informe` | `{ ciudad, finales, historial: las últimas 60 entradas }` |
| `conversacion` | `{ vecino: fichaVecino, ciudad, pregunta }` |

Qué lleva cada bloque:

- `fichaVecino(estado, id)`: id, nombre, edad, pronombres, perfil, `vive_en`, historia, voz, preocupación, rasgos, necesidades redondeadas, ánimo, su etiqueta (`etiquetaAnimo`), `cambio_ultimo_turno` y rutina. Lanza un error si el id no está en `DATOS.vecinos`.
- `resumenCiudad(estado)`: modo, semana, mes, indicadores globales, satisfacción por perfil, `registro` de la semana y acciones activas.
- `resumenZona(estado, zona)`: nombre de la zona, sus espacios y sus indicadores.

## 5. La ruta `POST /api/ia` (`src/app/api/ia/route.ts`)

- Cuerpo: `{ tarea, estado, ...parámetros }`. Si no valida, responde `400` con `{ error }`.
- El campo `estado` es `z.any()`: el servidor no valida la partida que le manda el navegador. Como la ruta no escribe nada, el riesgo es de texto y de coste: cada llamada manda el estado entero.
- Respuesta correcta: `{ datos, traza }`. También la hay cuando la IA no está disponible: en ese caso `traza.sin_conexion` es `true`.
- `req.json()` no tiene `try/catch`. Un cuerpo que no sea JSON provoca un error del servidor sin control.
- En el navegador, `ia()` (`src/estado/partida.ts`) lanza «La IA no ha respondido (código)» si la respuesta no es `ok`.

## 6. Modo sin conexión (`src/ia/offline.ts`)

`pedir()` devuelve `respaldo()` con `sin_conexion: true` cuando:

1. `LLEIDA_VIVA_SIN_IA=1`.
2. No hay `ANTHROPIC_API_KEY` ni `ANTHROPIC_AUTH_TOKEN`.
3. La llamada falla. La traza guarda el motivo en `error`: «Límite de peticiones», «Sin conexión con la API», «Error de la API (código)», «La IA ha rechazado la petición», «Salida no válida» u otro mensaje.

El juego sigue funcionando sin red. Los textos salen del estado del motor. No hay indicador visible del modo sin conexión en la pantalla: solo lo dice el panel de trazas.

### Cómo genera los textos (modo adulto)

- **Pensamientos:** `"{tendencia} {cierre}"`. La tendencia depende de `ultimoCambio` del vecino: más de +2 «mejor», menos de −2 «peor», si no «igual». Cada grupo tiene 5 frases. El cierre usa su necesidad más baja (`peorNecesidad`, con nombres de `NOMBRES_NEC`) y elige entre 6 `CIERRES_NECESIDAD`.
- **Reacciones:** la postura sale del cambio de memoria `d`: más de 1 «a favor», menos de −1 «en contra», si no «dividida». Hay 8, 8 y 5 frases (`FRASES`). Las reacciones «en contra» añaden la preocupación del vecino.
- **Crónica:** titular «Semana N: la ciudad mira de reojo su …» con el indicador más bajo (la clave con `_` cambiada por espacio). Entradilla con las tres primeras entradas de `registro`. Pista con convivencia y confianza. Sin voces.
- **Informe:** título a partir de `finales[0]` («ciudad convivial», por ejemplo) o «Un año en Lleida». Tres perfiles con más ánimo medio y tres con menos. `desplazados` y `pregunta_final` son textos fijos.
- **Conversación:** «Ahora mismo estoy {etiqueta}. Lo que más me preocupa es {necesidad}.» Siempre devuelve `animo_percibido: "igual"`.

Dentro de una misma tanda, `repartidor` no repite una frase hasta agotar la lista. El punto de partida cambia con la semana (`turno`). Lo usan los pensamientos y las reacciones de los dos modos.

### Cómo genera los textos (modo infantil)

- **Pensamientos:** frase según el grupo de `ultimoCambio` (tres frases por grupo) y, al final, «Me gustaría {necesidad}.». La frase se reparte con `repartidor`, así que dos vecinos de la misma tanda no dicen lo mismo.
- **Reacciones:** si la opción elegida tiene frase propia para el perfil (`opcion.reacciones[perfil]` en `situaciones-infantiles.json`), se usa esa. Si no, `FRASES_INFANTILES` con `repartidor`.
- **Crónica:** titular «Semana N: el barrio se fija en …» con nombres sencillos (`NOMBRE_INDICADOR_INFANTIL`). Pista: «Si seguimos así…».
- **Informe:** título fijo «Lo que ha pasado en tu barrio» y motivos fijos.
- **Conversación:** `animoInfantil(ánimo)` y «Lo que más me gustaría es …».

## 7. Trazas

- Forma de `Traza` (`src/ia/cliente.ts`): `tarea`, `modelo`, `ms`, `tokens_entrada`, `tokens_salida`, `cache_leida`, `sin_conexion` y `error`.
- `partida.trazas` guarda las 40 últimas (`slice(0, 40)` en `src/estado/partida.ts`). Se vacían al empezar partida nueva. No se guardan fuera del navegador.
- El componente `Trazas` (`src/componentes/Cronica.tsx`) aparece en «Explora › Crónica», solo en el modo adulto. Muestra la tarea, el modelo y los milisegundos. Si hay al menos una llamada real, marca «sin conexión» en las que fallaron. El error sale como texto emergente al pasar el ratón.
- **No muestra los tokens ni la caché**, aunque la traza los trae. El chip de la propia tarjeta («N con Claude» o «sin conexión») cuenta las llamadas hechas con Claude.

## 8. La IA en el modo infantil

Usa la misma ruta y los mismos esquemas. `sistemaPara` elige el prompt infantil. Lo que llega a pantalla:

| Tarea | ¿Se ve en el modo infantil? |
| --- | --- |
| `pensamientos` | Sí, en la ficha de un vecino abierta desde el mapa |
| `reacciones` | **No.** «¿Cómo se sienten?» muestra las frases de la opción (`situaciones-infantiles.json`). La llamada se hace igual y gasta una petición |
| `cronica` | Sí: titular y entradilla de «El Diari dels Petits» |
| `informe` | **No.** Al terminar la partida se pide igual (`avanzar` → `pedirInforme`) y el resultado no se muestra |
| `conversacion` | Sí, en la ficha de los 40 vecinos. Hay un campo de texto libre (ver `modo-infantil.md`) |

Detalles de `modo-infantil.md` que afectan a esta tabla: la pantalla infantil no tiene `InformeFinal` ni `Trazas`.

## 9. Los residentes no hablan con la IA

Los 1.200 residentes son personas generadas por reglas (`src/motor/habitantes.ts`). Tienen nombre, edad, rasgos, rutina y preocupación, pero no tienen historia ni voz escritas a mano. Los 40 vecinos de `docs/datos/vecinos.json` sí las tienen.

Lo que hace el código:

- `fichaVecino` solo acepta ids de `DATOS.vecinos`. Para cualquier otro lanza un error.
- Las llamadas de `pensamientos` y `reacciones` solo incluyen a esos 40.
- `FichaVecino` (`src/componentes/Vecinos.tsx`) no muestra el chat para un residente y dice: «no habla con la IA».

El código no explica el motivo. Una razón probable (inferencia, no medida): sin historia escrita, la IA tendría que inventar a cada persona. Y pedir texto para 1.240 personas cada semana multiplicaría el número de llamadas.

## 10. Límites de contenido

Los límites están en `COMUNES` (y `COMUNES_INFANTIL`) de `src/ia/prompts.ts`:

- Castellano cercano. Catalán si la «voz» del vecino lo indica.
- Vecinos ficticios. No se inventan datos reales de Lleida. Se pueden nombrar los lugares que vienen en el contexto.
- Nada de estereotipos por origen, género, edad, religión o situación económica.
- Las personas en situación de calle o recién llegadas nunca son «el problema».
- No hay decisiones correctas ni se recomienda qué elegir.
- No se cambian números.

No hay filtro de salida: no existe `src/ia/filtro.ts`. Los límites son solo instrucciones en el prompt. Nadie revisa la salida antes de mostrarla.

## 11. Qué está probado y qué no

- **Probado con `npm test`** (96 pruebas en 6 archivos, medido el 29/11/2026): `sistemaPara`, los textos sin conexión infantiles y el motor. Ver `src/ia/ia.test.ts`.
- **No probado: la IA real con una clave.** Ninguna prueba llama a la API. No se han probado la ruta, `pedir()` con la API real, el esquema contra una respuesta de Claude, la caché, el coste ni los tiempos.
- **No probado: el modo sin conexión con la red cortada en un navegador.** Está previsto en el plan B de [demo.md](demo.md).

Para probar la IA real: copiar `.env.example` a `.env.local`, poner `ANTHROPIC_API_KEY`, dejar `LLEIDA_VIVA_SIN_IA=0` y mirar el panel de trazas.

## 12. Problemas conocidos

Son cosas que el código hace hoy y que no están bien. No se han corregido.

1. En el modo infantil se piden `reacciones` e `informe` que no se muestran (sección 8).
2. El panel de trazas no muestra tokens ni caché, aunque la traza los guarda.
3. `Reacciones.postura` y `Respuesta.animo_percibido` no se muestran en ninguna pantalla.
4. `partida.ts` escribe las respuestas por el id que devuelve la IA, sin comprobar que sea uno de los pedidos.
5. El servidor no valida el estado que recibe (`z.any()`).
6. Los límites de palabras son solo del prompt: Zod no los comprueba.
8. `ANTHROPIC_AUTH_TOKEN` también activa la IA, pero no aparece en `.env.example`.
9. El comentario de `Resultado.cambios` en `src/estado/partida.ts` dice «puntos de ánimo». En realidad son cambios de memoria.

## Pendiente / ideas

El diseño original proponía esto. El código no lo hace todavía.

- **Modo libre (`generar_situacion`):** `SISTEMA_SITUACION` y `SituacionNueva` existen, pero no hay ruta ni botón. Falta la validación determinista antes de que entre una situación: una opción `no_intervenir` de coste cero, efectos positivos y negativos en cada opción, retardos solo sobre claves de `efectos`, perfiles existentes y un filtro de términos. Marcarla `generada: true` y `validado: false`.
- **Diálogos entre vecinos** (`dialogo`, con Haiku) cuando coinciden con tensión.
- **Catalán:** variable `idioma` en las entradas y prompt de salida en catalán.
- **Validaciones de coherencia:** que la postura coincida con el signo del cambio, que `quienGana` y `quienPierde` salgan de los datos, corrección de etiquetas y un reintento si el esquema falla.
- **Campos más ricos:** factor citado y tono en los pensamientos, valoración por perfil, momentos clave y `aQuienDejasteAtras` en el informe.
- **Filtro de salida** con lista de términos (`src/ia/filtro.ts`) y textos pregenerados y revisados para los perfiles sensibles (P8 y P9) y los discursos de odio (S304 a S307 y S327).
- **Caché y precache de la partida de demo:** `src/ia/precache/DEMO-1.json` y un modo `directa`, `cache` u `off` en la interfaz. Tiempos límite (6 s con Haiku y 20 s con Opus).
- **Panel de trazas ampliado:** entrada y salida de cada llamada, contadores reales, caché y offline, exportación a JSON y atajo `T`.
- **Temperatura** por tarea (0,7, 0,5 y 0,3) si el SDK y los modelos la admiten. Presupuesto máximo de tokens y límite de ritmo por sesión.
- **Etiqueta visible «generado por IA»** en los textos.
- **Coste por partida:** sin medir. Hay que medirlo con las trazas (tokens reales) y los precios vigentes (ver [../decisiones.md](../decisiones.md)). Una partida de 52 semanas lanza 52 crónicas, unas 52 tandas de pensamientos y una tanda de reacciones por decisión.
