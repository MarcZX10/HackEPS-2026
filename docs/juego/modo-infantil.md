# Modo infantil (8-12 años): documentación

Estado: **borrador a 28/11/2026. Nada de esto está implementado.** Las situaciones K01-K24 y los personajes C1-C6 todavía no existen: [`../datos/situaciones-infantiles.json`](../datos/situaciones-infantiles.json) está vacío.

Fuentes usadas: [`repte-hackEPS-2026.pdf`](../repte-hackEPS-2026.pdf) (citado por página), [`../reto.md`](../reto.md), [`../lleida/contexto.md`](../lleida/contexto.md), [`README.md`](README.md), [`demo.md`](demo.md), [`../datos/perfiles.json`](../datos/perfiles.json) (P10) y [`../datos/acciones.json`](../datos/acciones.json) (A001).

---

## 1. Por qué un modo infantil

### Lo que dice el PDF (citas literales)

| Cita del PDF | Página | Qué justifica |
| --- | --- | --- |
| «ajudi a reflexionar, aprendre o conscienciar sobre el civisme i la convivència» | 1 | El objetivo general del reto es educativo, no solo de juego. |
| «Una mateixa decisió no afecta tothom de la mateixa manera.» | 1 | Base de los perfiles: cada persona vive la misma decisión de forma distinta. |
| «un jove pot sentir-se perjudicat» | 1 | Ejemplo de perspectiva distinta; habla de jóvenes, no de niñas ni niños. |
| «una persona gran o amb mobilitat reduïda pot tenir necessitats diferents» | 1 | Otro ejemplo de perspectiva; la edad aparece como necesidad, no como grupo a proteger. |
| «diversitat generacional» | 3 | Tema posible del reto. Es la mención más cercana a la edad. |
| «Volem que la persona usuària aprengui experimentant les conseqüències de les seves decisions.» | 3 | Refuerza el modo infantil como forma de aprender haciendo. |
| «No busquem una aplicació merament informativa ni un trivial sobre normes de civisme.» | 3 | El modo infantil tiene que mantener las consecuencias del sistema, no ser una lista de normas. |

### Lo que el PDF **no** dice

- **El PDF no menciona explícitamente a niñas, niños, infancia, menores ni criaturas.** Las palabras más cercanas son «jove», «juvenil», «persona gran» y «diversitat generacional».
- El modo infantil es una **decisión nuestra**, no un requisito del reto. No podemos decir al jurado que el reto lo pide.
- Lo que sí exige el PDF (página 4) es que la demo muestre, en cualquier modo que se enseñe: dos situaciones de convivencia o civismo, tres o más perfiles, las decisiones de la persona usuaria, efectos distintos según perfil o indicador, y uso real de la IA.

### Vínculo con el Pacte y la ordenanza (según `contexto.md`)

- **Pacte per la Convivència i el Civisme**, Plan 2026, ámbito **educativo**: Plenari dels Infants i Joves, aprendizaje-servicio, educación no formal y Plans Educatius d'Entorn.
- **Acción A001** en `acciones.json`: «Plenari dels Infants i Joves», marcada `real: true`. Su descripción («Un plenario donde la infancia y la juventud llevan sus propuestas al Ajuntament…») la hemos escrito nosotros; no viene de una fuente oficial.
- **Ordenanza de Civisme i Convivència** (publicada el 25/09/2026, no hemos leído el texto oficial):
  - prioriza la mediación y las medidas educativas antes que la multa;
  - regula los patinetes y las **pelotas** que molesten o estropeen el mobiliario;
  - establece que los **menores de 12 años** no pueden estar solos en la calle **de 22 h a 6 h**.
- **Perfil P10 «Infancia (menor de 12)»** en `perfiles.json`: valora jugar en la calle, caminos escolares seguros y pelota y patines; le molestan los coches rápidos, los parques sucios y las prohibiciones de juego.

**Verificado:** en 2026 el Plenari dels Infants i Joves se centra en civismo y seguridad (nota de la Paeria del 20/01/2026, enlazada en `docs/lleida/contexto.md`).

---

## 2. Qué cambia respecto al modo adulto

| Aspecto | Modo adulto (actual) | Modo infantil (propuesta) |
| --- | --- | --- |
| Situaciones | 104 situaciones (`situaciones.json`) | **K01-K24** (`situaciones-infantiles.json`). **Pendientes:** el JSON está vacío |
| Personajes | 40 vecinos y 17 perfiles (P1-P17) | **C1-C6**, pensados desde la infancia. **Pendientes:** no están definidos en ninguna fuente |
| Indicadores | Convivencia, satisfacción, seguridad percibida, ruido, coste, uso del espacio, etc. | Simplificados: **Diversión** = `actividad`; **Seguro** = `seguridad_dia`; **Limpio** = `limpieza`; **Amigos** = `convivencia`; **Todos caben** = `inclusion` |
| Lenguaje | Administrativo y de gestión («políticas», «presupuesto», «coste») | Frases cortas, sin jerga; se evita «política pública», «coste» y «mandato» |
| Decisiones | Opciones de situación + activar o retirar políticas con coste semanal | Solo elegir una opción de cada situación |
| Presupuesto | Sí, con gasto semanal | No |
| Políticas | Sí, incluidas las del Pacte marcadas `real: true` | No; las medidas del Pacte aparecen como texto explicativo |
| Mapa | 15 zonas (consells de barri) más la plaza del Centre Històric | Un único espacio (una plaza), sin mapa de zonas |
| IA | Chat libre con un vecino; Haiku para pensamientos y reacciones; Opus para crónica e informe | **Sin chat libre**, solo preguntas sugeridas. Textos para «El Diari dels Petits» (**nombre propuesto, no implementado**) con prompts infantiles |
| Final | Retratos (convivial, fractura, equilibrio, vigilada) e informe de Opus | Un resumen corto de la plaza, sin informe de IA |
| Fuente de datos | Situaciones validadas con `validado: false` | Igual: `validado: false` hasta que alguien de Lleida las revise |

---

## 3. Uso en el aula: sesión de 45 minutos

Pensada para un grupo de 8-12 años con un ordenador o tableta por pareja. Requiere el modo infantil ya implementado.

| Minuto | Actividad | Qué hace el alumnado |
| --- | --- | --- |
| 0-5 | **Apertura.** Pregunta: «¿Qué lugar de la plaza es de todo el mundo?» | Respuestas libres en voz alta, sin corregir |
| 5-15 | **Situación 1 en parejas.** Cada pareja elige una opción de K01 | Anota en papel cómo cambian Diversión, Seguro, Limpio, Amigos y Todos caben |
| 15-20 | **Mirar quién gana y quién pierde.** Ver las barras por personaje | Cada pareja dice a quién le ha ido peor y por qué |
| 20-30 | **Situación 2 en grupos de 4.** Cada grupo elige un personaje distinto (C1-C6) | El grupo decide con el personaje que le toca y lo defiende ante la clase |
| 30-40 | **Debate en círculo** (preguntas abajo) | Se habla en turnos; el docente anota las ideas en la pizarra |
| 40-45 | **Cierre.** Cada grupo escribe **una propuesta** para la plaza | Propuesta en una cartulina; se guarda para el Plenari si la Paeria confirma el canal |

### Preguntas para debatir

1. Si la decisión deja la plaza más limpia, pero los niños y niñas no pueden jugar a la pelota, ¿la decisión es buena? ¿Para quién?
2. ¿Por qué la ordenanza prefiere hablar y mediar antes que multar? ¿Qué cambia?
3. ¿Hay alguien que no ha podido decidir en la plaza? ¿Quién?
4. ¿Se puede tener razón y, aun así, perjudicar a otra persona sin querer?
5. ¿Qué harías si dos personas quieren usar el mismo banco a la misma hora?

### Conexión con el Plenari dels Infants i Joves

- La propuesta de cierre es el material que el grupo podría llevar al Plenari, que es un espacio del Pacte (ámbito educativo).
- **No está en las fuentes** cómo llegan las propuestas del aula al Plenari ni si hay un procedimiento para centros. Confirmarlo con la Paeria antes de prometerlo en el aula.

---

## 4. Cuidado y seguridad

- **Sin datos personales de menores.** No se piden nombres, edades exactas, direcciones, centros ni correos. Tampoco fotos.
- **Sin registro.** El modo infantil no pide cuenta ni guarda perfiles de quien juega.
- **Sin chat libre.** Solo preguntas sugeridas, cerradas, que el sistema responde. Así no se puede escribir a la IA lo que se quiera.
- **Textos revisados antes de publicarlos.** Hoy el juego no tiene filtro de salida (ver `demo.md`, sección 5). Para el modo infantil, todos los textos de la IA deben salir de una **caché revisada a mano** (precache), no de una llamada en vivo.
- **Sin estereotipos.** Los personajes describen necesidades, no colectivos. Ningún personaje es «el problema». Revisión específica con esta regla antes de cada demo.
- **Protección de datos de menores:** no está en las fuentes del proyecto. Consultar antes de usar el modo con alumnado real.

---

## 5. Guion de demo de 90 segundos (propuesto)

Requiere el modo infantil implementado y un selector de modo. La pantalla de título y el selector no existen todavía (ver `README.md`, «Pendiente»).

| Tiempo | Qué se ve | Qué se dice | Punto del PDF |
| --- | --- | --- | --- |
| 0:00-0:10 | Pantalla de título; se elige «Modo infantil» | «Esta es la misma plaza, pero contada desde la infancia.» | - |
| 0:10-0:30 | Situación K01; se elige una opción | «Esta decisión mejora la limpieza, pero los niños y niñas se quedan sin dónde jugar.» | 1, 3 |
| 0:30-0:50 | Barras por personaje: cambian Diversión, Seguro y Amigos | «Misma decisión, distintas experiencias.» | 2, 4 |
| 0:50-1:10 | Situación K02 en otra zona de la plaza; el jurado elige la opción | «Ninguna opción deja a todo el mundo contento.» | 1, 3, 4 |
| 1:10-1:25 | Textos de «El Diari dels Petits» (de la caché revisada) | «Los textos los escribe la IA a partir de estos números. El motor decide los números.» | 5 |
| 1:25-1:30 | Cambio al modo adulto | «Mismo motor, otro público.» | - |

**Riesgo honesto:** en 90 segundos no hay tiempo para las dos situaciones y los cinco puntos del PDF si el jurado pregunta. Si hay poco tiempo, mostrar las dos situaciones y el texto de la IA, y dejar el resto en la demo adulta (`demo.md`).

---

## 6. Pendiente

- [ ] **K01-K24** sin redactar: `situaciones-infantiles.json` está vacío. Redactar, marcar `validado: false` y revisar con alguien de Lleida.
- [ ] **C1-C6** sin definir. Proponer rasgos, necesidades y perfil que representan (P10 y otros perfiles), sin estereotipos.
- [ ] **Frase del Plenari** «centrado este año en civismo y seguridad»: no verificada. Confirmar en paeria.cat o convivencia@paeria.cat.
- [ ] **Texto oficial de la ordenanza:** solo tenemos la noticia de naciodigital.cat. Leer el texto aprobado antes de citar el artículo sobre menores de 12 años.
- [ ] **Nombre «El Diari dels Petits»:** propuesta, no decidida.
- [ ] **Idioma:** castellano o catalán. Lleida trabaja en catalán; `interfaz.md` tiene el catalán como pendiente. Decidir antes de escribir los textos.
- [ ] **Indicadores infantiles:** comprobar que `actividad`, `limpieza`, `convivencia` e `inclusion` existen en `indicadores.json`. `seguridad_dia` sí existe.
- [ ] **Precache de textos infantiles** con revisión humana (`ia.md` y `demo.md`).
- [ ] **Selector de modo** y pantalla de título.
- [ ] **Protección de datos de menores:** revisión legal, fuera de las fuentes.
- [ ] **Prueba con alumnado real:** la sesión de 45 minutos no se ha probado con nadie.
