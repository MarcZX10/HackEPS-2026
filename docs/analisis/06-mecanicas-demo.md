# 06 · Mecánicas, situaciones y estrategia de demo

> **Histórico.** Análisis previo a la construcción, del primer commit del repositorio (28/11/2026). No describe el juego actual: su estado está en [docs/README.md](../README.md) y en [docs/juego/](../juego/README.md).

**Reto:** HackEPS 2026 · Ajuntament de Lleida · «Convivència en joc»
**Ámbito:** diseño de juego y estrategia. Sin código.
**Aviso sobre los datos:** el reto no proporciona datasets. Todas las cifras de este documento son de diseño y ficticias. No describen incidencias reales ni datos oficiales de Lleida.

---

## 0. Resumen

- **Concepto:** un barrio ficticio, inspirado en una ciudad mediana como Lleida pero sin reproducir ningún espacio concreto. La persona jugadora gestiona durante 6 turnos («semanas») un presupuesto limitado y decide ante situaciones de convivencia. Cada decisión mueve indicadores globales y la satisfacción de cada perfil de forma distinta.
- **Regla de oro:** no existe opción perfecta. Toda medida beneficia a unos perfiles y perjudica a otros. El juego no da una nota de «buen ciudadano»: muestra un **mapa de equilibrios** y un **informe de consecuencias** por perfil.
- **Demo (3–5 min):** dos situaciones fijas (S01, botellón nocturno, y S03, patinetes en la acera), cinco perfiles, decisiones en vivo, efectos diferenciados y la IA visible en tres puntos: generar texto de situación, generar reacciones de perfiles y analizar una decisión escrita en lenguaje libre.
- **Principio técnico:** los números de efecto salen de una **tabla de reglas fija y auditable**. La IA escribe textos, variantes y reacciones, pero no decide cuánto sube o baja un indicador. Así la demo es reproducible y se puede explicar al jurado.

---

## 1. Principios de diseño

1. **Sin moraleja ni villanos.** Ningún perfil es «el problema». Jóvenes, comerciantes y vecindario tienen razones. La opción «prohibir todo» existe y tiene coste real (actividad, inclusión, satisfacción de otros perfiles).
2. **Consecuencias visibles y con retardo.** Una decisión no siempre se nota en el turno siguiente. Algunas tardan 1–3 turnos y algunas se desgastan (habituación, M11).
3. **Información parcial.** Antes de decidir, cada perfil se lee desde su propio punto de vista. Es la base de «ponerse en la piel» (M7).
4. **Género, accesibilidad y diversidad generacional presentes** en perfiles y situaciones, no como capa añadida.
5. **Sin datos personales ni estigmas.** Perfiles arquetípicos y ficticios. Las personas en situación de vulnerabilidad se tratan con cuidado (ver S07).

---

## 2. Catálogo de mecánicas

Coste estimado para un equipo de 4 en 24 h: **B** = bajo (≤ 2 h), **M** = medio (2–5 h), **A** = alto (> 5 h).

| ID | Mecánica | Qué hace | Lo que enseña | Coste | En la demo |
|---|---|---|---|---|---|
| M1 | Presupuesto limitado | Cada medida cuesta € ficticios; el presupuesto se renueva cada turno | Priorizar es renunciar a algo | B | Sí |
| M2 | Trade-offs explícitos | Cada opción muestra «gana / pierde» por perfil antes de confirmar | Toda decisión tiene un precio | B | Sí |
| M3 | Mapa de calor de satisfacción | Rejilla zonas × perfiles, con color según satisfacción; cambia tras cada decisión | Quién se beneficia y quién queda fuera, de un vistazo | M | Sí |
| M4 | Ciclo día/noche | Algunas situaciones solo ocurren de noche; la seguridad percibida depende de la franja | El espacio no es el mismo a todas horas ni para todas las personas | M | Opcional |
| M5 | Efectos retardados | Una medida tarda 1–3 turnos en notarse (p. ej., mediación) | La política pública no es inmediata | M | Sí (S01) |
| M6 | Eventos aleatorios | Con probabilidad y condiciones aparece un evento (lluvia, fiesta, obra, queja vecinal) que altera una situación | Adaptarse a lo imprevisto; rejugabilidad | M | Sí (un evento) |
| M7 | Ponerse en la piel | Antes de decidir, la situación se muestra desde un perfil (texto e indicadores propios) | Empatía con perspectivas distintas | B | Sí |
| M8 | Modo mediador | Dos perfiles en conflicto; se gana si ambos superan su umbral. La IA propone compromisos y la persona los valida | Negociar, no imponer | M | Versión ligera (S01) |
| M9 | Cooperativo vs. competitivo | Cooperativo: todos comparten indicadores globales. Competitivo: cada perfil tiene objetivo propio | Discutir objetivos en conflicto | M (coop.) / A (comp.) | Solo cooperativo |
| M10 | Confianza del vecindario | Sube si la medida es transparente y tiene alternativa; baja si se impone sin explicar | Cómo se hace algo también importa | M | Opcional |
| M11 | Habituación | Repetir la misma medida reduce su efecto y aumenta la sensación de castigo | Las soluciones de «más de lo mismo» se agotan | B | Opcional |
| M12 | Informe de consecuencias | Al final: texto por perfil («qué ha cambiado para ti») y una pregunta de reflexión. Sin nota única | Cerrar el aprendizaje | B | Sí |
| M13 | Testimonio generado | La IA redacta una frase en primera persona por perfil según el resultado | Humaniza los datos; uso real de IA | M | Sí |

**MVP recomendado para la demo:** M1, M2, M3, M5 (un caso), M6 (un evento), M7, M8 (versión ligera), M12, M13.
**Dejar fuera si el tiempo aprieta:** M9, M10, M11 y M4.

---

## 3. Perfiles de ciudadanía

Cinco perfiles en la demo y tres de reserva. Cada uno tiene lo que valora, lo que le molesta y los indicadores que más pesan en su satisfacción.

| Perfil | Valora | Le molesta | Pesos principales |
|---|---|---|---|
| **P1 · Vecindario de bloque** | Descanso, tranquilidad, limpieza de portal y calle | Ruido nocturno, basura, aglomeraciones | Ruido (alto), limpieza, convivencia |
| **P2 · Joven (16–25)** | Espacio de encuentro, actividad, ocio asequible, sentirse tenido en cuenta | Prohibiciones sin alternativa, vigilancia constante, falta de lugares | Actividad, inclusión, uso del espacio |
| **P3 · Comerciante de bajos y terrazas** | Clientela, visibilidad, poder trabajar sin trabas | Cortes de calle, cambios sin aviso, clientela que se va | Actividad, coste, uso del espacio |
| **P4 · Persona que vuelve de noche** | Sentirse segura, luz, transporte, rutas despejadas | Grupos intimidantes, calles a oscuras, sentirse sola | Seguridad percibida (noche), inclusión |
| **P5 · Persona mayor o con movilidad reducida** | Aceras libres, bancos, rebajes, poder cruzar sin prisa | Obstáculos (patinetes, bicis, terrazas), obras, escalones | Inclusión, accesibilidad, convivencia |

**Reserva:**
- **P6 · Familia con criaturas:** parques limpios y seguros, sin excrementos ni coches en la acera.
- **P7 · Persona en bici o patinete:** carril y aparcamiento claros.
- **P8 · Persona en situación de calle** (opcional, con mucho cuidado): sus indicadores son inclusión y convivencia. No se presenta como problema.

**Nota de diseño:** los perfiles son **arquetipos**, no retratos de personas reales. Sus frases se escriben en primera persona y se revisan para que ninguno sea una caricatura.

---

## 4. Indicadores

| Indicador | Rango | Qué mide | Cómo se mueve (ejemplo) |
|---|---|---|---|
| Convivencia | 0–100 | Calidad general de la convivencia entre perfiles | La mediación bien hecha la sube; la prohibición sin alternativa la baja |
| Satisfacción (por perfil) | 0–100 cada uno | Lo que cada perfil siente con el barrio | Media ponderada de sus indicadores (§5) |
| Seguridad percibida | 0–100, por franja (día/noche) | Sensación de seguridad, no estadística delictiva | La luz y la presencia de personal la suben; los grupos sin control la bajan |
| Inclusión | 0–100 | Si el espacio es usable por personas con necesidades distintas | Rebajes, bancos y pasos libres la suben; obstáculos la bajan |
| Actividad | 0–100 | Vida del espacio: uso, comercio abierto, encuentros | Terrazas, eventos y horarios amplios la suben; cierres la bajan |
| Ruido | 0–100 (menos es mejor) | Ruido percibido en horario de descanso | Limitar horario lo baja; escenario sin control lo sube |
| Limpieza | 0–100 | Estado de calles y parques | Campañas lentas; limpieza frecuente, rápida y cara |
| Coste | € ficticios | Presupuesto restante del turno | Cada medida lo consume |
| Uso equilibrado del espacio | 0–100 | Que ningún uso (terraza, skate, coche, perro) monopolice el espacio | Una zona canina o una terraza grande lo bajan si no hay reparto |

**Por qué no hay un «índice de civismo» único:** un número único invita a optimizar y borra el aprendizaje. El jurado busca ver equilibrios, así que el juego enseña los indicadores por separado.

---

## 5. Modelo de datos (conceptual, sin código)

Los efectos de las opciones van de **−3 a +3** por indicador y por perfil.

**Perfil:** identificador, nombre, descripción en primera persona, pesos por indicador (suman 100), umbral de línea roja por indicador, frase base para el testimonio (M13).

**Indicador:** identificador, nombre, rango, sentido (más es mejor o peor), franja (general, día o noche).

**Zona:** identificador, nombre ficticio, tipo (plaza, parque, calle, paseo), franjas activas, valores base de indicadores.

**Situación:** identificador, zona, franja horaria, perfiles afectados, descripción (2–3 frases), texto por perfil (qué percibe cada uno), opciones (mínimo 3), eventos que pueden aparecer, requisitos (turno y presupuesto mínimos).

**Opción:** identificador, situación, texto, coste, retardo en turnos, efectos (pares indicador/perfil con su delta), efecto secundario (texto y delta), si aplica habituación, requisitos.

**Evento:** identificador, probabilidad, condiciones (turno, zona, franja), efecto sobre una situación o sobre indicadores, texto.

**Estado de partida:** turno actual, presupuesto restante, indicadores por zona, satisfacción por perfil, medidas activas con turnos restantes, historial de decisiones, eventos aplicados.

**Decisión registrada:** turno, situación, opción elegida (o texto libre, si lo hubo), perfiles afectados y deltas aplicados. Sirve para el informe final y para que la IA analice patrones.

**Regla de satisfacción (en texto):** la satisfacción de un perfil es la media ponderada de sus indicadores con sus pesos. Si un indicador de línea roja cae por debajo de su umbral, la satisfacción se limita a un techo y el informe lo señala. Así el juego no se «arregla» subiendo solo un indicador.

### Qué hace la IA y qué no

| Función de IA | Entrada | Salida | ¿Decide números? | Riesgo y control |
|---|---|---|---|---|
| Generar variantes de situación | Plantilla + zona + franja | Texto nuevo con las mismas opciones y efectos | No | Deriva de tono → plantillas cerradas y revisión |
| Simular reacciones de perfiles | Decisión + estado + perfiles | Testimonio corto por perfil | No | Estereotipos → instrucciones de tono y perfiles revisados |
| Analizar decisión en texto libre | Frase de la persona jugadora | Opción más cercana + explicación | Solo mapea a una opción existente | Mapeo erróneo → confirmación de la persona |
| Proponer compromisos (M8) | Dos perfiles en conflicto | Dos o tres compromisos con su coste | No (los efectos vienen de la tabla) | Compromisos irreales → lista cerrada de medidas válidas |
| Resumen de consecuencias | Historial de decisiones | Informe en lenguaje natural | No | Inventar hechos → resumen solo sobre datos del estado |

**Principio:** el reto exige que la IA sea parte real de la propuesta y no algo decorativo. Por eso forma parte de la experiencia, pero la lógica de consecuencias es determinista y auditable.

---

## 6. Situaciones (14)

Lugares ficticios, inspirados en espacios urbanos comunes. Ningún dato oficial ni incidencia real. Leyenda de efectos: **+** mejora, **−** empeora, **=** sin cambio; entre paréntesis, el retardo en turnos.

### S01 · Botellón en la plaza del barrio (noche de viernes) — *demo*
- **Franja:** noche. **Perfiles:** P1, P2, P3, P4.
- **Situación:** un grupo numeroso de jóvenes ocupa la plaza hasta la madrugada. Hay ruido y vasos en el suelo. Un vecino llama a la policía local. Una persona que vuelve del trabajo cruza la plaza y se siente incómoda.
- **Opciones:**
  - **A. Patrulla policial intensiva.** P4 seguridad +2; convivencia +1; ruido −1 de inmediato; P2 −2 (sensación de vigilancia); coste alto. Habituación (M11): si se repite cada noche, el efecto baja a la mitad.
  - **B. Mediación de calle y punto de ocio nocturno.** Convivencia +2 (2); P2 +2 (2); P1 +1; ruido −1 (1); coste medio. Requiere educadores: sin ellos, la opción no está disponible.
  - **C. No intervenir.** Coste cero. P1 −2 y ruido +1 de inmediato; convivencia −1; P4 −1 (sensación de no estar protegida).
- **Trade-off clave:** A protege a P1 y P4 pero aleja a P2. B cuesta más tiempo y no da resultado en el turno. C no cuesta nada y sale cara a P1 y P4.
- **Evento posible (M6):** lluvia que traslada al grupo al portal de un comercio (P3 −1 si no hay plan).

### S02 · Terrazas que ocupan toda la acera
- **Franja:** día y tarde. **Perfiles:** P3, P5, P1, P2.
- **Situación:** tres bares ocupan la acera con mesas y quedan 60 cm libres. Una persona en silla de ruedas no puede pasar. El comercio pide más espacio.
- **Opciones:**
  - **A. Ampliar terrazas.** Actividad +2; P3 +2; P5 −3; uso equilibrado −2; coste bajo.
  - **B. Paso libre obligatorio y terraza reducida.** P5 +2; inclusión +2; P3 −1; actividad =; coste medio (señalización y revisión de licencias).
  - **C. Terrazas en plaza o calzada con horario.** Actividad +1 (1); P5 +1; P3 +1; coste alto (obra y permisos); ruido 0 o +1 según zona.
- **Trade-off clave:** A da vida y ventas al comercio a costa de quien no puede pasar. B protege el paso pero resta ingresos. C es la más equilibrada pero la más cara y lenta.

### S03 · Patinetes en mitad de la acera (tarde de sábado) — *demo*
- **Franja:** día. **Perfiles:** P5, P2, P6, P3.
- **Situación:** decenas de patinetes de alquiler aparcados en la acera de un paseo. Un hombre mayor con bastón tropieza. Una familia con cochecito tiene que cruzar por la calzada.
- **Opciones:**
  - **A. Zonas de aparcamiento marcadas y multa por dejarlos fuera.** Inclusión +2 (1); P5 +2; P2 −1 (percibe castigo); P6 +1; coste medio.
  - **B. Multas a usuarios que los dejan fuera de zona.** Convivencia +1 de inmediato; P2 −2; P5 +1, pero los patinetes se desplazan a otra acera (efecto de desplazamiento); coste bajo.
  - **C. Zona sin patinetes en el paseo.** Inclusión +2; P5 +2; P2 −2 (pierde servicio); actividad −1; coste bajo. Requiere acuerdo con la empresa operadora (a confirmar).
- **Trade-off clave:** A es la más completa pero exige señalización u obra. B castiga a quien usa el servicio sin resolver dónde aparcar. C es rápida y quita el problema en ese punto, pero desplaza el conflicto y penaliza a un perfil.

### S04 · Excrementos de perro en el área infantil
- **Franja:** día. **Perfiles:** P6, P1, P2, P3.
- **Situación:** en el área de juegos hay excrementos. El dispensador de bolsas está vacío. Algunas personas con perro se quejan de que no hay zona para sus animales.
- **Opciones:**
  - **A. Campaña y dispensadores de bolsas.** Limpieza +1 (2); P6 +1; coste bajo.
  - **B. Multa generalizada.** Limpieza +1 (1); P6 +1; P2 =; P3 =; si se aplica sin campaña, confianza −1 (M10); coste bajo.
  - **C. Zona canina delimitada en otro punto del parque.** Uso equilibrado +2; P6 +2; P1 −1 (perros en otro sitio con ruido); coste medio; ocupa espacio que antes usaba P2.
- **Trade-off clave:** la solución barata es lenta. La más efectiva quita espacio a otros usos.

### S05 · Ruido nocturno de un local de música en planta baja
- **Franja:** noche. **Perfiles:** P1, P3, P2, P4.
- **Situación:** un local con música sigue con directo pasadas las 2 h. Los vecinos no duermen. El propietario dice que es el único ingreso del fin de semana.
- **Opciones:**
  - **A. Limitar el horario del local.** Ruido −3 (1); P1 +3; P3 −2; actividad −1; coste bajo.
  - **B. Subvención para insonorizar.** Ruido −2 (3); P1 +1; P3 +1; coste alto.
  - **C. Mesa de mediación (vecindario, propietario, Ajuntament).** Convivencia +2 si hay acuerdo (la probabilidad depende de la confianza); P1 +1; P3 =; coste bajo, pero tarda 2 turnos.
- **Trade-off clave:** A resuelve el problema del vecindario pero hunde el negocio. B sirve a todos pero es lenta y cara. C funciona si hay confianza y tiempo.

### S06 · Iluminación de un parque de noche
- **Franja:** noche. **Perfiles:** P4, P1, P6, P2.
- **Situación:** el parque tiene zonas a oscuras y P4 evita cruzarlo. Los vecinos de enfrente se quejan de la luz que entra por la ventana.
- **Opciones:**
  - **A. Iluminación alta y uniforme.** Seguridad percibida (noche) +3; P4 +3; P1 −2; coste medio.
  - **B. Iluminación baja en puntos clave y en caminos.** Seguridad +1 (1); P4 +2; P1 +1; coste medio.
  - **C. Apagado nocturno para ahorrar.** Coste −; seguridad −3; P4 −3; P1 +1.
- **Trade-off clave:** la seguridad percibida suele subir con más luz, y la comodidad del vecindario, con menos. B busca el punto medio.

### S07 · Bancos de la plaza: ¿para quién se diseñan?
- **Franja:** todo el día. **Perfiles:** P5, P8 (opcional), P1, P2.
- **Situación:** los vecinos piden acabar con el uso de tumbarse en los bancos. El juego asume que hay presupuesto para rediseñar la plaza. Una persona mayor se queja de que no hay sitio para sentarse.
- **Opciones:**
  - **A. Bancos con separadores individuales.** Evita tumbarse; inclusión −2; P5 −2; P1 +1; coste medio.
  - **B. Bancos accesibles con respaldo y altura adecuada, sin separadores.** P5 +2; inclusión +2; P1 =; coste bajo.
  - **C. Bancos accesibles, sombra y punto de agua.** P5 +2; P8 +2 (si se incluye); inclusión +2; P1 =; coste medio.
- **Nota de diseño:** es la situación más delicada. El juego debe mostrar que la «arquitectura hostil» (diseñar para que nadie se quede) tiene coste en inclusión y no es neutral. No debe presentar a P8 como problema.

### S08 · Paso de peatones sin rebaje y obras
- **Franja:** día. **Perfiles:** P5, P3, P1, P2.
- **Situación:** un paso de peatones no tiene rebaje y cruzar con cochecitos o sillas de ruedas es peligroso. Las obras cortarían una calle comercial durante dos turnos.
- **Opciones:**
  - **A. Obra completa ahora.** Inclusión +3 (2); P5 +3 (2); P3 −3 durante la obra; actividad −2 durante dos turnos; coste alto.
  - **B. Obra por fases, de noche.** Inclusión +2 (3); P5 +1; P3 −1; coste medio.
  - **C. Anunciar obras pendientes sin actuar.** Coste cero; P5 −2 (sensación de desatención); inclusión =; P3 =.
- **Trade-off clave:** el coste de la obra se nota en el comercio y se reparte en el tiempo. No actuar tiene coste en confianza y en personas que no pueden cruzar.

### S09 · Grafitis en el muro del skatepark y en una fachada de comercio
- **Franja:** día. **Perfiles:** P2, P3, P1, P5.
- **Situación:** grafitis en el muro del skatepark (firmas y mensajes), en la fachada de una tienda y en un portal.
- **Opciones:**
  - **A. Borrado y limpieza.** Limpieza +2; P2 −2; P3 +1; coste bajo. Si se repite, habituación (M11).
  - **B. Mural legal con convocatoria a artistas jóvenes.** P2 +2 (1); P3 +1 (si el mural no es en fachada privada); P1 =; coste medio; requiere permisos.
  - **C. Vigilancia con cámaras.** Seguridad percibida +1 (día y noche); P2 −2 (sensación de vigilancia); P4 +1; coste medio-alto.
- **Trade-off clave:** A es la más barata pero la menos visible. B da voz a jóvenes y necesita tiempo y permisos. C sube la seguridad percibida pero genera rechazo en quien se siente vigilado.

### S10 · Skatepark y ruido en el bloque de al lado
- **Franja:** tarde. **Perfiles:** P2, P1, P5, P6.
- **Situación:** el skatepark se usa de 9 h a 23 h. El ruido molesta a vecinos y a familias con bebés. Los jóvenes dicen que es el único sitio donde practicar.
- **Opciones:**
  - **A. Horario de uso hasta las 21 h.** Ruido −2 (1); P1 +2; P2 −2; coste bajo.
  - **B. Trasladar a una zona sin viviendas cerca.** P2 +1; P1 +3; coste alto; retardo 3.
  - **C. No cambiar nada y mediar con vecinos.** Convivencia +1 si la mediación funciona (probabilidad según confianza); ruido =; coste bajo.
- **Trade-off clave:** el ruido se reparte entre quien lo produce y quien lo sufre. La solución de horario es la más inmediata y la más impopular entre los jóvenes.

### S11 · Mercadillo semanal que corta una calle
- **Franja:** mañana (sábado). **Perfiles:** P3, P5, P1, P6.
- **Situación:** el mercadillo ocupa una calle entera. Los comercios fijos no pueden cargar. Una persona con movilidad reducida no llega a su portal. Hay quejas por el ruido de las furgonetas al montar.
- **Opciones:**
  - **A. Trasladar a otra plaza.** P5 +1 (si la plaza es accesible); P3 −1 (menos visibilidad); uso equilibrado +2; coste medio.
  - **B. Reducir puestos y dejar paso libre.** P5 +2; P3 −1; actividad −1; coste bajo.
  - **C. Cierre de calle solo unas horas.** P5 +1; P1 +1; P3 =; coste bajo; más complejo de gestionar.
- **Trade-off clave:** ninguna opción deja contentos a todos los puestos y comercios. La cuestión es qué perfiles se priorizan y cómo se comunica.

### S12 · Fiestas mayores con música hasta tarde
- **Franja:** noche (evento). **Perfiles:** P1, P2, P3, P4, P6.
- **Situación:** las fiestas piden un escenario en la plaza hasta las 4 h. El vecindario quiere descanso y la hostelería quiere más aforo. Hay una propuesta de actividades de día para familias.
- **Opciones:**
  - **A. Horario ampliado y escenario sin control.** Actividad +3; P3 +3; ruido −3; P1 −3; convivencia −1.
  - **B. Escenario con control de sonido y aforo.** Actividad +2; ruido −1; P1 =; coste medio; requiere control técnico.
  - **C. Programación de día para familias y mayores, noche limitada.** Inclusión +2; P6 +2; P5 +1; actividad +1; P2 −1; coste medio.
- **Trade-off clave:** la fiesta es un momento de vida del barrio y también de ruido. La decisión es cuánto ruido se acepta y cuándo.

### S13 · Bicis por la acera de un parque con gente mayor
- **Franja:** tarde. **Perfiles:** P7, P5, P6, P1.
- **Situación:** la vía ciclista termina en el parque y las bicis siguen por la acera. Hay sustos y quejas de personas mayores.
- **Opciones:**
  - **A. Señalización y bolardos en el cruce.** Convivencia +1; P5 +1; P7 −1 (menos paso directo); coste bajo.
  - **B. Prolongar el carril bici por la calzada.** P7 +3 (2); P5 −1 si no hay separación física; coste alto.
  - **C. Multas por ir por la acera.** P5 +1; P7 −2; coste bajo; efecto de castigo.
- **Trade-off clave:** más movilidad sostenible y más espacio para quien va en bici, con riesgo para quien camina despacio.

### S14 · Transporte nocturno hasta casa
- **Franja:** noche (1–5 h). **Perfiles:** P4, P2, P1, P3.
- **Situación:** las últimas salidas de bares dejan a grupos de jóvenes y a personas que vuelven de trabajos nocturnos sin transporte. Hay quejas por gritos en la calle a las 4 h.
- **Opciones:**
  - **A. Bus nocturno ampliado.** P4 +2; P2 +2; coste alto y permanente a lo largo de los turnos.
  - **B. Taxi compartido o con descuento nocturno.** P4 +1; P2 +1; coste medio; depende de acuerdo con operadores.
  - **C. Campaña de «vuelve con cuidado» y puntos de encuentro.** P4 +1 (1); convivencia +1; coste bajo; efecto menor y lento.
- **Trade-off clave:** el transporte es lo que más personas usan, pero es lo más caro y permanente. La campaña es barata, pero depende de que cambie el comportamiento.

---

## 7. Estrategia de demo (3–5 min)

**Objetivo:** que el jurado entienda en 5 minutos que cada decisión tiene un precio y que ese precio no lo paga todo el mundo igual.

| Tiempo | Qué se ve | Qué se dice | Qué hace la IA |
|---|---|---|---|
| 0:00–0:20 | Pantalla de inicio con los 5 perfiles | «Un barrio, cinco personas, un presupuesto.» | — |
| 0:20–0:50 | S01 (botellón), contada desde P4 (M7) | Lectura de la situación desde una perspectiva concreta | Genera el texto de la situación (pregenerado y validado) |
| 0:50–1:30 | Se elige la opción B; se muestra el mapa de calor | «Esto cuesta y el efecto no es inmediato.» | Analiza una decisión escrita en lenguaje libre (si el jurado la pide) |
| 1:30–2:00 | Reacciones de P1 y P2 | Dos perfiles reaccionan de forma distinta | Genera los testimonios por perfil (M13) |
| 2:00–2:40 | S03 (patinetes) | El trade-off con P2 se hace visible | Propone un compromiso con su coste (M8) |
| 2:40–3:10 | Mapa de calor tras dos turnos | Dónde ha subido y dónde ha bajado | Resumen de consecuencias |
| 3:10–3:40 | Informe final (sin nota única) | Una pregunta de reflexión para la sala | Informe en lenguaje natural |
| 3:40–5:00 | Cierre y escalado | Qué faría falta para usar datos reales (sin prometer que ya se tienen) | — |

**Recomendaciones:**
- La demo se hace **en vivo** con un flujo fijo y dos situaciones preparadas. Todo lo demás es extra.
- Las frases de la presentación se fijan antes. La IA no debe improvisar nada que no se haya probado.
- El momento «en la piel de P4» o P5 es lo que más se recuerda.
- Terminar con una pregunta: el público recuerda mejor una pregunta que una cifra.
- La versión de 3 minutos sale de la misma demo cortando los tramos 2:40–3:10 y 3:40–5:00.

---

## 8. Lo que probablemente valorará el jurado (inferencia)

El PDF del reto no publica criterios de puntuación. Lo siguiente es una **inferencia** a partir del texto del reto; conviene confirmarla con la organización si hay ronda de preguntas.

| Criterio probable | Qué hay que demostrar | Cómo |
|---|---|---|
| Relación con el reto | Convivencia, uso del espacio público, perspectivas diferentes | Perfiles y situaciones en el mismo barrio |
| IA real, no decorativa | Que la IA participa en la experiencia | Tres usos visibles (§5) y explicación de qué decide la IA y qué no |
| Producto funcional | Que funciona en vivo, no es un mockup ni un vídeo | Demo en vivo; grabación solo como respaldo |
| Aprender experimentando | Que las decisiones tienen consecuencias en el sistema | Mapa de calor y efectos retardados |
| Perspectivas diferenciadas | Que cada perfil recibe un efecto distinto | Tres o más perfiles con efectos distintos en cada situación |
| Tono | No moralizar ni estigmatizar | Ningún perfil es «el problema»; no intervenir también tiene coste |
| Viabilidad | Cómo se usaría en un ayuntamiento | Datos ficticios hoy; qué faría falta (a confirmar); sin datos personales |
| Claridad | Entender el juego en 30 segundos | Pantalla de inicio clara y guion de demo |

**Preguntas que conviene tener preparadas:**
- *¿Los números son reales?* No. Son de diseño, con reglas explícitas, y se dice así.
- *¿Qué datos usaríais?* Hoy ninguno. Con datos reales haría falta confirmarlo con el Ajuntament.
- *¿Por qué IA?* Para generar variantes y reacciones y para mapear decisiones libres. La lógica de consecuencias es fija.
- *¿Se puede ganar?* No hay opción perfecta. El informe muestra equilibrios.

---

## 9. Riesgos de la demo y plan de contingencia

| Riesgo | Prob. | Impacto | Mitigación | Plan B |
|---|---|---|---|---|
| Fallo o límite de cuota de la API de IA | Media | Alto | Cachear salidas validadas por situación y perfil | Modo «IA pregenerada»: la demo sigue con textos guardados |
| Wifi del recinto caído | Media | Alto | Todo en local en el portátil | Móvil con datos como respaldo |
| Salida de IA inapropiada o estereotipada | Baja-media | Alto | Plantillas cerradas, instrucciones de tono, revisión de las 14 situaciones | Textos fijos en las dos situaciones de la demo |
| Efectos incoherentes (un perfil sube de golpe) | Media | Medio | Tabla de reglas fija; tres pruebas manuales del flujo completo | Ocultar el detalle numérico y mostrar solo el mapa de calor |
| La demo se alarga | Alta | Medio | Cronómetro y dos situaciones fijas | Saltar al informe final |
| Fallo de la interfaz en directo | Media | Alto | Ensayos completos antes de presentar | Grabación de respaldo, solo para ese caso |
| El alcance crece | Alta | Alto | MVP congelado a las 12 h | Quitar M9–M11 |
| Datos personales en la demo | Baja | Alto | Sin registro ni datos reales | — |
| Ruido en la sala que tapa la voz | Media | Bajo | Subtítulos en pantalla | Micrófono para la presentación |

---

## 10. Reparto de trabajo (equipo de 4)

Los roles se asignan según fortalezas. Esta es la propuesta:

| Rol | Responsabilidad principal | Entregable |
|---|---|---|
| **R1 · Diseño de juego y contenido** | Situaciones, opciones, textos de perfiles, tabla de efectos, guion de demo | Tabla de situaciones y efectos cerrada a las 3 h; revisión de tono |
| **R2 · Motor del juego** | Estado, turnos, retardos, eventos, cálculo de satisfacción | Motor con las dos situaciones de la demo a las 10 h |
| **R3 · Interfaz** | Pantalla de inicio, perfiles, decisiones, mapa de calor, informe final | Flujo completo navegable a las 16 h |
| **R4 · IA e integración** | Variantes, reacciones, análisis de decisión libre, cachés | Tres usos de IA integrados a las 18 h; plan B listo |

Todos: pruebas de la demo, ensayos del guion y presentación.

**Calendario orientativo (24 h):**

| Horas | Hito |
|---|---|
| 0–3 | Congelar perfiles, indicadores, las dos situaciones de demo, tabla de efectos y MVP |
| 3–10 | Motor e interfaz sin IA; S01 y S03 jugables |
| 10–16 | Mapa de calor, perfiles, eventos e informe final; aún sin IA |
| 16–20 | IA integrada (tres usos), cachés y modo pregenerado |
| 20–22 | Congelación de código; al menos tres ensayos con cronómetro |
| 22–24 | Ensayos finales, corrección de textos y grabación de respaldo |

Si a las 16 h no hay flujo completo, se recorta a una situación completa antes que añadir más.

---

## 11. Supuestos y preguntas abiertas

**Supuestos de este documento (cambiables):**
- Barrio ficticio; calles y plazas con nombres genéricos.
- Cinco perfiles en la demo (P1–P5) y tres de reserva.
- Catorce situaciones; dos fijas para la demo (S01 y S03).
- Efectos en escala de −3 a +3.
- Idioma de la interfaz: catalán o castellano, a decidir al inicio. Como el reto lo publica el Ajuntament de Lleida, conviene valorar el catalán como idioma principal.

**Preguntas abiertas (no verificadas):**
- Normativa municipal de paso libre mínimo, horarios de ruido vigentes y licencias de terrazas. No se han consultado: los valores de la demo son de juego. Se pueden contrastar con el Pacte per la Convivència i el Civisme y con las ordenanzas municipales.
- Acuerdos con operadores de patinetes o bicis: si se quiere citar un caso real, hay que verificarlo.
- Canales de quejas que ya usa el Ajuntament: el reto no los describe y aquí no se han supuesto.
