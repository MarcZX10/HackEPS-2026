# Glosario

Estado: alineado con el código a 28/11/2026

| Término | Definición |
| --- | --- |
| **Acción** | Política activable por el jugador (`acciones.json`, 60). Tiene coste de entrada, coste de mantenimiento, duración, requisitos e incompatibilidades. Se muestra como «Políticas». Ejemplo: A020, Servei de Mediació Comunitària |
| **Alerta** | Situación abierta del turno, ligada a una zona (❗ en el mapa). Hoy hay una por semana y se resuelve eligiendo una opción. Las 3 alertas por turno están pendientes |
| **Ánimo** | Valor 0 a 100 de un vecino: media ponderada de sus necesidades más memoria más contagio. Se muestra con cinco estados (desbordada, harta, a la expectativa, a gusto, encantada) |
| **Arraigo** | Rasgo: cuánto está atado al barrio. Modula la necesidad de pertenencia |
| **Caché** | Hoy solo la caché de prompt de Anthropic (`cache_control` en el prompt de sistema). La caché de respuestas y el precache de la demo están pendientes ([ia.md](ia.md)) |
| **Choque** | Coincidencia en una zona y franja de vecinos con necesidades enfrentadas (por ejemplo, sociabilidad alta frente a descanso bajo). Sube la prioridad de situaciones de ese tema |
| **Consell de barri** | Cada una de las 15 zonas del mapa. Fuente: participacio.paeria.cat (ver `contexto.md`) |
| **Contagio** | 10 % de la diferencia entre el ánimo propio de un vecino y el de sus relaciones, del mismo turno; en las relaciones de tensión, −5 % (aleja) |
| **Crónica** | Texto semanal de la IA (titular, cuerpo y pista) sobre lo que ha pasado, con el signo correcto de cada cambio |
| **Decisión** | Opción elegida en una situación o acción activada o retirada. Se guarda en el historial |
| **Delta** | Cambio de un efecto, entero de −3 a +3. Delta 1 = 5 puntos de indicador. En `ruido`, + es más ruido |
| **Desatendida** | Pendiente: no existe. Hoy la situación siempre se resuelve eligiendo una opción |
| **Desplazamiento** | Pendiente: cuando una medida traslada el problema a una zona vecina (R003, R006). Requiere adyacencia entre zonas, que no está en los datos |
| **Determinismo** | Misma semilla, mismos datos y mismas decisiones dan el mismo resultado |
| **Efecto** | Pareja clave y delta, donde la clave es un perfil (`P1`) o un indicador (`ruido`) |
| **Estado** | Todo lo que describe la partida en un momento: zonas, vecinos, políticas activas, eventos del turno, pendientes, historial, RNG, presupuesto |
| **Evento** | Hecho externo (calendario, clima, social o aleatorio) que aplica sus efectos al estado y dura un turno (`eventos.json`, 35). Subir el peso de situaciones afines está pendiente |
| **Final** | Retrato de la partida: `FIN_CONVIVIAL`, `FIN_FRACTURA`, `FIN_EQUILIBRIO` o `FIN_VIGILADA`. Lo desbloquean reglas |
| **Franja** | Parte del día: mañana, tarde, noche o madrugada. Se usa en rutinas, plaza, necesidades y conflictos; el turno no se divide en franjas |
| **Guion** | Pendiente: lista de situaciones forzadas para la demo (`config.guion`) |
| **Habituación / saturación** | Pendiente: repetir la misma medida reduce su efecto a la mitad (R005). La regla se dispara pero no tiene efecto codificado |
| **Indicador** | Magnitud de una zona de 0 a 100: convivencia, seguridad (día y noche), inclusión, actividad, ruido, limpieza, uso del espacio, confianza. El coste va aparte |
| **Inercia** | Cada turno los indicadores de zona se acercan un 8 % a su equilibrio (55; 40 en ruido) |
| **Jugador** | Persona que decide en la Paeria. No controla a los vecinos |
| **Mantenimiento** | Coste por turno de una acción activa |
| **Memoria** | Número por vecino con el efecto acumulado de las decisiones que le tocaron (tope ±40); decae un 20 % por turno |
| **Modo libre** | Pendiente: la IA genera situaciones nuevas, validadas con Zod y con deltas −3 a 3. Existen el prompt y el esquema, pero no se usan |
| **Modo guion / corta / práctica** | Pendientes. Hoy solo hay la partida de 52 semanas (ver [bucle-de-juego.md](bucle-de-juego.md)) |
| **Motor** | Código puro de `src/motor` que decide todos los números |
| **Necesidad** | Valor 0 a 100 de un vecino (100 = cubierta): descanso, seguridad, vida social, moverse bien, entorno cuidado, sentirse parte |
| **Pendiente** | Efecto retardado en cola, con turno de aplicación |
| **Perfil** | Arquetipo ficticio (P1 a P17) que fija qué valora, qué le molesta e indicadores clave. Describe necesidades, no colectivos |
| **Pensamiento** | Frase en primera persona de un vecino generada por la IA a partir de su estado |
| **Plaza** | Vista detallada PixiJS de una plaza del Centre Històric (Z01), esquemática y con arte provisional |
| **Presupuesto** | Puntos ficticios para pagar políticas y opciones: 20 al inicio, +2 por turno menos el mantenimiento |
| **Regla** | Consecuencia encadenada con `si_expr` (umbrales, saturación, desplazamiento, desbloqueos, finales). `reglas.json`, 40 |
| **Retardo** | Turnos que tarda en notarse un efecto |
| **Rasgo** | Una de las 8 características individuales de un vecino (0 a 100) |
| **Rutina** | Zona donde está un vecino en cada franja |
| **Satisfacción de perfil** | Media del ánimo de los vecinos de ese perfil |
| **Semilla** | Número que inicializa el generador aleatorio (2026 en «Partida de demo»). La semilla de texto `DEMO-1` está pendiente |
| **Situación** | Escena de una zona con 4 o 5 opciones, efectos, retardos y consecuencia a largo plazo (`situaciones.json`, 104). Las S100+ son plausibles y `validado: false` |
| **Tema** | Etiqueta de situación (botellón, movilidad, género…) usada para enlazar con choques y eventos |
| **Traza** | Registro visible de las llamadas a la IA: tarea, modelo, latencia, tokens, caché y si fue sin conexión (con su causa) |
| **Trade-off** | Lo que se gana y lo que se pierde con una opción; todas lo tienen |
| **Turno** | Una semana de juego; 52 por partida, desde la primera de enero |
| **Validado** | Marca de si una situación la ha revisado alguien que conoce el barrio. Por defecto `false` |
| **Vecino** | Persona ficticia de las 40 de `vecinos.json`, con perfil, rasgos, rutina, relaciones y memoria |
| **Zona** | Cada uno de los 15 consells de barri (Z01 a Z15) con sus indicadores |
| **Zod** | Librería de esquemas con la que se valida toda la entrada de datos y la salida de la IA |
