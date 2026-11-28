# Documentación — HackEPS 2026 · «Convivència en joc»

Reto del Ajuntament de Lleida: un juego web en el que cada decisión sobre el espacio público afecta de forma distinta a cada perfil ciudadano, con IA real. Esta carpeta reúne todo lo analizado hasta ahora.

## En 30 segundos

- **Qué construimos:** *Lleida Viva*. Decides en la Paeria y 40 vecinos ficticios de los 15 consells de barri reaccionan según su personalidad, sus necesidades y su rutina. Tiene dos modos con el mismo motor: **adulto** (gestión, con presupuesto y políticas) e **infantil** (el barrio visto por niñas y niños). El mapa dibuja los 15 consells con límites aproximados; la plaza 2D, las fichas de vecino, los gráficos, 60 políticas, eventos y reglas encadenadas completan el juego.
- **Estado:** el prototipo ya funciona (`npm run dev`). Motor con tests, IA con modo sin conexión y CI.
- **Stack:** Next.js 16 · TypeScript · Tailwind · Zustand · Recharts · PixiJS · Zod · SDK de Anthropic · Vitest.
- **IA:** da voz (pensamientos, reacciones, conversación, crónica e informe); los números los decide el motor.
- **Pendiente:** ver [decisiones.md](decisiones.md) y [juego/plan.md](juego/plan.md).

## Qué leer según lo que necesites

| Si quieres… | Lee | Tiempo |
| --- | --- | --- |
| Entender el reto | [reto.md](reto.md) | 2 min |
| Saber qué es real de Lleida (Pacte, ordenanza, barrios) | [lleida/contexto.md](lleida/contexto.md) | 3 min |
| Ver el diseño completo del juego | [juego/](juego/README.md) | 15 min |
| Saber qué falta y quién lo hace | [juego/plan.md](juego/plan.md) | 3 min |
| Preparar la demo | [juego/demo.md](juego/demo.md) | 5 min |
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
├── juego/                 ← diseño de Lleida Viva (bucle, vecinos, motor, IA, interfaz, modo infantil, demo, plan)
├── lleida/
│   ├── contexto.md        ← hechos comprobados de Lleida, con fuentes
│   └── diseno.md          ← primer diseño (sustituido por juego/)
├── datos/                 ← JSON listos para el código (fuente única)
│   ├── README.md
│   ├── validar.py         ← python docs/datos/validar.py
│   ├── vecinos.json       ← 40 personas: rasgos, necesidades, rutina, relaciones
│   ├── rasgos.json        ← 8 rasgos de personalidad
│   ├── necesidades.json   ← 6 necesidades y de qué indicadores salen
│   ├── perfiles.json      ← 17
│   ├── indicadores.json   ← 11
│   ├── zonas.json         ← 15 consells de barri
│   ├── situaciones.json   ← 104 (modo adulto)
│   ├── situaciones-infantiles.json ← K01–K24 y personajes C1–C6 (modo infantil)
│   ├── mapa/              ← límites aproximados de los 15 consells y río Segre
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
- **Lleida real, problemas no medidos:** las situaciones S100+ y las infantiles K01–K24 llevan `validado: false`. Nunca digas que un barrio «tiene» un problema sin fuente.
- **Nada sin medir:** los precios, latencias y esfuerzos son estimaciones. Si mides algo, anota la cifra y la fecha.
- **Idioma:** la documentación en castellano; los textos del juego, en catalán y castellano (pendiente de decidir).

El documento colaborativo inicial «Convivència en joc — opciones web» sigue en https://claude.ai/artifact/GsN9CEDBhDtb123TyENsrp. Su contenido está resumido en `propuesta.md` y `analisis/`.
