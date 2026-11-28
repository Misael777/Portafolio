---
id: portfolio-site
title: About this portfolio and its AI assistant
target: hero
---
This portfolio is a single-page site built by Misael with Next.js 16 (App Router), React 19, Tailwind CSS 4, framer-motion and three.js, deployed on Vercel's free tier. Everything runs on free tiers.

The 3D model of the shoulder prosthesis was converted from the original CAD files: FreeCAD tessellates the STEP parts, Blender rebuilds the 48-part assembly from the Simscape Multibody export, and gltf-transform compresses it to about 326 KB.

The assistant (this chat) answers only from the portfolio content using keyword retrieval (BM25) over the profile and project notes, and a free open-weight model served through OpenRouter. It has a small daily quota; when it runs out, visitors can email Misael directly.

Este portafolio es una página única hecha por Misael con Next.js 16, React 19, Tailwind CSS 4, framer-motion y three.js, desplegada en el plan gratuito de Vercel. El asistente responde solo con el contenido del portafolio (recuperación BM25) usando un modelo gratuito vía OpenRouter.
