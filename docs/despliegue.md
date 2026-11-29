# Despliegue

Lleida Viva se publica de dos maneras. La primera es automática.

## GitHub Pages (automático)

**Dirección:** https://marczx10.github.io/HackEPS-2026/

Cada `push` a `main` ejecuta `.github/workflows/pages.yml`, que compila una versión **estática** del juego y la publica. No sirve el README: sirve la web.

| Paso | Qué hace |
| --- | --- |
| `npm run build` con `PAGES=1` | `next.config.ts` activa `output: "export"`, la ruta base `/HackEPS-2026`, `trailingSlash` e imágenes sin optimizar. Desactiva `cacheComponents` y PPR, que la exportación no admite. Next omite la ruta `/api/ia` (POST) en la salida estática; no se modifica el árbol de fuentes |
| Subir `out/` y desplegar | `upload-pages-artifact` y `deploy-pages` |

**La IA en esa versión.** No hay servidor, así que no hay llamada a Claude: la IA va en **modo sin conexión**, en el navegador (`NEXT_PUBLIC_SIN_SERVIDOR=1`, `src/ia/local.ts`). Las reacciones, la crónica y el informe salen de los textos del motor, en los tres idiomas, y la interfaz lo indica como «sin conexión». Para enseñar la IA real hace falta un despliegue con servidor (siguiente apartado).

**Rutas.** Con la ruta base `/HackEPS-2026`, todo lo que va en `public/` se pide con ese prefijo. El manifest (`public/manifest.webmanifest`) usa rutas relativas para valer con o sin ella; la imagen para compartir lleva la dirección completa gracias a `metadataBase` (`NEXT_PUBLIC_SITIO`).

**Ajuste del repositorio.** En *Settings → Pages*, el origen (*Source*) tiene que ser **GitHub Actions**. Si estuviera en «Deploy from a branch», GitHub publicaría el README.

**Probar la exportación en local:**

```bash
PAGES=1 LLEIDA_VIVA_SIN_IA=1 npm run build   # genera out/
npm run preview:static                     # sirve out/ bajo / y /HackEPS-2026/ en localhost:3127
```

No uses `next start` para esta compilación: sirve el build de servidor de Next y no la carpeta exportada. El preview estático usa `http://localhost:3400/` o `http://localhost:3400/HackEPS-2026/`.

## Con servidor (IA real)

La build normal (`npm run build` y `npm start`) incluye `/api/ia`, que llama a Claude si hay `ANTHROPIC_API_KEY` y, si no, responde en modo sin conexión. Para iniciar el build de producción local en `http://localhost:3127/`, usa `npm run start:local`. Sirve cualquier hosting de Node (Vercel, por ejemplo: conectar el repositorio, añadir la clave en las variables de entorno, sin más configuración). Con `LLEIDA_VIVA_SIN_IA=1` fuerza el modo sin conexión.

Pendiente que solo puede hacer una persona: iniciar sesión en el hosting elegido y añadir la clave de la API. Ver [juego/plan.md](juego/plan.md).
