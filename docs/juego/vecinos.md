# Vecinos: modelo completo

Estado: alineado con el código a 28/11/2026

Hay 40 vecinos ficticios en `docs/datos/vecinos.json`. Son individuos, no colectivos: los rasgos no se asignan por perfil. Un vecino pertenece a **un perfil** (P1 a P17) que fija qué le importa; sus rasgos fijan cómo lo vive. Las fórmulas están en `src/motor/vecinos.ts`; el parámetro de memoria y el efecto de las decisiones, en `src/motor/simulacion.ts`.

## 1. Datos de un vecino (`Vecino` en `tipos.ts`)

| Campo | Contenido |
| --- | --- |
| `id`, `nombre`, `edad`, `pronombres`, `perfil` | Identidad ficticia y perfil (P1 a P17) |
| `zona_casa` | Zona donde vive (`Z01` a `Z15`) |
| `rasgos` | Los 8 rasgos de `rasgos.json`, 0 a 100 |
| `pesos_necesidades` | Peso de cada necesidad en su ánimo (viene en los datos, no se deriva del perfil) |
| `necesidades` | Valores iniciales de las 6 necesidades |
| `animo` | Ánimo inicial |
| `rutina` | Lista de `{ franja, zona, lugar, actividad }` |
| `relaciones` | Lista de `{ con, tipo, intensidad }`; `tipo: "tension"` aleja, los demás acercan |
| `historia`, `voz`, `preocupacion` | Texto que alimenta a la IA |
| `demo` | Marca de los vecinos que se muestran por defecto (pensamientos sin zona elegida) |

El test comprueba que hay 40 vecinos y que todos los perfiles tienen al menos uno. Estado de un vecino en partida (`VecinoEstado`): `necesidades`, `animo`, `memoria` (un solo número) y `ultimoCambio`.

## 2. Los 8 rasgos (`rasgos.json`)

`tolerancia_ruido`, `sociabilidad`, `miedo_noche`, `arraigo`, `paciencia`, `civismo`, `confianza_institucional`, `apertura` (0 a 100). **El motor solo usa 5**: los que modulan una necesidad (tabla de la sección 3) y `sociabilidad` en los conflictos. Los otros tres (`paciencia`, `confianza_institucional`, `apertura`) se muestran en la ficha y llegan a la IA, pero no cambian ningún número (ver «Pendiente / ideas»).

## 3. Las 6 necesidades (`necesidades.json`)

Escala 0 a 100, donde 100 = cubierta.

| Necesidad | Fuentes (peso) | Rasgo modulador | Franjas que cuentan |
| --- | --- | --- | --- |
| `descanso` | `ruido` (−1: entra como 100 − ruido) | `tolerancia_ruido` | noche, madrugada |
| `seguridad` | `seguridad_dia` 0,4 + `seguridad_noche` 0,6 | `miedo_noche` | todas |
| `social` | `actividad` 0,6 + `convivencia` 0,4 | `sociabilidad` | todas |
| `movilidad` | `uso_espacio` 0,6 + `inclusion` 0,4 | ninguno | todas |
| `entorno` | `limpieza` 0,7 + `convivencia` 0,3 | `civismo` | todas |
| `pertenencia` | `inclusion` 0,5 + `confianza` 0,5 | `arraigo` | todas |

## 4. Fórmulas reales

### 4.1 Necesidad objetivo (`necesidadesObjetivo`)

1. Tramos de la rutina que cuentan para esa necesidad (`franjas` de la necesidad; en `descanso`, también noche y madrugada). Si ninguno cuenta, se usa toda la rutina.
2. Para cada tramo, el valor bruto de la zona (`valorDesdeZona`): media ponderada de las fuentes; un peso negativo usa `100 − indicador`. Si falta el indicador, 50.
3. Media de los tramos.
4. Ajuste por rasgo: `valor += (rasgo − 50) × MODULADOR`, y recorte a 0..100.

`MODULADORES` (por punto sobre 50): `tolerancia_ruido` +0,4 (descanso), `miedo_noche` −0,4 (seguridad), `sociabilidad` −0,25 (social), `civismo` −0,25 (entorno), `arraigo` +0,2 (pertenencia). Con signo +, el rasgo alto hace que la necesidad se sienta más cubierta; con −, más exigente.

### 4.2 Un turno de vecinos (`recalcularVecinos`)

1. **Suavizado:** `necesidad = 0,6 × anterior + 0,4 × objetivo`.
2. **Ánimo propio:** `animoBase` (media ponderada de las necesidades con `pesos_necesidades`) `+ memoria`, recortado a 0..100.
3. **Contagio:** para cada relación, tirón = `intensidad × (ánimo propio del otro − ánimo propio del vecino)`; si el tipo es `tension`, el tirón es `−0,5 × intensidad × diferencia` (la tensión aleja la mitad de lo que el resto acerca). Contagio = `0,1 × suma de tirones / suma de intensidades`: un **10 %** hacia las relaciones y la tensión −5 %. Se usa el ánimo propio del turno actual de todos (snapshot), así el orden no importa.
4. **Ánimo final:** `round(propio + contagio)`, recortado. `ultimoCambio = ánimo − ánimo anterior`.
5. **Memoria:** `memoria × RETENCION_MEMORIA` (0,8: decae un 20 % por turno).

### 4.3 Memoria

Es un único número por vecino (no una lista de entradas). Los deltas de perfil de decisiones, acciones, eventos y reglas la suman: `delta × 5 × factor × aversión` (factor 1 si la zona está en su casa o rutina, 0,5 si no, 0 en reglas zonales para los lejanos; aversión = `AVERSION_PERDIDA` = 2 si el delta es negativo, 1 si es positivo: lo que perjudica pesa el doble, como la aversión a la pérdida que estimaron Tversky y Kahneman en 1992, con un coeficiente de unos 2,25). Tope ±40 (`MEMORIA_MAX`). No depende de `paciencia` ni de `confianza_institucional`.

### 4.4 Satisfacción de perfil

`satisfaccionPerfiles`: media redondeada del ánimo de los vecinos del perfil. Los perfiles sin vecinos no aparecen. Las reglas pueden leer `global.satisfaccion_media` y `global.satisfaccion_min`.

### 4.5 Estados de ánimo (`etiquetaAnimo`)

| Rango | Estado |
| --- | --- |
| menos de 20 | desbordada |
| 20 a 39 | harta |
| 40 a 59 | a la expectativa |
| 60 a 79 | a gusto |
| 80 a 100 | encantada |

La interfaz pinta una cara SVG por tramo de ánimo (`CaraAnimo` en `src/componentes/iconos.tsx`); ni la IA ni el modo offline devuelven emojis.

### 4.6 Arranque

Al crear la partida, las necesidades y el ánimo se asientan con 8 iteraciones de `recalcularVecinos` (`ultimoCambio` queda a 0), para que la primera semana no caiga de golpe.

## 5. Conflictos emergentes (`conflictos`)

Para cada vecino y cada tramo de su rutina, agrupa por zona y franja:

- **Quiere vida:** `sociabilidad > 60`, necesidad `social < 55` y franja noche o madrugada.
- **Quiere calma:** necesidad `descanso < 45`, franja noche o madrugada y la zona del tramo es su `zona_casa`.

Hay conflicto cuando coinciden ambos grupos en la misma zona y franja. Un conflicto no cambia números: suma +2 al peso de las situaciones de esa zona cuyo tema o título casan con ruido, botellón, ocio, noche, fiesta o terraza (ver [motor.md](motor.md), sección 9). Todavía no se ve en la interfaz.

## 6. Ficha de vecino en la UI (`FichaVecino` en `src/componentes/Vecinos.tsx`)

| Bloque | Contenido |
| --- | --- |
| Cabecera | Cara según el ánimo, nombre, edad, perfil, zona de casa, botón cerrar |
| Ánimo | Estado y número |
| Pensamiento | Última frase de la IA para ese vecino |
| Necesidades | 6 barras con color según valor |
| Detalle plegable | Historia, los 8 rasgos con su número, rutina y relaciones (tipo y nombre) |
| Conversación | Campo de pregunta; la respuesta sale de la tarea `conversacion` de la IA |

La lista (`ListaVecinos`) muestra la cara del ánimo, nombre, ánimo, variación del último turno y perfil, filtrada por la zona seleccionada (casa o rutina).

## Pendiente / ideas

- **Rasgos sin efecto:** `paciencia` (amplificar la memoria negativa), `confianza_institucional` (memoria positiva) y `apertura` (fricción entre vecinos distintos). Hoy no intervienen en ninguna fórmula.
- **Sensibilidad multiplicativa** `m` por rasgo (`50 + (base − 50) × m`) en lugar del desplazamiento lineal actual, y **pesos derivados** de `indicadores_clave` del perfil si se quitan de los datos.
- **Memoria con entradas** (turno, valor, origen) para mostrar «las últimas 3 decisiones que le tocaron» y para «ver por qué» (tres factores que más pesan en su ánimo).
- **Tensiones con puntuación** (`UMBRAL_TENSION`, fricción por `apertura`) y más tipos de choque: social vs. seguridad, movilidad vs. uso del espacio, entorno vs. actividad. Hoy solo existe «vida vs. calma» de noche.
- **Conflictos visibles:** icono de roce en la plaza y el mapa, y queja en bocadillo según la paciencia.
- **Perfiles sin vecinos** mostrados como «sin vecinos»; satisfacción de ciudad como media de los 40.
- **Rutinas que cambian** por políticas (A057, cierre de calles).
- **Incidencias de datos:** `indicadores.json` aún describe `satisfaccion` como media ponderada con techo por línea roja (el código usa la media del ánimo); `confianza` figura como opcional pero la usan `necesidades.json` y las reglas; P8 no tiene `valora` ni `le_molesta` (redactar con cuidado y revisión externa, ver [ia.md](ia.md)).
