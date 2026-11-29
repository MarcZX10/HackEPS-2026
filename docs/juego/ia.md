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
| `src/ia/cuerpo.ts` | `validarCuerpo`: valida con Zod el cuerpo de `POST /api/ia` (tarea, forma mínima del estado, ids, longitudes) |
| `src/ia/coherencia.ts` | `soloPedidos` y `ajustarReacciones`: solo llegan los vecinos pedidos, una vez y en orden, y la postura va con el signo del cambio |
| `src/ia/filtro.ts` | Filtro de salida: una lista corta de términos ofensivos o discriminatorios (castellano y catalán) |
| `src/ia/offline.ts` | Textos sin conexión: `pensamientosOffline`, `reaccionesOffline`, `cronicaOffline`, `informeOffline`, `respuestaOffline`, con sus variantes infantiles |
| `src/ia/*.test.ts` | Pruebas de prompts, textos sin conexión, validación, coherencia, filtro, esquemas, la ruta y la partida. Ninguna llama a la API real: el SDK o el `fetch` se simulan, y sin clave la ruta cae al modo sin conexión |
| `src/estado/partida.ts` | Lanza las llamadas (`decidir`, `avanzar`, `preguntar`, `pedirInforme`) con la función `ia()`, que hace un `fetch` a `/api/ia` |

## 3. Tareas

| Tarea (`tarea`) | Modelo | Prompt adulto / infantil | Esquema | Cuándo la lanza la interfaz |
| --- | --- | --- | --- | --- |
| `pensamientos` | `claude-haiku-5-5` | `SISTEMA_PENSAMIENTOS` / `SISTEMA_PENSAMIENTOS_INFANTIL` | `Pensamientos` | Al pasar de semana (`avanzar`), a la vez que la crónica. Hasta 10 vecinos: los que viven en la zona elegida o pasan por ella; sin zona, los 8 con `demo: true` de `docs/datos/vecinos.json` |
| `reacciones` | `claude-haiku-5-5` | `SISTEMA_REACCIONES` / `SISTEMA_REACCIONES_INFANTIL` | `Reacciones` | Tras `decidir`, en modo adulto. Hasta 6 vecinos de `DATOS.vecinos` con el mayor cambio de memoria (`resultado.cambios`). En infantil no se pide (sección 8) |
| `conversacion` | `claude-haiku-5-5` | `SISTEMA_CONVERSACION` / `SISTEMA_CONVERSACION_INFANTIL` | `Respuesta` | Al enviar una pregunta en la ficha de uno de los 40 vecinos (`preguntar`). Pregunta de hasta 400 caracteres |
| `cronica` | `claude-opus-5-5` | `SISTEMA_CRONICA` / `SISTEMA_CRONICA_INFANTIL` | `Cronica` | Al pasar de semana (`avanzar`) |
| `informe` | `claude-opus-5-5` | `SISTEMA_INFORME` / `SISTEMA_INFORME_INFANTIL` | `Informe` | Al terminar la partida (`avanzar` con `partidaTerminada`, en los dos modos) o con «Pedir informe» (`InformeFinal` en `src/componentes/Cronica.tsx`, solo en adulto) |

La ruta limita los ids: `pensamientos` admite hasta 12 y `reacciones` hasta 8 (`src/ia/cuerpo.ts`). Los ids han de ser de vecinos de la partida.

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
| `Pensamientos` | `pensamientos[]` de `{ id, pensamiento }` | Longitud máxima en caracteres (`LIMITES`, estimación de diseño de 25 palabras). El número de palabras solo está en el prompt |
| `Reacciones` | `reacciones[]` de `{ id, frase, postura }`. `postura`: «a favor», «en contra» o «dividida» | Longitud máxima de la frase (30 palabras). La postura se corrige según el signo del cambio (`ajustarReacciones`) |
| `Cronica` | `titular`, `entradilla`, `voces[]` de `{ id, cita }`, `pista` | `voces` como máximo 3, y longitudes máximas en caracteres |
| `Informe` | `titulo`, `retrato`, `ganadores[]` y `perdedores[]` de `{ perfil, por_que }`, `desplazados`, `pregunta_final` | Longitudes máximas en caracteres |
| `Respuesta` | `respuesta`, `animo_percibido` («mejor», «igual» o «peor») | Longitud máxima de la respuesta (60 palabras) |
| `SituacionNueva` | Título, descripción, 3 a 6 perfiles, 3 o 4 opciones (`id` A-D, `tipo`, `coste`, `efectos` enteros de −3 a 3), `trade_off` | Sin uso (ver «Pendiente»). Tiene longitudes máximas |

Los límites de `LIMITES` son estimaciones de diseño (caracteres por palabra con margen), no medidas. Zod comprueba caracteres, no palabras.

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
- Todo el contexto va en el idioma de la petición (`idioma` de `fichaVecino`, `resumenCiudad` y `resumenZona`): los nombres salen de `datosEn(idioma)` y las etiquetas de `tx(…, idioma)`. En castellano, el `registro` de la semana es el del motor. Ver [idiomas.md](idiomas.md).

## 5. La ruta `POST /api/ia` (`src/app/api/ia/route.ts`)

- Cuerpo: `{ tarea, estado, ...parámetros }`, validado con `validarCuerpo` (`src/ia/cuerpo.ts`). Si no valida, responde `400` con `{ error }`. Un cuerpo que no es JSON también responde `400`.
- El `estado` se valida en su forma mínima (`EstadoMinimo`: modo, turno, zonas, vecinos, historial, activas, finales y registro). El resto se acepta tal cual. Como la ruta no escribe nada, el riesgo es de texto y de coste: cada llamada manda el estado entero.
- El idioma (`idioma`: `ca`, `es` o `en`) lo fija la petición y se valida con `IDIOMAS_IA`; si falta, vale `ca`. Ver [idiomas.md](idiomas.md).
- Los ids deben ser de vecinos de `docs/datos/vecinos.json`. La pregunta libre tiene como máximo 400 caracteres, y la descripción de la decisión 500.
- La respuesta se filtra antes de salir: `soloPedidos` deja solo los vecinos pedidos, una vez y en su orden, y `ajustarReacciones` corrige la postura según el signo del cambio de memoria (`src/ia/coherencia.ts`).
- Respuesta correcta: `{ datos, traza }`. También la hay cuando la IA no está disponible: en ese caso `traza.sin_conexion` es `true`.
- En el navegador, `ia()` (`src/estado/partida.ts`) lanza «La IA no ha respondido (código)» si la respuesta no es `ok`. Una respuesta que llega con otra generación se descarta sin aviso (sección 3 de [interfaz.md](interfaz.md), «Respuestas tardías»).

## 6. Modo sin conexión (`src/ia/offline.ts`)

`pedir()` devuelve `respaldo()` con `sin_conexion: true` cuando:

1. `LLEIDA_VIVA_SIN_IA=1`.
2. No hay `ANTHROPIC_API_KEY` ni `ANTHROPIC_AUTH_TOKEN`.
3. La llamada falla. La traza guarda el motivo en `error`: «Límite de peticiones», «Sin conexión con la API», «Error de la API (código)», «La IA ha rechazado la petición», «Salida no válida» u otro mensaje.
4. La salida contiene una expresión del filtro de términos (`src/ia/filtro.ts`). La traza dice «La salida contenía términos no permitidos».

El juego sigue funcionando sin red. Los textos salen del estado del motor, en el idioma de la petición (`tx(ia, idioma)` en `offline.ts`: catalán, castellano o inglés). Sin servidor, la versión de GitHub Pages atiende la misma petición en el navegador con `src/ia/local.ts` (ver [../despliegue.md](../despliegue.md)). En la pantalla, el origen de cada texto se ve con la etiqueta `OrigenTexto` («Escrito por IA (Claude)» o «Texto automático sin conexión»), y el panel de trazas lo detalla.

### Filtro de salida (`src/ia/filtro.ts`)

Una lista corta de expresiones ofensivas o discriminatorias, en castellano, catalán e inglés, que se comparan sin tildes y sin distinguir mayúsculas. Si la salida contiene alguna, se descarta y sale el texto sin conexión. Es una red de seguridad, no un moderador completo: no detecta todo el contenido inadecuado y no sustituye a las instrucciones del prompt.

### Cómo genera los textos (modo adulto)

- **Pensamientos:** `"{tendencia} {cierre}"`. La tendencia depende de `ultimoCambio` del vecino: más de +2 «mejor», menos de −2 «peor», si no «igual». Cada grupo tiene 5 frases. El cierre usa su necesidad más baja (`peorNecesidad`, con nombres de `NOMBRES_NEC`) y elige entre 6 `CIERRES_NECESIDAD`.
- **Reacciones:** la postura sale del cambio de memoria `d`: más de 1 «a favor», menos de −1 «en contra», si no «dividida». Hay 8, 8 y 5 frases (`FRASES`). Las reacciones «en contra» añaden la preocupación del vecino.
- **Crónica:** titular «Semana N: preocupa la [indicador]» con el indicador más bajo, con su nombre legible (`NOMBRE_INDICADOR`, en minúsculas). Entradilla con las tres primeras entradas de `registro`. Pista: «La convivencia está en X y la confianza en Y.». Sin voces.
- **Informe:** título a partir de `finales[0]` (con mayúscula inicial) o «Un año en Lleida». Tres perfiles con más ánimo medio y tres con menos, con el motivo «Su ánimo ha sido de los más altos» o «de los más bajos». `desplazados` dice que las flechas rojas del mapa marcan los problemas que se han movido de un consell a otro. `pregunta_final` es «¿A quién dejarías de lado la próxima vez, y por qué?».
- **Conversación:** «Ahora mismo estoy {etiqueta}. Lo que más me preocupa es {necesidad}.» Siempre devuelve `animo_percibido: "igual"`.

Dentro de una misma tanda, `repartidor` no repite una frase hasta agotar la lista. El punto de partida cambia con la semana (`turno`). Lo usan los pensamientos y las reacciones de los dos modos.

### Cómo genera los textos (modo infantil)

- **Pensamientos:** frase según el grupo de `ultimoCambio` (tres frases por grupo) y, al final, «Me gustaría {necesidad}.». La frase se reparte con `repartidor`, así que dos vecinos de la misma tanda no dicen lo mismo.
- **Reacciones:** si la opción elegida tiene frase propia para el perfil (`opcion.reacciones[perfil]` en `situaciones-infantiles.json`), se usa esa. Si no, `FRASES_INFANTILES` con `repartidor`.
- **Crónica:** titular «Semana N: el barrio se fija en …» con nombres sencillos (`NOMBRE_INDICADOR_INFANTIL`). Pista: «La convivencia está en X y la confianza en Y.».
- **Informe:** título fijo «Lo que ha pasado en tu barrio», retrato con la convivencia y la confianza, motivos fijos y `desplazados` con las flechas rojas que enseñan qué problemas se han ido a otro barrio.
- **Conversación:** `animoInfantil(ánimo)` y «Lo que más me gustaría es …».

## 7. Trazas

- Forma de `Traza` (`src/ia/cliente.ts`): `tarea`, `modelo`, `ms`, `tokens_entrada`, `tokens_salida`, `cache_leida`, `sin_conexion` y `error`.
- `partida.trazas` guarda las 40 últimas (`slice(0, 40)` en `src/estado/partida.ts`). Se vacían al empezar partida nueva. No se guardan fuera del navegador.
- El componente `Trazas` (`src/componentes/Cronica.tsx`) aparece en «Explora › Crónica», solo en el modo adulto. Muestra la tarea, el modelo, los milisegundos y los tokens de entrada, salida y caché de cada llamada, con el total de la partida. Si hay al menos una llamada real, marca «sin conexión» en las que fallaron. El error sale como texto emergente al pasar el ratón.
- El chip de la propia tarjeta («N llamadas a Claude» o «sin conexión») cuenta las llamadas hechas con Claude. No hay precios: el coste se calcula a mano con los tokens (ver «Pendiente»).

## 8. La IA en el modo infantil

Usa la misma ruta y los mismos esquemas. `sistemaPara` elige el prompt infantil. Lo que llega a pantalla:

| Tarea | ¿Se ve en el modo infantil? |
| --- | --- |
| `pensamientos` | Sí, en la ficha de un vecino abierta desde el mapa |
| `reacciones` | **No se pide.** «¿Cómo se sienten?» muestra las frases de la opción (`situaciones-infantiles.json`) |
| `cronica` | Sí: titular y entradilla de «El Diari dels Petits» |
| `informe` | Sí, como balance en la tarjeta de fin de año («¡Se ha acabado el año en el barrio!»). Se pide al terminar la partida (`avanzar` → `pedirInforme`) |
| `conversacion` | **No.** No hay chat en infantil: la ficha no lo muestra y `preguntar` no hace nada |

La pantalla infantil no tiene `InformeFinal` ni `Trazas`. El balance del final es otro componente (`BalanceInfantil`, en `VistaInfantil.tsx`).

## 9. Los residentes no hablan con la IA

Los 1.200 residentes son personas generadas por reglas (`src/motor/habitantes.ts`). Tienen nombre, edad, rasgos, rutina y preocupación, pero no tienen historia ni voz escritas a mano. Los 40 vecinos de `docs/datos/vecinos.json` sí las tienen.

Lo que hace el código:

- `fichaVecino` solo acepta ids de `DATOS.vecinos`. Para cualquier otro lanza un error.
- Las llamadas de `pensamientos` y `reacciones` solo incluyen a esos 40.
- `FichaVecino` (`src/componentes/Vecinos.tsx`) no muestra el chat para un residente y dice: «Es residente: su ánimo cambia con tus decisiones, pero no puedes conversar con él o ella».

El código no explica el motivo. Una razón probable (inferencia, no medida): sin historia escrita, la IA tendría que inventar a cada persona. Y pedir texto para 1.240 personas cada semana multiplicaría el número de llamadas.

## 10. Límites de contenido

Los límites están en `COMUNES` (y `COMUNES_INFANTIL`) de `src/ia/prompts.ts`:

- Escribe en el idioma de la petición (catalán por defecto, castellano o inglés), con las instrucciones de `IDIOMA DE LA RESPUESTA` de cada prompt (ver [idiomas.md](idiomas.md)).
- Vecinos ficticios. No se inventan datos reales de Lleida. Se pueden nombrar los lugares que vienen en el contexto.
- Nada de estereotipos por origen, género, edad, religión o situación económica.
- Las personas en situación de calle o recién llegadas nunca son «el problema».
- No hay decisiones correctas ni se recomienda qué elegir.
- No se cambian números.

Además de las instrucciones del prompt, hay un filtro de salida corto (`src/ia/filtro.ts`, sección 6). Es una red de seguridad: nadie revisa a mano la salida antes de mostrarla.

## 11. Qué está probado y qué no

- **Probado con `npm test`** (324 pruebas en 23 archivos, medido el 29/11/2026): prompts, textos sin conexión, validación del cuerpo, coherencia, filtro, esquemas, la ruta y la partida con la IA simulada (`src/ia/*.test.ts`), además del motor.
- **No probado: la IA real con una clave.** Ninguna prueba llama a la API real: el SDK o el `fetch` se simulan. No se han probado la ruta con la API real, `pedir()` con la API real, el esquema contra una respuesta de Claude, la caché, el coste ni los tiempos.
- **No probado: el modo sin conexión con la red cortada en un navegador.** Está previsto en el plan B de [demo.md](demo.md).

Para probar la IA real: copiar `.env.example` a `.env.local`, poner `ANTHROPIC_API_KEY`, dejar `LLEIDA_VIVA_SIN_IA=0` y mirar el panel de trazas.

## 12. Problemas conocidos

Son cosas que el código hace hoy y que no están bien. No se han corregido.

1. El servidor valida solo la forma mínima del estado (sección 5): el resto se acepta tal cual.
2. Los límites de palabras son solo del prompt: Zod comprueba longitudes en caracteres.
3. `Respuesta.animo_percibido` solo se muestra en la ficha del modo adulto, y `Reacciones.postura`, en el panel de situación. En infantil no se usan.
4. El modo sin conexión de la conversación siempre devuelve «igual» como ánimo percibido.

## Pendiente / ideas

El diseño original proponía esto. El código no lo hace todavía.

- **Modo libre (`generar_situacion`):** `SISTEMA_SITUACION` y `SituacionNueva` existen, pero no hay ruta ni botón. Falta la validación determinista antes de que entre una situación: una opción `no_intervenir` de coste cero, efectos positivos y negativos en cada opción, retardos solo sobre claves de `efectos`, perfiles existentes y un filtro de términos. Marcarla `generada: true` y `validado: false`.
- **Diálogos entre vecinos** (`dialogo`, con Haiku) cuando coinciden con tensión.
- **Más coherencia:** que `ganadores` y `perdedores` del informe salgan de los datos, y un reintento si el esquema falla. La postura ya se corrige según el signo del cambio.
- **Campos más ricos:** factor citado y tono en los pensamientos, valoración por perfil, momentos clave y `aQuienDejasteAtras` en el informe.
- **Textos pregenerados y revisados** para los perfiles sensibles (P8 y P9) y los discursos de odio (S304 a S307 y S327). El filtro de salida ya existe (sección 6).
- **Caché y precache de la partida de demo:** `src/ia/precache/DEMO-1.json` y un modo `directa`, `cache` u `off` en la interfaz. Tiempos límite (6 s con Haiku y 20 s con Opus).
- **Panel de trazas ampliado:** contadores de llamadas sin conexión, exportación a JSON y atajo `T`. Ya muestra tokens de entrada, salida y caché.
- **Temperatura** por tarea (0,7, 0,5 y 0,3) si el SDK y los modelos la admiten. Presupuesto máximo de tokens y límite de ritmo por sesión.
- **Coste por partida:** sin medir. Hay que medirlo con las trazas (tokens reales) y los precios vigentes (ver [../decisiones.md](../decisiones.md)). Una partida de 52 semanas lanza 52 crónicas, unas 52 tandas de pensamientos y una tanda de reacciones por decisión.
