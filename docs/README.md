# Documentación — HackEPS 2026 · «Convivència en joc»

Reto del Ajuntament de Lleida: un juego web en el que cada decisión sobre el espacio público afecta de forma distinta a cada perfil ciudadano, con IA real. Esta carpeta reúne todo lo analizado hasta ahora.

## En 30 segundos

- **Qué construimos (propuesta):** *Plaça Viva*, una web por turnos. La IA genera los conflictos y las reacciones de los perfiles, y un motor determinista aplica los efectos. Encima se añaden una pantalla de mediación por chat y un modo asamblea con los móviles como mando.
- **Stack propuesto:** TypeScript · Next.js · Tailwind · Recharts · Socket.IO · SQLite · SDK de Anthropic · Zod.
- **Demo:** 3–5 min, dos situaciones (botellón y patinetes), 5 perfiles y la IA visible en 3 momentos.
- **Versión Lleida (nueva):** mapa con los 15 consells de barri, 104 situaciones (434 opciones), 60 acciones, 35 eventos, 40 reglas encadenadas y 17 perfiles. Ver [lleida/diseno.md](lleida/diseno.md).
- **Pendiente:** ver [decisiones.md](decisiones.md).

## Qué leer según lo que necesites

| Si quieres… | Lee | Tiempo |
| --- | --- | --- |
| Entender el reto | [reto.md](reto.md) | 2 min |
| Saber qué es real de Lleida (Pacte, ordenanza, barrios) | [lleida/contexto.md](lleida/contexto.md) | 3 min |
| Ver el diseño del juego en Lleida | [lleida/diseno.md](lleida/diseno.md) | 3 min |
| Ver qué proponemos y por qué | [propuesta.md](propuesta.md) | 5 min |
| Saber qué falta decidir | [decisiones.md](decisiones.md) | 2 min |
| Cargar perfiles, indicadores o situaciones en código | [datos/](datos/) | — |
| Leer el detalle de cada enfoque | [analisis/](analisis/) | 10–15 min cada uno |
| Leer el PDF original | [repte-hackEPS-2026.pdf](repte-hackEPS-2026.pdf) | 5 min |

## Estructura

```
docs/
├── README.md              ← estás aquí
├── reto.md                ← resumen del reto y checklist de la demo
├── propuesta.md           ← 8 opciones web comparadas + recomendación
├── decisiones.md          ← decisiones abiertas e incógnitas
├── repte-hackEPS-2026.pdf ← enunciado oficial
├── lleida/
│   ├── contexto.md        ← hechos comprobados de Lleida, con fuentes
│   └── diseno.md          ← diseño del juego: mapa, capas y turno
├── datos/                 ← JSON listos para el código (fuente única)
│   ├── README.md
│   ├── validar.py         ← python docs/datos/validar.py
│   ├── perfiles.json      ← 17
│   ├── indicadores.json   ← 11
│   ├── zonas.json         ← 15 consells de barri
│   ├── situaciones.json   ← 104
│   ├── acciones.json      ← 60
│   ├── eventos.json       ← 35
│   ├── reglas.json        ← 40
│   └── opciones-web.json
└── analisis/              ← análisis completos de los que sale todo lo anterior
    ├── 01-web.md
    ├── 02-movil.md
    ├── 03-videojuego.md
    ├── 04-hibrido.md
    ├── 05-ia.md
    └── 06-mecanicas-demo.md
```

## Normas para colaborar

- **Fuente única:** los perfiles, indicadores y situaciones viven en `datos/*.json`. Si cambias uno, cambia el JSON; los `.md` sólo los resumen.
- **Las decisiones van en [decisiones.md](decisiones.md):** quién decidió qué y cuándo. Una fila por decisión.
- **Los análisis de `analisis/` son de referencia** y no se actualizan. Lo vigente está en `propuesta.md` y `datos/`.
- **Valida antes de subir:** `python docs/datos/validar.py` tiene que decir «Sin errores».
- **Lleida real, problemas no medidos:** las situaciones S100+ llevan `validado: false`. Nunca digas que un barrio «tiene» un problema sin fuente.
- **Nada sin medir:** los precios, latencias y esfuerzos son estimaciones. Si mides algo, anota la cifra y la fecha.
- **Idioma:** la documentación en castellano; los textos del juego, en catalán y castellano (pendiente de decidir).
