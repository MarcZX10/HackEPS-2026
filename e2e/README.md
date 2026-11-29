# Pruebas de extremo a extremo

Scripts de Playwright para Python que recorren la web como lo haría una persona. Cada script imprime sus pasos con `[OK  ]` o `[FALLO]` y un resumen; las capturas van a `e2e/capturas/` (no se suben).

| Script | Qué prueba |
| --- | --- |
| `01_visita_guiada.py` | Los 13 pasos de la visita guiada en escritorio y móvil, «Hazlo por mí», Atrás, Esc |
| `02_modo_adulto.py` | 52 semanas con teclas y clics, opciones no disponibles, presupuesto, fin de partida y «Jugar otra vez» |
| `03_modo_infantil.py` | 52 semanas en modo infantil, tarjeta final y «Volver a empezar» |
| `04_ficha_vecino.py` | Ficha como diálogo modal desde la lista y desde el mapa, Esc y foco, búsqueda y paginación de los 1240 |
| `05_teclado.py` | Tab por toda la página, «Saltar al juego», pestañas con flechas, interruptor de atajos |
| `06_mapa.py` | Zoom, desplazamiento, pausa, franjas, capas, consell anterior y siguiente, avisos sin tapar controles |
| `07_responsive_tema.py` | 360, 390, 768, 1024 y 1440 px en claro y oscuro: sin scroll horizontal ni controles cortados |
| `08_recarga_modo.py` | El modo guardado se restaura al recargar sin pasar por «Adulto» |
| `09_idiomas.py` | Sin nada guardado, catalán; cambiar a English y a Castellano en Configuració cambia toda la página al momento (cabecera, situación, pestañas, mapa, ficha de vecino, visita guiada); la recarga mantiene el idioma sin parpadeo; busca restos de castellano en el texto visible en catalán e inglés |

Los scripts 01 a 08 fijan el castellano antes de cargar (`IDIOMA_PRUEBAS` en `comun.py`, con `add_init_script` sobre `localStorage`, clave `lleida-viva-ajustes`), porque buscan textos en castellano. `09_idiomas.py` no lo fija: prueba el catalán por defecto.

En `09_idiomas.py`, `RESTOS_CONOCIDOS` lista los textos sin traducir ya conocidos (pendientes en el código o en los datos). Un resto nuevo hace fallar la prueba. Los detectores de palabras están en `CASTELLANO_NO_CA` y `CASTELLANO_NO_EN`.

## Uso

Necesita Playwright para Python (`pip install playwright` y `python -m playwright install chromium`) y la web en marcha, mejor la versión de producción en modo sin IA:

```bash
npm run build
LLEIDA_VIVA_SIN_IA=1 npx next start -p 3127
python e2e/01_visita_guiada.py      # o cualquier otro; LLEIDA_URL cambia la dirección
```

Última ejecución completa: pendiente de registrar (ver el comentario de la tarea).
