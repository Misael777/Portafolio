# Media del portafolio: cómo agregar tus capturas y videos

1. Crea `public/media/raw/<id-del-proyecto>/` y deja ahí los **originales**: PNG, JPG, WebP o GIF para imágenes, y MP4, MOV, WebM o MKV para videos.
   Esa carpeta `raw/` **no se sube a git**.
2. (Recomendado) Agrega `captions.json` en la misma carpeta con el texto alternativo en EN/ES:
   ```json
   {
     "01-dashboard.png": { "en": "Finance dashboard with test data", "es": "Panel de finanzas con datos de prueba" },
     "02-demo.mp4":      { "en": "Approval flow demo", "es": "Demo del flujo de aprobaciones" }
   }
   ```
   **Subtítulos** (obligatorios si el video tiene narración, WCAG 1.2.2): junto al video pon `02-demo.en.vtt` y/o `02-demo.es.vtt` en formato WebVTT:
   ```
   WEBVTT

   00:00.000 --> 00:04.000
   Here the robot lifts the arm to 90°.
   ```
3. Ejecuta `npm run media`. El script:
   - convierte las imágenes a WebP (1600 y 800 px) y los videos a MP4 H.264 ≤ 1280 px con póster;
   - escribe las versiones web en `public/media/<id>/` (estas sí se publican);
   - genera `src/content/media.json`.
4. Haz commit de `public/media/<id>/` y `src/content/media.json`.

**Orden:** alfabético. Usa los prefijos `01-`, `02-`… La **primera** imagen o video es la portada de la tarjeta.
**Videos:** menos de 2 min. Si duran más, el script avisa; súbelos a YouTube.

## IDs de proyecto (carpetas válidas)

| Carpeta `raw/<id>/` | Proyecto | Notas |
|---|---|---|
| `prosthesis` | Prótesis de hombro | Imágenes de `Imagenes/`, `Demo1.mp4`, planos exportados a PNG |
| `construction-erp` | ERP para constructora | ⚠️ Solo capturas con **datos de prueba**; nada de `Documentacion/Cliente/` |
| `teleios` | TELEIOS | Clips de `docs/presentacion/videos/`, logo |
| `etextile` | Prenda inteligente | ⚠️ Invención sin patente: solo el aspecto exterior del polo. Sin esquemas, parámetros, hilo ni paper |
| `creditex-vision` | Visión industrial | Sin datos de producción ni códigos de lote |
| `creditex-scheduling` | Scheduling con algoritmos genéticos | Gantt o curva de fitness |
| `llm-agents` | Agentes LLM | ⚠️ Sin nombres de alumnos |
| `pos-accounting-integration` | Integración POS → contabilidad | Sin datos ni nombre del cliente |
| `cvat-agents` | Agentes para CVAT | |
| `trading-research` | Bot de trading | |
| `nova` | NOVA | ⛔ **Bajo NDA: el script se niega a procesarla.** No se publica media de NOVA |

Las carpetas que no coinciden con un id de `src/content/profile.json` se ignoran con un aviso.
