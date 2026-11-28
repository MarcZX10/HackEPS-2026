# Datos

Son la fuente única para el código. Los `.md` de `docs/` sólo los resumen.

| Archivo | Contiene |
| --- | --- |
| `perfiles.json` | 8 perfiles (P1–P5 en la demo, P6–P8 de reserva): qué valoran, qué les molesta e indicadores clave |
| `indicadores.json` | 11 indicadores con su rango y sentido (`mejor: alto` o `bajo`); deltas de −3 a +3 |
| `situaciones.json` | 14 situaciones, cada una con 3 opciones, efectos, retardos, condiciones y trade-off |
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
