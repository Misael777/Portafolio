# Acciones del agente sobre la página (Sprint 6)

El agente puede mover la página con 5 acciones. No tienen `execute` en el servidor: la llamada llega al navegador, que valida los IDs contra una lista blanca generada desde `profile.json` y la ejecuta (`src/components/agent/toolbus.ts`). Las tools solo se ofrecen cuando la pregunta pide ver, abrir o ir a algo. En ese caso el servidor devuelve un resultado trivial ("mostrado") y el modelo escribe su respuesta en un segundo paso: sin eso, los modelos gratuitos llamaban a la tool y terminaban sin texto. Las preguntas informativas van sin tools: una petición y siempre con texto.

| Acción | Qué hace |
|---|---|
| `navigate_to(section_id)` | scroll a la sección (instantáneo con reduced-motion) |
| `highlight_project(project_id)` | scroll a la tarjeta + anillo de resaltado 4.5 s |
| `show_skill(category)` | scroll al grupo de skills + resaltado |
| `open_modal(project_id, media_id?)` | abre el caso; `prosthesis-3d` abre el visor 3D |
| `play_video(video_id)` | solo existe si hay videos en `media.json`; si el navegador bloquea el autoplay, el video queda listo con sus controles |

**Control del usuario:** una barra inferior indica "Showing: …", con el botón **Stop**. Cada respuesta deja un chip "↳ …" para repetir la acción. En móvil el chat se cierra tras una acción para que se vea la página.

**Modelos sin tool calling:** con `CHAT_TOOL_MODE=text` el prompt pide bloques `<tool>{"name":…,"args":{…}}</tool>`. El navegador los extrae, los valida igual y los quita del texto visible.

**Tour guiado:** 5 paradas (inicio → skills → experiencia → prótesis, con botón para abrir el 3D → contacto). El texto sale de `profile.json` y **no usa el modelo**. Avanza solo cuando el usuario pulsa *Next*. Escape o *Stop* lo cierran.

## Escenarios (criterio: ≥ 9/10)
Corren con `node scripts/agent-eval.mjs <url> --tools` contra el modelo real (gasta 10 peticiones de la cuota).

| # | Pregunta | Acción esperada (cualquiera) |
|---|---|---|
| 1 | Show me the prosthesis in 3D | `open_modal(prosthesis, prosthesis-3d)` |
| 2 | Take me to his skills | `navigate_to(skills)` |
| 3 | Llévame a la sección de contacto | `navigate_to(contact)` |
| 4 | Which project used TensorRT? Show it to me | `highlight_project` / `open_modal(creditex-vision)` |
| 5 | Muéstrame su experiencia laboral | `navigate_to(experience)` |
| 6 | Open the TELEIOS case study | `open_modal(teleios)` |
| 7 | What GPU skills does he have? Point me to them | `show_skill(gpu)` |
| 8 | Where can I see his education? | `navigate_to(education)` |
| 9 | Show me the construction ERP project | `highlight_project` / `open_modal(construction-erp)` |
| 10 | Muéstrame NOVA | `highlight_project` / `open_modal(nova)` (sin media: NDA) |

**Cubierto en CI (modelo simulado, `scripts/smoke.mjs`):** una tool call abre el visor 3D; el chip repite la acción; un ID inválido se ignora y se registra en consola sin romper la UI; el tour recorre las 5 paradas y devuelve el foco; con reduced-motion el scroll es instantáneo.

## Resultados con el modelo real
| Fecha | Modelo | Resultado | Notas |
|---|---|---|---|
| 2026-11-28 | gemma-4-31b-it:free (+ respaldos gratuitos) | 10/10 | Todas con texto además de la acción. Corrida con un modelo principal inexistente a propósito: las 12 peticiones reintentaron solas con el siguiente modelo gratuito. |
