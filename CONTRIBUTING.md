# Cómo colaborar

## Flujo

1. Coge una tarea de [docs/juego/plan.md](docs/juego/plan.md) o de los issues y pon tu nombre.
2. Crea una rama: `git switch -c tu-nombre/lo-que-haces`.
3. Haz cambios pequeños. Antes de hacer commit, ejecuta `npm run comprobar`.
4. Abre un PR contra `main`. La CI (`.github/workflows/comprobar.yml`) valida los datos, los tipos, los tests y el build.
5. Si el PR cambia una decisión, anótala en [docs/decisiones.md](docs/decisiones.md).

## Dónde va cada cosa

| Quiero… | Toco… |
| --- | --- |
| Añadir o cambiar una situación, vecino, acción, evento o regla | `docs/datos/*.json` y después `npm run validar` |
| Cambiar cómo se calculan las consecuencias | `src/motor/` y un test en `src/motor/motor.test.ts` |
| Cambiar lo que dice la IA | `src/ia/prompts.ts` (texto) o `src/ia/esquemas.ts` (forma de la salida) |
| Añadir una pantalla o un panel | `src/componentes/` y `src/app/page.tsx` |
| Añadir un dato real de Lleida | `docs/lleida/contexto.md`, **con fuente** |

## Normas

- **Motor puro:** `src/motor/` no importa React ni hace llamadas de red. Cada función recibe un `Estado` y devuelve uno nuevo.
- **Determinismo:** todo lo aleatorio pasa por `src/motor/rng.ts` con la semilla de la partida. Con la misma semilla y las mismas decisiones, el resultado es el mismo.
- **La clave de la API solo en el servidor:** `src/ia/cliente.ts` importa `server-only`. Nunca pongas la clave en el cliente ni la subas: `.env.local` está en `.gitignore`.
- **Sin estereotipos:** los rasgos son individuales. Las personas en situación de calle o recién llegadas nunca son «el problema».
- **Nada sin medir:** si escribes una cifra, pon de dónde sale. Si es una estimación, dilo.
- **Idioma:** el código y la documentación van en castellano; los textos del juego, en castellano, con el catalán opcional (decisión D3).
- **Commits:** en castellano, en imperativo («Añade…», «Corrige…»).

## Ver la partida sin interfaz

```bash
npm run simular -- 42 sancion     # semilla 42, siempre la opción de sanción
```

Muestra los indicadores, la satisfacción por perfil y las reglas que han saltado. Sirve para equilibrar números sin abrir el navegador.
