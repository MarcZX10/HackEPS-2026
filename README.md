# Lleida Viva · HackEPS 2026 «Convivència en joc»

Juego web para el reto del Ajuntament de Lleida. Tú decides en la Paeria y 40 vecinos de los 15 consells de barri reaccionan, cada uno a su manera. Cada vecino tiene personalidad, necesidades, ánimo, rutina y relaciones. Un motor determinista calcula las consecuencias y la IA (Claude) les da voz.

Tiene **dos modos** con el mismo motor: **adulto** (presupuesto, políticas y 40 vecinos) e **infantil** (el mismo barrio visto por niñas y niños, con 24 situaciones, 6 personajes y sin presupuesto). El mapa dibuja los 15 consells con límites **aproximados** de OpenStreetMap; no son límites oficiales.

## Arrancar en 2 minutos

Necesitas Node 22 o superior y Python 3, este último solo para validar los datos.

```bash
npm install
cp .env.example .env.local   # pon tu ANTHROPIC_API_KEY; sin clave funciona en modo sin conexión
npm run dev                  # http://localhost:3000
```

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run comprobar` | Valida datos, tipos y tests. **Pásalo antes de subir nada** |
| `npm test` | Tests del motor (Vitest) |
| `npm run validar` | Valida `docs/datos/*.json` |
| `npm run simular -- 2026 mediacion` | Simula un año sin interfaz con una estrategia: `azar`, `primera`, `ultima`, `mediacion` o `sancion` |
| `npm run build` | Build de producción |

**Visita guiada de 3 minutos:** abre `http://localhost:3000/?demo=1` o pulsa «▶ Visita guiada».

## Qué hay

```
src/
├── motor/        ← simulación pura y determinista, sin React (tests en motor.test.ts)
├── ia/           ← prompts, esquemas Zod, cliente de Claude y modo sin conexión
├── estado/       ← estado de la interfaz (Zustand)
├── componentes/  ← mapa real aproximado, vista infantil, plaza 2D (PixiJS), fichas de vecino, gráficos, políticas, crónica…
└── app/          ← página y endpoint /api/ia
docs/
├── datos/        ← FUENTE ÚNICA: vecinos, perfiles, zonas, situaciones (adulto e infantil), acciones, eventos, reglas, mapa de consells
├── juego/        ← diseño: bucle, vecinos, motor, IA, interfaz, arte, demo, plan
├── lleida/       ← contexto comprobado de Lleida (Pacte, ordenanza, barrios) con fuentes
└── …             ← reto, propuesta, decisiones y análisis
scripts/simular.ts
scripts/mapa/generar.mjs  ← regenera el mapa de consells desde OpenStreetMap
```

## Por dónde empezar

1. [docs/README.md](docs/README.md): mapa de la documentación.
2. [docs/juego/plan.md](docs/juego/plan.md): quién hace qué y qué falta.
3. [CONTRIBUTING.md](CONTRIBUTING.md): cómo trabajamos.

## Reglas de oro

- **La IA da voz; el motor decide los números.** Nada de la IA cambia el estado sin pasar por el motor.
- **Lleida real, problemas no medidos.** Los vecinos y las escenas son ficticios. Lo comprobado y su fuente están en [docs/lleida/contexto.md](docs/lleida/contexto.md).
- **Los datos solo se editan en `docs/datos/`**, y después se ejecuta `npm run validar`.
- **Mapa aproximado y atribuido.** Los límites de los consells salen de OpenStreetMap y un Voronoi: no son oficiales. La atribución «© OpenStreetMap contributors» (ODbL) va bajo el mapa y no se quita.
