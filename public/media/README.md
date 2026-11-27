# Media del portafolio — dónde dejar tus capturas y videos

Deja los **originales** en `public/media/raw/<proyecto>/` (esa carpeta NO se sube a git).
En el Sprint 3, `npm run media` (script `scripts/optimize-media.mjs`) los convierte a WebP/AVIF y MP4/WebM livianos
y los copia aquí, en `public/media/<proyecto>/`, que sí se publica.

| Carpeta `raw/<proyecto>/` | Qué se espera | Notas |
|---|---|---|
| `prosthesis/` | Demo1.mp4, figuras de `Imagenes/`, planos exportados a PNG | Ya identificados en AUDIT.md §4 |
| `construni-erp/` | Capturas y video de uso **con datos de prueba** | Nada de `Documentacion/Cliente/` |
| `teleios/` | Clips de `docs/presentacion/videos/`, logo | |
| `etextile/` | Solo renders del polo (aspecto exterior) | ⚠️ Invención sin patente: nada de esquemas, parámetros, hilo resonante ni paper |
| `creditex/` | Capturas del dashboard o de inspección | Sin datos de producción |
| `agents/` | Capturas de SysInicial y de la plataforma RAG | ⚠️ Sin nombres de alumnos |
| `nova/` | (vacío) | ⚠️ Material bajo NDA: no se publica media de NOVA |

Nombres de archivo: minúsculas y guiones (`dashboard-finanzas.png`). Videos < 2 min.
