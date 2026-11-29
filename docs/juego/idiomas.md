# Idiomas

Lleida Viva se juega en **catalán** (por defecto), **castellano** o **inglés**. Se elige en Ajustes (`Ajustes.tsx`, fila «Idioma») y se guarda con el resto de ajustes (`lleida-viva-ajustes` en `localStorage`, `src/lib/ajustes.ts`). Sin nada guardado, sale en catalán. El idioma lo fija `IDIOMA_INICIAL` (`src/i18n/idioma.ts`).

El castellano es el idioma de los **datos fuente** (`docs/datos/*.json`) y del código: el motor calcula en castellano y solo se traduce lo que se muestra. Los comentarios y la documentación del código van en castellano.

## Cómo funciona

| Qué | Dónde | Cómo |
| --- | --- | --- |
| Idioma elegido | `src/i18n/estado.ts` (store `useIdioma`), `src/i18n/idioma.ts` | `elegirIdioma` cambia el store, el idioma que usa el código que no es React (`idiomaActual()`) y el atributo `lang` de `<html>` |
| Idioma del HTML del servidor | `src/app/layout.tsx` | `lang="ca-ES"`: la página llega en catalán antes de que cargue el script |
| Textos de la interfaz | `src/i18n/textos/<área>.ts` | Un diccionario por área con `definir({ es, ca, en })`. TypeScript obliga a que los tres tengan las mismas claves y la misma forma. En un componente: `const t = useT(área)`; fuera de React (motor, IA sin conexión, mapa): `tx(área)` |
| Datos del juego | `docs/datos/i18n/<idioma>/<archivo>.json` | Solo los campos de texto que dice `docs/datos/i18n/campos.json`. `src/i18n/datos.ts` los superpone a una copia de los datos: `useDatos()` en componentes y `datosEn(idioma)` fuera de React. Para buscar un elemento por id: `porId(lista, id)` |
| Números y euros | `src/i18n/formato.ts` | `numero(n, idioma)` y `euros(n, idioma)` con `Intl` y la configuración regional de cada idioma |
| Meses y franjas | `src/i18n/textos/comun.ts` | `MESES` (en castellano) es la clave del motor; la posición del mes da su nombre en cada idioma |
| IA | `src/ia/`, `src/estado/partida.ts` | La petición lleva el idioma; Claude responde en él; el modo sin conexión tiene sus frases en los tres idiomas (sección «La IA» más abajo) |
| Antes de pintar | `SCRIPT_AJUSTES` (`src/lib/ajustes.ts`) | Pone `lang` según lo guardado y, si el idioma guardado no es el catalán, oculta el contenido (`data-restaurando`) hasta que la página lo aplica. Así no se ve un instante en catalán |

**El motor no traduce.** Calcula siempre con los datos fuente en castellano (`DATOS`): ids, franjas, meses de los eventos (`cuando`), textos de condición (`condicion`) y valores como `alcance` o `coste` son claves, no textos para mostrar. Traducir nunca cambia un resultado. Lo que se muestra sale de `useDatos()` (o `datosEn`) buscando por id.

**Datos.** `python scripts/i18n/extraer.py` saca los textos traducibles de `docs/datos/*.json` a `docs/datos/i18n/es/` (referencia generada; no se edita a mano). `ca/` y `en/` tienen exactamente la misma forma. Ver «Datos del juego» más abajo.

## Diccionarios por área

Cada archivo de `src/i18n/textos/` es un área de la interfaz. Los textos del motor, de la IA y del mapa tienen su archivo propio, porque se usan fuera de React.

| Archivo | Qué traduce |
| --- | --- |
| `cabecera.ts` | Semana y mes, presupuesto, visita guiada, menú de partida, modo adulto e infantil, avisos y «Consell anterior/siguiente» |
| `panel.ts` | «Esta semana»: situación, opciones, resultado de la decisión y botón de la semana |
| `explora.ts` | Título de «Explora» y nombre de sus pestañas |
| `vecinos.ts` | Lista de vecinos y ficha (ánimo, rasgos, necesidades, conversación con la IA) |
| `acciones.ts` | Políticas municipales: lista, filtros, estados y texto de cada política |
| `graficos.ts` | Ánimo por perfil y evolución (gráficas y su tabla oculta) |
| `indicadores.ts` | Indicadores de la ciudad y choques del barrio |
| `mapa.ts` | Mapa «Lleida, en vivo»: leyenda, franjas, capas, controles, rótulos y descripción para lectores de pantalla |
| `calle.ts` | «Qué pasa en la calle ahora» y los motivos del globo del mapa |
| `cronica.ts` | La Veu del Barri, uso de la IA e informe final |
| `ia.ts` | Textos que ve la persona de la IA sin conexión (pensamientos, reacciones, crónica, informe) |
| `motor.ts` | Registro semanal, motivos de no poder hacer algo, errores, etiquetas de ánimo y ficha de residentes |
| `estado.ts` | Región «aria-live» y errores de la partida y de la IA (`src/estado/partida.ts`) |
| `infantil.ts` | Modo infantil (frases cortas, palabras de 8 a 12 años) |
| `visita.ts` | Visita guiada: tarjeta, botones y los 13 pasos |
| `ajustes.ts` | Panel de Configuració |
| `ui.ts` | Piezas reutilizables (`ui.tsx`), mapa sin dibujar (`LimiteMapa`), nombres de indicadores y textos de `ayudas.ts` |
| `pagina.ts` | «Saltar al juego» y la pantalla de error (`error.tsx`) |
| `comun.ts` | Textos que usan varias áreas (meses, franjas, cerrar…) |

## Datos del juego

`docs/datos/i18n/campos.json` dice qué campos de cada archivo se traducen. Su formato:

- `1`: el campo se traduce (texto, lista de textos o diccionario de textos).
- Un objeto con `"_clave"`: la lista de objetos se indexa por ese campo (`"id"`), o por posición si vale `"#"`.

Ejemplos del archivo: en `situaciones-infantiles.json` se traducen `titulo`, `pregunta`, `descripcion` y `opciones` de cada situación, y los `nombre` y `descripcion` de los personajes (`personajes.nombre`, por ejemplo «Pau i el seu grup» en catalán y «Pau and his group» en inglés).

Flujo al cambiar un dato:

1. Cambia el texto en `docs/datos/*.json`. Los ids y los valores que compara el motor (franjas, `coste`, `alcance`, `cuando`, `condicion`) son claves: no se traducen.
2. `python scripts/i18n/extraer.py` actualiza `docs/datos/i18n/es/`.
3. Actualiza el mismo campo en `docs/datos/i18n/ca/` y en `docs/datos/i18n/en/`, con la misma forma exacta (mismas claves, mismas listas de su largo).
4. `npm run validar` (`docs/datos/validar.py`).

`validar.py` comprueba que `es/` está al día con los datos, que `ca/` y `en/` tienen la misma forma que `es/` y que ningún texto está vacío. Avisa (sin fallar) si más del 20 % de los textos de un archivo, de más de 12 caracteres, son iguales al castellano: suele significar que falta traducir. Los nombres propios no cuentan como error. Falla si un texto contiene emojis.

Los textos de datos van solo en `docs/datos/i18n/<idioma>/`, nunca en `src/i18n/textos/`.

## Números, fechas y formato

- `numero(n, idioma)` y `euros(n, idioma)` (`src/i18n/formato.ts`). El separador decimal y los miles siguen el idioma.
- Los meses y las franjas del motor se guardan en castellano. Para mostrarlos, se toma `comun.meses[i]` y `comun.franjas` del idioma.
- La crónica de la IA escribe las cifras grandes en forma compacta según el idioma (`Cronica.tsx`).

## La IA

- **La petición lleva el idioma.** `ia()` en `src/estado/partida.ts` añade `idioma: idiomaActual()` a cada llamada. `POST /api/ia` lo valida con `IDIOMAS_IA` (`src/ia/cuerpo.ts`); si falta, vale `"ca"`. El idioma de la petición es el que cuenta, no el global del servidor: varias peticiones pueden ir a la vez.
- **Prompt en tres idiomas.** `sistemaPara(tarea, modo, idioma)` (`src/ia/prompts.ts`) termina con una instrucción `IDIOMA DE LA RESPUESTA` en el idioma elegido: castellano cercano; catalán estándar (IEC), con tuteo, apóstrofos y sin castellanismos; inglés británico (en-GB). Los nombres propios y las claves cerradas van igual en los tres.
- **Contexto en el idioma elegido.** `src/ia/contexto.ts` manda los nombres de zonas, perfiles e indicadores desde `datosEn(idioma)`, y el estado de ánimo y las franjas desde `tx(...)`. En castellano, el registro de la semana es el del motor.
- **Modo sin conexión en tres idiomas.** `src/ia/offline.ts` recibe el idioma de la petición y usa `tx(ia, idioma)`. Así la crónica, las reacciones, los pensamientos y el informe salen en el idioma pedido.
- **Sin conexión en el navegador.** `src/ia/local.ts` atiende la misma petición que la ruta, sin servidor: lo usa la versión de GitHub Pages (`NEXT_PUBLIC_SIN_SERVIDOR=1`, ver [../despliegue.md](../despliegue.md)) y también la partida con servidor cuando la red falla o la ruta responde 404 o 405 (`src/estado/partida.ts`). La interfaz lo indica como «sin conexión».
- **Filtro de salida** (`src/ia/filtro.ts`): la lista de expresiones ofensivas cubre castellano, catalán e inglés. Si la salida contiene alguna, se descarta y sale el texto sin conexión.

## El motor y el registro

- **Calcula en castellano.** `decidir` y `avanzarTurno` trabajan con `DATOS` y las claves; nunca comparan textos.
- **El registro se escribe en el idioma vigente.** Cada línea del registro (`Mensaje.texto`) se produce en el idioma que está activo en ese momento (`tm()` y `tx(txMotor)` en `src/motor/simulacion.ts`) y no se vuelve a traducir. Si cambias de idioma, las líneas de semanas anteriores se quedan en el idioma en que se escribieron.
- **La interfaz decide por la clase, no por el texto.** Cada línea tiene una `clase` (`evento`, `termina`, `saldo`, `regla`, `accion`, `decision`, `desplaza`). Los avisos y el color se eligen por esa clase: el saldo en negativo se encuentra así en cualquier idioma (`src/estado/partida.ts`).
- **Nombres en el registro.** Los nombres de acciones, eventos, situaciones y consells salen de `datosEn(idioma)` con respaldo al dato fuente si no hay traducción (`paraMostrar` y `nombreAccion` en `simulacion.ts`).
- **Residentes.** `poblacion(datos, idioma)` (`src/motor/poblacion.ts`) genera los 1.200 residentes una vez por idioma y los guarda en caché. Lo que cambia con el idioma es el texto (historia, preocupación, actividad); la edad, el barrio, los rasgos y los números salen de la misma semilla y son iguales en los tres idiomas. Por eso el índice de un residente vale en cualquier idioma.

## Pruebas

- Los tests corren en castellano: `src/i18n/preparar-tests.ts` fija el idioma en `es`, así que los textos en castellano siguen siendo los mismos que comprueban los tests.
- `src/i18n/i18n.test.ts` comprueba la superposición de datos, que en castellano son los mismos `DATOS`, `tx` y el formato de números y euros.
- `src/ia/idiomas.test.ts` comprueba la crónica, el informe, los pensamientos y las reacciones en catalán y en inglés, y que el idioma lo fija la petición. `src/ia/local.test.ts` cubre el modo sin conexión en el navegador.
- Las pruebas de extremo a extremo están en `e2e/09_idiomas.py`: sin nada guardado sale en catalán; el cambio de idioma en Configuració afecta a toda la página; la recarga mantiene el idioma sin que se vea otro; y busca restos de castellano en el texto visible en catalán e inglés. Ver [../../e2e/README.md](../../e2e/README.md).

## Normas de estilo

- **Catalán:** estándar (IEC), tuteo, cercano y sin condescendencia. Apóstrofos y contracciones correctos (*l'espai*, *de la*, *al*, *pel*). Sin castellanismos (*botellot* sí; *vale*, *bueno*, no).
- **Castellano:** el de los datos fuente; los textos nuevos con tildes correctas.
- **Inglés:** británico (`en-GB`: *neighbourhood*, *colour*, *programme*), claro y breve.
- **Nombres propios, nunca se traducen:** calles, plazas, barrios, consells (*Centre Històric*, *Cappont*), entidades (*Paeria*, *UdL*), festivales (*FEST07*), personas, y los medios del juego *La Veu del Barri* y *El Diari dels Petits*. Los nombres del *Pla 2026* o del *Pacte* que son nombres propios de programas reales (*Plenari dels Infants i Joves*) tampoco.
- **Modo infantil:** frases cortas, palabras de 8 a 12 años, sin jerga.
- Sin emojis. Mismas variables (`${n}`, nombres) en los tres idiomas; el orden de las palabras puede cambiar.
- Plurales: en las funciones de `src/i18n/textos/` se escribe la forma correcta de cada idioma (por ejemplo, `n === 1 ? … : …`).

## Cómo añadir un texto nuevo

1. Busca el área en `src/i18n/textos/`. Si no hay ninguna que encaje, crea `<área>.ts`.
2. Escribe la clave en `es`, `ca` y `en`, con la misma forma. Para números, nombres o plurales, usa una función.
3. En el componente: `const t = useT(área)` y `t.clave`. Incluye `aria-label`, `title`, `alt`, `placeholder`, textos solo para lectores de pantalla y mensajes de error. Fuera de React: `tx(área)`.
4. Si el texto viene de un dato, usa `useDatos()` y `porId`; no escribas el nombre a mano.
5. Comprueba en el navegador cambiando el idioma en Configuració, y ejecuta `npm test`, `npm run validar` y `npm run lint`.

## Glosario

| Castellano | Català | English |
| --- | --- | --- |
| consell (de barri) | consell (de barri) | neighbourhood council (*council*, si se repite) |
| vecino, vecina, vecindario | veí, veïna, veïnat | resident, neighbour, residents |
| situación | situació | situation |
| opción | opció | option |
| política, medida | política, mesura | policy, measure |
| activar / retirar (una política) | activar / retirar | activate / withdraw |
| semana | setmana | week |
| presupuesto | pressupost | budget |
| coste, mantenimiento | cost, manteniment | cost, upkeep |
| ánimo | ànim | mood |
| a gusto · regular · mal | a gust · regular · malament | happy · so-so · unhappy |
| convivencia | convivència | coexistence |
| seguridad (de día / de noche) | seguretat (de dia / de nit) | safety (by day / at night) |
| inclusión | inclusió | inclusion |
| actividad | activitat | activity |
| ruido | soroll | noise |
| limpieza | neteja | cleanliness |
| uso del espacio | ús de l'espai | use of space |
| confianza | confiança | trust |
| satisfacción | satisfacció | satisfaction |
| perfil | perfil | profile |
| necesidades · rasgos | necessitats · trets | needs · traits |
| franja: mañana · tarde · noche · madrugada | matí · tarda · nit · matinada | morning · afternoon · night · small hours |
| botellón | botellot | street drinking (*botellón*) |
| incivismo · civismo | incivisme · civisme | antisocial behaviour · civic behaviour |
| mediación | mediació | mediation |
| sanción, multa | sanció, multa | penalty, fine |
| ganan · pierden | hi guanyen · hi perden | better off · worse off |
| lo que está en juego | el que està en joc | what's at stake |
| crónica | crònica | chronicle |
| informe final | informe final | final report |
| visita guiada · «Hazlo por mí» | visita guiada · «Fes-ho per mi» | guided tour · “Do it for me” |
| modo adulto · modo infantil | mode adult · mode infantil | adult mode · kids' mode |
| Explora · El barrio · Vecinos · Políticas · Crónica · Evolución | Explora · El barri · Veïns · Polítiques · Crònica · Evolució | Explore · Neighbourhood · Residents · Policies · Chronicle · Over time |
| Ajustes | Configuració | Settings |
| atajos de teclado | dreceres de teclat | keyboard shortcuts |

## Limitaciones

- **El registro de semanas anteriores no se retraduce** (ver «El motor y el registro»).
- **Los textos de datos no tienen revisión registrada.** El repositorio no guarda constancia de una revisión de las traducciones por personas hablantes nativas. Las situaciones de zona y las infantiles llevan `validado: false` (ver [../datos/README.md](../datos/README.md)).
- **El filtro de salida** de la IA está escrito para castellano, catalán e inglés; no es un moderador completo.
