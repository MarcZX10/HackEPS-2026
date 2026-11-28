# Diseño: Lleida en joc (primera versión)

> Sustituido por [../juego/](../juego/README.md), que añade los vecinos individuales y está alineado con el código. Se guarda como referencia.

Gestionas la convivencia de Lleida durante un año de juego. Cada turno es una semana. Tomas muchas decisiones y ves cómo afectan a cada barrio y a cada perfil, en gráficos y en texto.

## Pantalla

```
┌──────────────────────────────┬─────────────────────────┐
│  MAPA DE LLEIDA              │  SITUACIÓN DEL TURNO    │
│  15 zonas (consells de barri)│  texto + 4-5 opciones   │
│  color = indicador elegido   ├─────────────────────────┤
│  iconos = situaciones vivas  │  REACCIONES (IA)        │
│                              │  qué dice cada perfil   │
├──────────────────────────────┴─────────────────────────┤
│ Perfiles (17 barras) · Indicadores (9 + coste) · Línea │
│ temporal · Políticas activas · Eventos · Historial     │
└────────────────────────────────────────────────────────┘
```

- **Mapa:** las 15 zonas de los consells de barri. Puedes colorear el mapa según cualquier indicador, como ruido, seguridad nocturna o inclusión. Al pulsar una zona ves su estado, su historial y las situaciones abiertas.
- **Gráficos:** satisfacción de los 17 perfiles, indicadores por zona y de la ciudad, evolución en el tiempo, presupuesto y comparación «antes y después» de cada decisión.
- **Texto:** la IA escribe la escena, las reacciones de los perfiles, la portada del periódico local ficticio de la semana y el informe final.

## Las cuatro capas de decisión y consecuencia

| Capa | Archivo | Qué hace |
| --- | --- | --- |
| Situaciones | `situaciones.json` | Escenas de una zona con 4 o 5 opciones. Cada opción tiene efectos inmediatos, efectos retardados y una consecuencia a largo plazo |
| Acciones | `acciones.json` | Políticas que activas cuando quieres: educadores de calle, iluminación, campañas… Tienen coste de entrada y de mantenimiento, requisitos e incompatibilidades |
| Eventos | `eventos.json` | Fiestas, clima, redes sociales e imprevistos. Cambian el estado y las situaciones que aparecen |
| Reglas | `reglas.json` | Consecuencias encadenadas: umbrales, saturación, desplazamiento del problema a la zona vecina, desbloqueos y finales |

## Turno

1. Se aplican los efectos retardados, el mantenimiento de las acciones y los eventos del calendario o aleatorios.
2. Se evalúan las reglas. Pueden aparecer protestas, desbloqueos o desplazamientos.
3. Se elige qué situación toca. El motor puntúa las candidatas según la zona, la temporada, las situaciones encadenadas y el estado del barrio.
4. Decides: eliges una opción y, si quieres, activas o desactivas acciones.
5. El motor aplica los deltas, que son deterministas y salen de los JSON.
6. La IA narra el resultado. No decide los números.
7. Se actualizan los gráficos y la IA da una pista breve de lo que podría pasar.

## Papel de la IA (real, no decorativo)

- **Narrar** las escenas adaptadas al estado: la misma situación se cuenta distinto si el barrio está crispado.
- **Reaccionar como cada perfil**, en primera persona y de forma coherente con lo que ese perfil ha vivido antes.
- **Generar situaciones nuevas** en el modo libre, validadas con Zod y acotadas a las claves y deltas permitidos. Pendiente de la decisión D2.
- **Consejo de barrio:** varios perfiles debaten una decisión antes de que la tomes.
- **Informe final:** a quién has favorecido y a quién has dejado atrás, con los datos de la partida.

## Finales

No hay un final ganador. Al cabo de un año, la partida acaba con un retrato de tu Lleida: qué perfiles has priorizado, qué barrios han mejorado y cuáles han empeorado, cuánto has gastado y qué problemas has desplazado a otro sitio.

## Demo para el jurado (5 min)

Cumple las 5 condiciones del PDF:

1. Se elige una zona del mapa, por ejemplo el Centre Històric, y aparece una situación nocturna.
2. Se decide, y las barras de 3 o más perfiles se mueven en sentidos distintos.
3. Las reacciones de la IA se muestran en texto.
4. Se pasa a una segunda situación en otra zona, por ejemplo Cappont o la ribera del Segre.
5. Una regla encadenada desplaza el problema y se ve en el mapa.
6. El informe final lo escribe la IA.
