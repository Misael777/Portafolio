# Portafolio — Misael David Linares Warthon

Portafolio interactivo (single-page) con portada inmersiva, proyectos con video y modelos 3D, y un agente IA que guía la visita.
Plan completo: `../PLAN.md` · Auditoría de contenido: `../AUDIT.md` (fuera del repo).

## Stack (100 % gratuito)
- **Next.js 16** (App Router, TypeScript, Turbopack) · **Tailwind CSS 4** · **Framer Motion** · **zod**
- 3D: `@google/model-viewer` / three.js (Sprint 4) · Agente: Vercel AI SDK + OpenRouter `:free` (Sprint 5)
- Deploy: **Vercel Hobby**

> Se usa Next 16 en lugar de 14: la línea 14.2.x ya no recibe parches de seguridad (avisos de severidad alta corregidos solo desde 15.5.21).

## Requisitos
Node ≥ 20.9 (probado con 22) · npm

## Uso
```bash
npm install
cp .env.example .env.local   # completar si se usa el agente
npm run dev                  # http://localhost:3000
npm run lint && npm run typecheck && npm run build
npm run media                # capturas y videos: public/media/raw/<id>/ -> WebP/MP4 (ver public/media/README.md)
npm run cad                  # prótesis: STEP -> GLB con FreeCAD + Blender + gltf-transform (local, no en CI)
```

## Estructura
```
src/
  app/                 rutas (page.tsx = single page) y api/ (chat, Sprint 5)
  components/
    canvas/            fog cloud (Canvas2D)
    sections/          Cover, Hero, Skills, Experience, Projects, Education, Contact
    media/             Modal, Gallery, VideoPlayer, ModelViewer
    agent/             ChatPanel, ToolBus
    ui/                Cursor, ScrollProgress, Nav
  content/             profile.json (única fuente de verdad) + docs/*.md para el agente
  lib/                 esquemas zod, utilidades
public/media/          assets optimizados (ver public/media/README.md)
legacy/prototype.html  prototipo vanilla original (solo local, en .gitignore)
```

## Variables de entorno
Ver [.env.example](.env.example). La clave de OpenRouter solo vive en `.env.local` y en Vercel; nunca en el código.

## Privado
`private/` (paquete NOVA, CV) está en `.gitignore` y **nunca** se publica. El repositorio es público.

## Deploy
Conectar el repo en vercel.com (o `npx vercel login` + `npx vercel`). Cada rama `sprint-*` genera un preview.
