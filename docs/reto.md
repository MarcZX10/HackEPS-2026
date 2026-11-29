# El reto

**Convocante:** Ajuntament de Lleida, Serveis Digitals · HackEPS, noviembre de 2026 · **Premio:** 4 iPads A16 · [PDF original](repte-hackEPS-2026.pdf)

**Pregunta del reto:** ¿podéis crear una experiencia digital que ayude a entender que convivir significa tomar decisiones en una ciudad compartida por personas con necesidades, intereses y percepciones diferentes?

## Requisitos

| Requisito | Detalle |
| --- | --- |
| Mecánicas de juego | Situaciones, decisiones o conflictos sobre el uso compartido del espacio público |
| Perspectivas diferentes | Una misma decisión afecta de forma distinta a cada perfil |
| Consecuencias | Las decisiones cambian el sistema. No se busca una app informativa ni un trivial |
| Sin respuesta correcta | El objetivo es entender los equilibrios, no que todo el mundo acabe contento |
| IA obligatoria | El uso es libre, pero tiene que ser real, no decorativo |
| Formato | Web, móvil, escritorio o híbrido, funcional. Mockups, vídeo o presentación no bastan |
| Datos | No se proporciona dataset ni arquitectura |

**Perfiles de ejemplo del PDF:** vecino, joven, comerciante, mujer que usa el espacio de noche, persona mayor o con movilidad reducida.

**Indicadores de ejemplo del PDF:** convivencia, satisfacción, seguridad percibida, inclusión, actividad, ruido, limpieza, coste, uso del espacio público.

**Temas posibles:** civismo, limpieza y ruido, movilidad, uso del espacio público, seguridad percibida, perspectiva de género, accesibilidad, inclusión, diversidad generacional, mediación.

## Lista de comprobación de la demo final

El PDF (página 4) pide que la demo permita ver estos cinco puntos. La marca indica lo que el proyecto cumple hoy.

- [x] **Dos situaciones de convivencia o civismo.** Botellón en la ribera de Z02 (S116) y pelota en la plaza de Z01 (S300), con sus opciones en [datos/situaciones.json](datos/situaciones.json). Se ven en la visita guiada: `http://localhost:3000/?demo=1`. El guion está en [datos/demo.json](datos/demo.json).
- [x] **Tres o más perfiles o perspectivas.** 17 perfiles en [datos/perfiles.json](datos/perfiles.json). Se ven en «Explora › El barrio» (ánimo por perfil) y en las reacciones de cada semana.
- [x] **Decisiones o acciones de la persona usuaria.** Cada situación ofrece sus opciones. «Explora › Políticas» permite activar políticas de [datos/acciones.json](datos/acciones.json).
- [x] **Efectos diferentes sobre perfiles o indicadores.** Cada opción mueve de forma distinta los indicadores de cada zona y el ánimo de cada perfil. Se ve en «Explora › El barrio» y en «Explora › Evolución».
- [ ] **Uso real de la IA.** Implementado: Haiku escribe pensamientos, reacciones y las respuestas a los vecinos; Opus escribe la crónica y el informe final (`src/ia/cliente.ts`). Si la API falla, el panel «Uso de la IA» de «Explora › Crónica» lo marca como «sin conexión». **Pendiente:** no se ha probado todavía con una clave real.

El modo infantil no lo pide el reto. Es una decisión del equipo (D7 en [decisiones.md](decisiones.md)).
