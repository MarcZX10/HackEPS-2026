# Glosario

Estado: alineado con el código a 29/11/2026.

Los términos van en orden alfabético. Cada uno dice dónde vive en el código y, si hace falta, qué documento lo explica con más detalle. Un término que aparece como «pendiente» todavía no existe en el código.

| Término | Definición |
| --- | --- |
| **Acción** | Ver *Política*. En el código, `Accion`, con datos en `docs/datos/acciones.json` (60) |
| **Acción real (Pacte)** | Política marcada como `real: true` en los datos. La interfaz la muestra con la etiqueta «Pacte 2026» y se filtra con «Del Pacte» dentro de «Políticas» |
| **Alcance** | Si una política (`alcance`) se aplica a un consell («zona») o a toda la ciudad («ciudad») |
| **Alerta** | Situación que sale en la semana. Hoy hay una por semana. La idea de tres alertas por semana está descartada (ver [../decisiones.md](../decisiones.md)) |
| **Ánimo** | Número de 0 a 100 de cada persona: su base según necesidades, más la memoria y el contagio (protagonistas). Tiene cinco etiquetas: desbordada, harta, a la expectativa, a gusto y encantada. Ver [vecinos.md](vecinos.md), sección 5 |
| **Arraigo** | Rasgo: cuánto está atada una persona a su barrio. Modula la necesidad de pertenencia |
| **Aversión a la pérdida** | Un efecto negativo sobre un perfil pesa el doble en la memoria que uno positivo del mismo tamaño. `AVERSION_PERDIDA` = 2 en `src/motor/simulacion.ts`. Ver [motor.md](motor.md), sección 8 |
| **Calentamiento** | Ocho pasadas de `recalcularVecinos` al crear la partida, para que la primera semana no empiece con una caída. Ver [motor.md](motor.md), sección 5 |
| **Caché (de prompt)** | La caché de prompt de Anthropic. El prompt de sistema lleva `cache_control` y se reutiliza en toda la partida (`src/ia/cliente.ts`). La caché de respuestas está en «Pendiente» en [ia.md](ia.md) |
| **Choque** | Ver *Conflicto* |
| **Conflicto** | Coincidencia en una zona y una franja de vecinos con necesidades enfrentadas: unos buscan vida social de noche y otros, descanso en su casa. No cambia números; solo sube el peso de algunas situaciones. `conflictos` en `src/motor/vecinos.ts`. Ver [vecinos.md](vecinos.md), sección 6 |
| **Consell de barri** | Cada una de las 15 zonas del mapa (Z01 a Z15). En el código, `zona` o `consell`. Lo que se ha comprobado sobre Lleida, incluidos los consells, está en [../lleida/contexto.md](../lleida/contexto.md) |
| **Consells vecinos** | Los consells que tocan a otro en el mapa (`vecindad` en `docs/datos/mapa/vecindad.json`). Se usan para desplazar problemas |
| **Contagio** | Acercamiento del ánimo de un protagonista al de sus relaciones: un 10 % de la diferencia. Con las relaciones de tensión, un −5 % (las aleja). Ver [vecinos.md](vecinos.md), sección 5.2 |
| **Conversación** | Pregunta libre a un protagonista, respondida por la IA con su voz (tarea `conversacion`). Los residentes no conversan |
| **Crónica** | Texto semanal de la IA, en formato de periódico local ficticio: titular, entradilla, voces y pista. Pestaña «Crónica». Tarea `cronica` |
| **Decisión** | Opción elegida en una situación. Se anota en el historial. Activar una política también se anota; retirarla no |
| **Delta** | Cambio de un efecto en los datos. Son enteros de −3 a 3 (`validar.py`). Un delta 1 son 5 puntos de indicador o de memoria (`ESCALA_DELTA`). En `ruido`, un valor positivo es más ruido |
| **Desatendida** | Pendiente: no existe. Hoy la situación siempre se resuelve eligiendo una opción |
| **Desplazamiento** | Cuando un problema se va de un consell a su vecino. Pasa en sanciones de ruido u ocio y en las reglas R003 y R006. Se dibuja como flecha seis semanas. Ver [motor.md](motor.md), sección 12 |
| **Determinismo** | Misma semilla, mismos datos y mismas decisiones dan exactamente el mismo resultado. El motor no usa `Math.random` ni `Date.now` |
| **Efecto** | Pareja de clave y delta. La clave es un indicador (`ruido`) o un perfil (`P1`). Ver [motor.md](motor.md), sección 8 |
| **Efecto pendiente** | Efecto retardado que espera en `pendientes` hasta su semana |
| **Encadenada** | Situación que una decisión anterior ha dejado preparada (campo `encadena`). Sube su peso en la siguiente elección (+4) |
| **Enfriamiento** | Semanas que deben pasar antes de que una situación (10) o una regla (4 en la misma zona) vuelvan a salir |
| **Estado** | Todo lo que describe la partida en un momento: zonas, vecinos, políticas activas, eventos de la semana, pendientes, historial, RNG, presupuesto. Tipo `Estado` en `src/motor/tipos.ts` |
| **Evento** | Hecho externo: calendario, clima, social o aleatorio. Aplica sus efectos y dura una semana. Hay 35 en `docs/datos/eventos.json`. Ver [motor.md](motor.md), sección 13 |
| **Factor ciudad** | Parte de un efecto de indicador sin zona que llega a cada consell: 0,4 (`FACTOR_CIUDAD`) |
| **Final** | Desenlace que desbloquea una regla y termina la partida: `FIN_CONVIVIAL`, `FIN_FRACTURA`, `FIN_EQUILIBRIO` o `FIN_VIGILADA`. Ver [bucle-de-juego.md](bucle-de-juego.md), sección 8 |
| **Franja** | Parte del día: `manana`, `tarde`, `noche` o `madrugada`. Se usa en las rutinas, en las necesidades, en los conflictos y en el selector del mapa. Las situaciones tienen además «dia» y «todo el dia», que el motor no usa |
| **Generación** | Contador del store (`generacion`, en `src/estado/partida.ts`) que sube al empezar partida, al cambiar de modo y al pasar de semana. Una respuesta de la IA que llega con otra generación se descarta |
| **Guion** | Lista de situaciones y opciones fijas de la visita guiada (`docs/datos/demo.json`). El campo `config.guion` de la partida corta está en «Pendiente» |
| **Habituación** | Ver *Saturación* |
| **Historial** | Lista de decisiones, políticas, eventos y reglas de la partida (`historial`). La usan la saturación y varias reglas |
| **Impacto medido** | Resultado de `scripts/medir-impacto.ts`: cuánto baja el ánimo cuando se elige una opción que perjudica. Ver [motor.md](motor.md), sección 17 |
| **Indicador** | Magnitud de 0 a 100 de un consell: convivencia, seguridad de día y de noche, inclusión, actividad, ruido, limpieza, uso del espacio y confianza. `INDICADORES_ZONA` en `src/motor/datos.ts`. Además, la satisfacción y el coste se calculan aparte |
| **Inercia** | Cada semana, los indicadores de zona se acercan un 8 % a su equilibrio: 55, o 40 en `ruido`. Ver [motor.md](motor.md), sección 6 |
| **Informe** | Balance final de la partida que escribe la IA, con ganadores, perdedores, problemas desplazados y una pregunta final. Tarea `informe` |
| **Jugador** | Persona que decide en la Paeria. No controla a los vecinos |
| **Malestar** | Número de 0 a 100 que mide lo mal que está un consell (convivencia, ruido, limpieza y seguridad de noche). Decide adónde se va un problema. Ver [motor.md](motor.md), sección 12 |
| **Mantenimiento** | Coste semanal de una política activa: cero, bajo, medio o alto (0 a 3 puntos) |
| **Medida** | Ver *Opción* y *Tipo* |
| **Memoria** | Número de cada protagonista con el efecto acumulado de las decisiones que le han tocado. Tope de ±40 (`MEMORIA_MAX`). Cada semana se queda con el 80 % (`RETENCION_MEMORIA`). Ver [vecinos.md](vecinos.md), sección 5.3 |
| **Modo** | Adulto (con presupuesto y políticas) o infantil (con situaciones de niñas y niños y sin presupuesto). Mismo motor. Ver [modo-infantil.md](modo-infantil.md) |
| **Modo libre** | Pendiente: que la IA genere situaciones nuevas. El prompt existe en `src/ia/prompts.ts` y el esquema `SituacionNueva` en `src/ia/esquemas.ts`, pero nada los llama |
| **Modo guion, corta o práctica** | Pendientes. Hoy solo hay la partida de 52 semanas, además de la visita guiada |
| **Motor** | El código puro de `src/motor`, que decide todos los números. La IA no decide ninguno |
| **Mezcla de residentes** | Pesos de los perfiles en la población residente (`MEZCLA_RESIDENTES`), y pesos por franja en la calle (`MEZCLA_PERFILES`). Son estimaciones de diseño. Ver [motor.md](motor.md), sección 18 |
| **Necesidad** | Valor de 0 a 100 de un vecino, donde 100 es cubierta: descanso, seguridad, vida social, moverse bien, entorno cuidado y sentirse parte. Ver [vecinos.md](vecinos.md), sección 4 |
| **Opción** | Una de las elecciones de una situación: texto, coste, efectos, retardos, condición y tipo. Las de modo infantil llevan además icono y frases de los personajes |
| **Pacte** | Pacte per la Convivència i el Civisme 2026. Las acciones reales del Pacte se marcan en los datos y en la pestaña «Del Pacte» |
| **Pensamiento** | Frase en primera persona de un protagonista, escrita por la IA a partir de su estado (tarea `pensamientos`, máximo 25 palabras) |
| **Perfil** | Arquetipo ficticio de persona (P1 a P17) que fija qué valora, qué le molesta y qué indicadores le importan. Describe necesidades, no colectivos. `docs/datos/perfiles.json` |
| **Personaje** | En modo infantil, una cara conocida que representa a un perfil. Hay 6 en `docs/datos/situaciones-infantiles.json` |
| **Política** | Medida que el jugador activa o retira con presupuesto, con coste de entrada, mantenimiento y duración. Se ve en la pestaña «Políticas». También llamada acción |
| **Presupuesto** | Puntos ficticios para pagar políticas y opciones. 20 al inicio, más 2 por semana menos el mantenimiento. Puede quedar en negativo por el mantenimiento |
| **Protagonista** | Uno de los 40 vecinos de `docs/datos/vecinos.json`, con historia escrita a mano, voz y conversación con la IA. Ocho están marcados como `demo` |
| **Reacción** | Frase con la que un protagonista responde a una decisión, con su postura (a favor, en contra o dividida). Tarea `reacciones` |
| **Regla** | Consecuencia encadenada que se dispara cuando se cumple su condición `si_expr`: umbrales, saturación, desplazamiento, desbloqueos y finales. Hay 40 en `docs/datos/reglas.json`. Ver [motor.md](motor.md), sección 14 |
| **Rasgo** | Una de las 8 características individuales de una persona, de 0 a 100. Se dan a cada protagonista en `rasgos.json`; a los residentes se dan al azar. Ver [vecinos.md](vecinos.md), sección 3 |
| **Residente** | Una de las 1.200 personas generadas de la población. Tiene ficha, rasgos y rutina, pero no historia escrita, ni relaciones, ni conversación. Ver [motor.md](motor.md), sección 18 |
| **Retardo** | Semanas que tarda en notarse un efecto. Se programa en `pendientes` |
| **Ruta o rutina** | Consell donde está una persona en cada una de las cuatro franjas |
| **Saturación** | Una medida repetida en el mismo consell rinde menos: factor `1 / (1 + 0,5 · n)`, con `n` los usos en las últimas 6 semanas. Ver [motor.md](motor.md), sección 10 |
| **Satisfacción de perfil** | Media del ánimo de los protagonistas de ese perfil. `satisfaccionPerfiles` en `src/motor/vecinos.ts` |
| **Semana** | Ver *Turno* |
| **Semilla** | Número que inicia el generador aleatorio. La partida de demo usa 2026. Los residentes usan siempre la misma. La semilla de texto (`DEMO-1`) está en «Pendiente» |
| **Situación** | Escena de un consell con 4 o 5 opciones adultas (104 en `docs/datos/situaciones.json`) o 3 infantiles (24). Tiene efectos, retardos y una consecuencia a largo plazo |
| **Situación genérica** | Situación sin zona (S01 a S14, entre otras). Su zona es la más tensa en ese momento, y su peso es la mitad |
| **Sanción** | Tipo de opción que multa o controla. Puede desplazar parte de su efecto a un consell vecino si el tema es de ruido u ocio |
| **Temporada** | Mes o estación en que una situación encaja. Si encaja, sube su peso; si no encaja y está marcada, lo baja a 0,4 |
| **Tema** | Etiqueta de una situación (botellón, movilidad, género…). Se usa para los desplazamientos y para los conflictos |
| **Tipo** | Clase de una opción: `sancion`, `mediacion`, `infraestructura`, `educacion`, `participacion`, `comunicacion`, `no_intervenir` o `mixta`. Las opciones sin tipo no se saturan |
| **Tirada** | Sorteo con el RNG del estado. Es determinista: la misma semilla da la misma tirada |
| **Trade-off** | Lo que se gana y lo que se pierde con una situación. Se muestra como «Lo que está en juego» |
| **Traza** | Registro de cada llamada a la IA: tarea, modelo, milisegundos, tokens, caché y si fue sin conexión (con el error si lo hubo). Se ve en la pestaña «Crónica» |
| **Turno** | Una semana de juego. Son 52 por partida; el turno 0 es la primera semana de enero |
| **Validado** | Marca de que alguien que conoce el barrio ha revisado la situación. Las 104 adultas tienen `validado: false` |
| **Vecina más tranquila** | Consell vecino elegido para recibir un desplazamiento: el de menor malestar. El motor lo decide y la gente de la calle lo sigue (registrado en `desplazamientos`). Ver [motor.md](motor.md), sección 12 |
| **Vecino** | Término de código para cualquier persona con ficha (tipo `Vecino`). En la interfaz se dice protagonista o residente |
| **Visita guiada** | Recorrido de 13 pasos con situaciones fijas, para la demo. Ver [demo.md](demo.md) |
| **Zod** | Librería de esquemas. Valida la salida de la IA (`src/ia/esquemas.ts`). Los datos de `docs/datos` no pasan por Zod: los valida `validar.py` |
| **Zona** | Ver *Consell de barri* |
