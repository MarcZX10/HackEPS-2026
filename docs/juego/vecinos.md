# Vecinos: modelo completo

Estado: alineado con el código a 29/11/2026.

Hay dos tipos de persona en la partida:

- **Protagonistas**: 40 vecinos ficticios en `docs/datos/vecinos.json`, con historia escrita a mano y conversación con la IA.
- **Residentes**: 1.200 personas generadas en `src/motor/poblacion.ts` y `habitantes.ts`, con ficha propia pero sin historia escrita ni conversación.

Este documento describe el modelo de los protagonistas y dice en qué se parecen los residentes (sección 7). Cómo se generan los residentes, y el cálculo de su estado, está en [motor.md](motor.md), sección 18.

Son individuos, no colectivos. Un vecino pertenece a **un perfil** (P1 a P17), que fija qué le importa, y sus rasgos fijan cómo lo vive. Las fórmulas están en `src/motor/vecinos.ts`. La memoria de las decisiones se suma en `src/motor/simulacion.ts` (ver [motor.md](motor.md), sección 8).

## 1. Dos tipos de persona

Los protagonistas son los que aparecen en las reacciones, en los pensamientos y en las conversaciones. Los residentes forman la población: aparecen en el mapa, en la lista de vecinos y en el ánimo medio y los gráficos de cada selección, junto a los protagonistas.

## 2. Datos de un protagonista (`Vecino` en `tipos.ts`)

| Campo | Contenido |
| --- | --- |
| `id`, `nombre`, `edad`, `pronombres`, `perfil` | Identidad ficticia y perfil (P1 a P17) |
| `zona_casa` | Zona donde vive (Z01 a Z15) |
| `rasgos` | Los 8 de `rasgos.json`, de 0 a 100 |
| `pesos_necesidades` | Peso de cada una de las 6 necesidades en su ánimo. Vienen en los datos, no se derivan del perfil |
| `necesidades` | Valores iniciales de las 6 necesidades |
| `animo` | Ánimo inicial |
| `rutina` | Cuatro tramos `{ franja, zona, lugar, actividad }`, uno por franja (manana, tarde, noche, madrugada) |
| `relaciones` | `{ con, tipo, intensidad }`. Hay 76 en total: 28 de vecindad, 22 de amistad, 14 de tensión, 6 de familia y 6 de trabajo |
| `historia`, `voz`, `preocupacion` | Texto que alimenta a la IA |
| `demo` | `true` en 8 protagonistas: los que se muestran por defecto cuando no hay consell elegido |

El estado de un protagonista en partida (`VecinoEstado`) tiene `necesidades`, `animo`, `memoria` (un solo número) y `ultimoCambio`.

Tipos de relación: `tension` aleja (sección 5.2). Los demás tipos acercan.

La IA recibe los 8 rasgos de cada protagonista (`src/ia/contexto.ts`).

## 3. Los 8 rasgos (`rasgos.json`)

`tolerancia_ruido`, `sociabilidad`, `miedo_noche`, `arraigo`, `paciencia`, `civismo`, `confianza_institucional` y `apertura`, de 0 a 100.

**El motor usa los 8.** Cinco modulan una necesidad (sección 5.1), y `sociabilidad` también entra en los conflictos (sección 6). Los otros tres tienen efecto sobre la memoria y el contagio: `paciencia` y `confianza_institucional` cambian cuánto pesa cada decisión (sección 5.3), y `apertura` suaviza el tirón de las relaciones de tensión (sección 5.2).

## 4. Las 6 necesidades (`necesidades.json`)

Escala de 0 a 100, donde 100 significa cubierta.

| Necesidad | Fuentes (peso) | Rasgo modulador | Franjas que cuentan |
| --- | --- | --- | --- |
| `descanso` | `ruido` −1 (entra como 100 − ruido) | `tolerancia_ruido` | noche y madrugada |
| `seguridad` | `seguridad_dia` 0,4 y `seguridad_noche` 0,6 | `miedo_noche` | todas |
| `social` | `actividad` 0,6 y `convivencia` 0,4 | `sociabilidad` | todas |
| `movilidad` | `uso_espacio` 0,6 y `inclusion` 0,4 | ninguno | todas |
| `entorno` | `limpieza` 0,7 y `convivencia` 0,3 | `civismo` | todas |
| `pertenencia` | `inclusion` 0,5 y `confianza` 0,5 | `arraigo` | todas |

## 5. Fórmulas

### 5.1 Necesidad objetivo (`necesidadesObjetivo`)

1. Se toman los tramos de la rutina que cuentan para esa necesidad. Si la necesidad tiene `franjas`, solo esas. En `descanso` también cuentan noche y madrugada. Si ningún tramo cuenta, se usa toda la rutina.
2. Para cada tramo, se calcula el valor bruto de la zona (`valorDesdeZona`): media ponderada de sus fuentes. Un peso negativo usa `100 − indicador`. Si falta el indicador, vale 50.
3. Se hace la media de los tramos.
4. Ajuste por rasgo: `valor += (rasgo − 50) × MODULADOR`. Luego se recorta a 0..100.

Los moduladores (por punto sobre 50) son: `tolerancia_ruido` +0,4 (descanso), `miedo_noche` −0,4 (seguridad), `sociabilidad` −0,25 (vida social), `civismo` −0,25 (entorno) y `arraigo` +0,2 (pertenencia). Con signo +, el rasgo alto hace que la necesidad se sienta más cubierta. Con signo −, la hace más exigente.

### 5.2 Un turno de vecinos (`recalcularVecinos`)

1. **Suavizado.** `necesidad = 0,6 × anterior + 0,4 × objetivo`.
2. **Ánimo propio.** `animoBase` (media ponderada de las necesidades con `pesos_necesidades`) más `memoria`, recortado a 0..100. Se calcula para todos antes de seguir, así el orden de los vecinos no importa.
3. **Contagio.** Para cada relación con otro protagonista: `tirón = intensidad × (ánimo propio del otro − ánimo propio del vecino)`. Si la relación es de tipo `tension`, el tirón es `−0,5 × intensidad × diferencia`, y si es negativo se multiplica por `1 − apertura / 200` (`factorTension`): la apertura suaviza solo el tirón negativo. El contagio es `0,1 × suma de tirones / suma de intensidades`. Es decir, un 10 % hacia las relaciones normales y un −5 % con las de tensión.
4. **Ánimo final.** `round(propio + contagio)`, recortado a 0..100. `ultimoCambio` es el ánimo final menos el de la semana anterior.
5. **Memoria.** `memoria × 0,8` (`RETENCION_MEMORIA`). Se hace después del paso 2, así que la memoria que cuenta en esta semana es la de antes de decaer.

### 5.3 Memoria

Es un único número por protagonista, no una lista de decisiones. Las decisiones, acciones, eventos y reglas que afectan a un perfil la suman (ver [motor.md](motor.md), sección 8). Tiene dos reglas propias:

- **Decae** cada semana: se queda con el 80 % (`RETENCION_MEMORIA`). Tarda unas 3 semanas en perder la mitad (ln 0,5 / ln 0,8 ≈ 3,1).
- **Tope** de ±40 (`MEMORIA_MAX`), en `simulacion.ts`.

La memoria se guarda sin rasgos, pero cada efecto que se suma pasa por dos factores del vecino al recibirlo:

- **Paciencia** amplifica lo negativo: `1 + (50 − paciencia) × 0,01`. Con paciencia 0 pesa ×1,5; con 50, ×1; con 100, ×0,5.
- **Confianza institucional** hace lo mismo con lo positivo, con la misma escala.

La pérdida pesa además el doble (`AVERSION_PERDIDA`, en [motor.md](motor.md), 8). Son constantes de diseño, no medidas.

### 5.4 Satisfacción de perfil (`satisfaccionPerfiles`)

Media redondeada del ánimo de los protagonistas de ese perfil. Los perfiles sin protagonistas no aparecen. Hoy todos tienen al menos uno. Las reglas pueden leer `global.satisfaccion_media` y `global.satisfaccion_min` (ver [motor.md](motor.md), sección 14.1).

### 5.5 Estados de ánimo (`etiquetaAnimo`)

| Ánimo | Estado |
| --- | --- |
| menos de 20 | desbordada |
| de 20 a 39 | harta |
| de 40 a 59 | a la expectativa |
| de 60 a 79 | a gusto |
| de 80 a 100 | encantada |

La interfaz pinta una cara SVG para cada tramo de ánimo (`CaraAnimo` en `src/componentes/iconos.tsx`). Ni la IA ni el modo sin conexión usan emojis.

### 5.6 Arranque

Al crear la partida, necesidades y ánimo se asientan con 8 pasadas de `recalcularVecinos`, y `ultimoCambio` queda a 0. Así la primera semana no cae de golpe. Ver [motor.md](motor.md), sección 5.

## 6. Conflictos (`conflictos`)

Para cada protagonista y cada tramo de su rutina, se agrupa por zona y franja:

- **Quiere vida:** `sociabilidad > 60`, necesidad `social < 55` y franja noche o madrugada.
- **Quiere calma:** necesidad `descanso < 45`, franja noche o madrugada y zona del tramo igual a su `zona_casa`.

Hay conflicto cuando, en la misma zona y franja, aparecen los dos grupos. Un conflicto no cambia ningún número. Solo sube +2 el peso de las situaciones de esa zona cuyo tema o título casan con `ruido`, `botell`, `ocio`, `noche`, `fiesta` o `terraza` (ver [motor.md](motor.md), sección 15).

La interfaz los muestra en «Choques en el barrio» (Explora › El barrio), solo cuando hay alguno, con el consell elegido o toda la ciudad. Además, la elección de situación los usa.

## 7. Protagonistas frente a residentes

| Aspecto | Protagonistas (40) | Residentes (1.200) |
| --- | --- | --- |
| Identidad | Escrita a mano en `vecinos.json` | Generada en `habitantes.ts` (nombre de `nombres.json`) |
| Historia, voz, preocupación | Escritas a mano | Generadas: historia con una frase, preocupación de `le_molesta` |
| Rasgos | Dados en el dato | Aleatorios entre 5 y 95 |
| Pesos de necesidades | Dados en el dato | Media de los protagonistas de su perfil, con ±30 % de variación |
| Necesidades | Suavizadas (0,6 / 0,4) | Objetivo directo, sin suavizar |
| Ánimo | Base + memoria + contagio | Base + memoria. Sin contagio |
| Memoria | Propia: se acumula y decae cada semana | No tiene. Usa la media de la memoria de los protagonistas de su perfil (los de su consell cuentan doble) |
| Relaciones | Sí (76 en total) | No |
| Rutina | Cuatro tramos escritos | Cuatro tramos: su consell, a veces uno vecino de día |
| Aparece en | Lista de vecinos, ficha, reacciones, pensamientos, conversación | Lista de vecinos (marcados como no protagonistas), mapa (las personas que caminan), ánimo medio y gráficos de la selección; ficha sin conversación |
| Habla con la IA | Sí: pensamientos, reacciones y conversación | No |

Los residentes heredan la memoria de su perfil. Si un protagonista de P5 recibe una decisión que le pesa, el ánimo de todos los residentes P5 baja un poco en la misma semana.

Lo que sí comparten: las mismas 8 claves de rasgos, las mismas necesidades y moduladores (sección 5.1) y la misma base de ánimo (`animoBase`).

## 8. Ficha de vecino en la interfaz (`FichaVecino` en `src/componentes/Vecinos.tsx`)

| Bloque | Contenido |
| --- | --- |
| Cabecera | Cara según el ánimo, nombre, edad, perfil, zona de casa y botón para cerrar |
| Ánimo | Estado y número |
| Pensamiento | Última frase de la IA para ese vecino |
| Necesidades | Seis barras |
| Detalle | Historia, los 8 rasgos con su número, rutina y relaciones |
| Conversación | Pregunta libre, solo en modo adulto. La respuesta sale de la tarea `conversacion` de la IA, con el ánimo percibido si lo devuelve |

La lista de vecinos (`ListaVecinos`) muestra la cara del ánimo, nombre, ánimo, variación de la última semana y perfil. Se filtra por la zona elegida: vecinos que viven en ella o que pasan por ella en su rutina.

Un residente se abre con la misma ficha, pero sin la sección de conversación (`!esHabitante` en `Vecinos.tsx`).

## Pendiente / ideas

- **Sensibilidad multiplicativa.** Cambiar el desplazamiento lineal de los rasgos por una sensibilidad multiplicativa. Y derivar los pesos de `indicadores_clave` del perfil, si se quitan de los datos.
- **Memoria con entradas.** Guardar cada decisión (turno, valor, origen) para mostrar las últimas tres que le tocaron y por qué.
- **Tensiones con puntuación.** Un umbral de tensión y más tipos de choque (social frente a seguridad, movilidad frente a uso del espacio, entorno frente a actividad). Hoy solo existe «vida frente a calma» de noche.
- **Conflictos visibles.** Un icono de roce en el mapa y una queja con la paciencia del vecino.
- **Rutinas que cambian** por políticas (A057, cierre de calles).
- **Perfil sin protagonistas.** P8 (persona en situación de calle) no tiene `valora` ni `le_molesta` en `perfiles.json`. Su texto se redacta con cuidado y pide revisión externa (ver [ia.md](ia.md)).
