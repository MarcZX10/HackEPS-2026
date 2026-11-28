# Datos

Son la fuente única para el código. Los `.md` de `docs/` sólo los resumen.

| Archivo | Contiene |
| --- | --- |
| `perfiles.json` | 17 perfiles (P1–P5 en la demo): qué valoran, qué les molesta e indicadores clave |
| `vecinos.json` | 40 vecinos: perfil, zona, 8 rasgos, pesos y valores de 6 necesidades, ánimo, rutina por franja, relaciones, historia y voz |
| `rasgos.json` | 8 rasgos de personalidad (0-100) |
| `necesidades.json` | 6 necesidades: de qué indicadores salen y qué rasgo las modula |
| `zonas.json` | 15 zonas = consells de barri de Lleida, con espacios comprobados (`verificado`) |
| `indicadores.json` | 11 indicadores con su rango y sentido (`mejor: alto` o `bajo`); deltas de −3 a +3 |
| `situaciones.json` | 104 situaciones: S01–S14 genéricas; S100–S329 en zonas de Lleida, con 4–5 opciones, `tipo` de medida, `consecuencia_larga`, `encadena` y `validado` |
| `acciones.json` | 60 políticas activables (16 reales del Pacte, `real: true`), con coste de mantenimiento, `requiere` e `incompatible` |
| `eventos.json` | 35 eventos de calendario, clima, sociales y aleatorios (`fecha_verificada`) |
| `reglas.json` | 40 consecuencias encadenadas con `si_expr` (umbrales, saturación, desplazamiento, finales) |
| `opciones-web.json` | Las 8 opciones de producto web y la recomendación |

## Formato de efectos

```json
"efectos": {"P4": 2, "convivencia": 1, "ruido": -1},
"retardo": {"convivencia": 2},
"condicion": "texto si el efecto depende de algo"
```

- Las claves son ids de perfil (`P1`…`P8`) o de indicador (`convivencia`, `ruido`…).
- El delta se aplica al valor bruto: en `ruido`, `+` significa más ruido (peor).
- `retardo` indica los turnos que tarda en notarse; si no aparece, el efecto es inmediato.
- `coste` es cualitativo (`cero`, `bajo`, `medio`, `medio-alto`, `alto`, `ahorro`) hasta que se fije una escala en euros.

Las incidencias conocidas están en [../decisiones.md](../decisiones.md#incidencias-en-los-datos).

## Convenciones para el motor

- Valida siempre con `python docs/datos/validar.py` (o `npm run validar`): comprueba claves, rangos, referencias, retardos sin efecto, vecinos y relaciones simétricas.

- `franja`: `dia`, `tarde`, `noche` o `madrugada`.
- `si_expr` de las reglas (intérprete en `src/motor/reglas.ts`) usa: `global.satisfaccion_media`, `global.satisfaccion_min`, `zona.<indicador>`, `global.<indicador>`, `turnos >= N` (N turnos seguidos), `accion.activa(Axxx)`, `evento.activo(Exxx)`, `historial.tipo(t, ultimos=N)`, `historial.accion_repetida(ultimos=N)`, `historial.zonas(Axxx)`, `global.mantenimiento_total`.
- Los finales son `FIN_CONVIVIAL`, `FIN_FRACTURA`, `FIN_EQUILIBRIO` y `FIN_VIGILADA`.
- A028, A044, A048 y A049 empiezan bloqueadas; las desbloquean reglas.
- El desplazamiento a la zona vecina (R003, R006) y los modificadores escritos en `modifica` o `efectos_secundarios` (doble, mitad) aún no están estructurados: hay que codificarlos en el motor.
