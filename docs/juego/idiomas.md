# Idiomas

Lleida Viva se juega en **catalán** (por defecto), **castellano** o **inglés**. Se elige en Ajustes (`Ajustes.tsx`) y se guarda con el resto de ajustes (`lleida-viva-ajustes` en `localStorage`).

## Cómo funciona

| Qué | Dónde | Cómo |
| --- | --- | --- |
| Idioma elegido | `src/i18n/estado.ts` (store `useIdioma`), `src/i18n/idioma.ts` | `elegirIdioma` cambia el store, el idioma actual del código que no es React (`idiomaActual()`) y el `lang` de `<html>` |
| Textos de la interfaz | `src/i18n/textos/<area>.ts` | Un diccionario por área con `definir({ es, ca, en })`. TypeScript obliga a que los tres tengan las mismas claves. En un componente: `const t = useT(area)`; fuera de React: `tx(area)` |
| Datos del juego | `docs/datos/i18n/<idioma>/<archivo>.json` | Solo los campos de texto que dice `docs/datos/i18n/campos.json`. `src/i18n/datos.ts` los superpone a una copia de los datos: `useDatos()` en componentes, `datosEn(idioma)` fuera |
| Números y euros | `src/i18n/formato.ts` | `numero(n)`, `euros(n)` con `Intl` del idioma |
| IA | `src/ia/` | La petición lleva el idioma; Claude responde en él y el modo sin conexión tiene sus frases en los tres |
| Antes de pintar | `SCRIPT_AJUSTES` (`src/lib/ajustes.ts`) | Pone `lang` y, si el idioma guardado no es el catalán (el del HTML del servidor), oculta el contenido hasta aplicarlo (`data-restaurando`) |

**El motor no traduce.** Calcula siempre con los datos fuente en castellano (`DATOS`): ids, franjas, meses de los eventos (`cuando`), textos de condición (`condicion`) y valores como `alcance` o `coste` son claves, no textos para mostrar. Traducir nunca cambia un resultado. Lo que se muestra sale de `useDatos()` buscando por id.

**Datos.** `python scripts/i18n/extraer.py` saca los textos traducibles a `docs/datos/i18n/es/` (referencia generada, no se edita a mano). `ca/` y `en/` tienen exactamente la misma forma. `validar.py` comprueba la forma y avisa si un archivo tiene muchos textos iguales al castellano. Al cambiar un texto en `docs/datos/*.json`: extraer, y actualizar ca y en.

## Normas de estilo

- **Catalán:** estándar (IEC), tuteo, cercano y sin condescendencia. Apóstrofos y contracciones correctos (*l'espai*, *de la*, *al*, *pel*). Sin castellanismos (*botellot* sí; *vale*, *bueno*, no).
- **Castellano:** el de los datos fuente; los textos nuevos con tildes correctas.
- **Inglés:** británico (`en-GB`: *neighbourhood*, *colour*, *programme*), claro y breve.
- **Nombres propios, nunca se traducen:** calles, plazas, barrios, consells (*Centre Històric*, *Cappont*), entidades (*Paeria*, *UdL*), festivales (*FEST07*), personas, y los medios del juego *La Veu del Barri* y *El Diari dels Petits*. Los nombres del *Pla 2026* o del *Pacte* que son nombres propios de programas reales (*Plenari dels Infants i Joves*) tampoco.
- **Modo infantil:** frases cortas, palabras de 8 a 12 años, sin jerga.
- Sin emojis. Mismas variables (`${n}`, nombres) en los tres idiomas; el orden de las palabras puede cambiar.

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
