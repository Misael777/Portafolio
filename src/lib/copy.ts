import { locale } from "@/lib/profile";

/** Textos fijos de la interfaz (no son datos del perfil). El selector ES/EN llega en el Sprint 7. */
const COPY = {
  skillsLabel: { en: "Expertise", es: "Especialidad" },
  skillsTitle: { en: "Core technical stack", es: "Stack técnico" },
  skillsIntro: {
    en: "From GPU kernels and quantized LLMs to enterprise integrations and parallel robots.",
    es: "De kernels en GPU y LLMs cuantizados a integraciones empresariales y robots paralelos.",
  },
  experienceLabel: { en: "Career", es: "Trayectoria" },
  experienceTitle: { en: "Experience", es: "Experiencia" },
  educationLabel: { en: "Foundations", es: "Bases" },
  educationTitle: { en: "Education & research", es: "Formación e investigación" },
  viewRepo: { en: "View repository", es: "Ver repositorio" },
  contactLabel: { en: "Contact", es: "Contacto" },
  contactTitle: { en: "Let's build something intelligent.", es: "Construyamos algo inteligente." },
  contactIntro: {
    en: "Open to international remote roles in AI infrastructure, LLMOps and applied AI. The fastest way to reach me is email.",
    es: "Abierto a roles remotos internacionales en infraestructura de IA, LLMOps e IA aplicada. La forma más rápida de contactarme es por email.",
  },
  copy: { en: "Copy", es: "Copiar" },
  copied: { en: "Copied", es: "Copiado" },
  emailCopied: { en: "Email copied to clipboard", es: "Email copiado al portapapeles" },
  location: { en: "Location", es: "Ubicación" },
  kind: {
    degree: { en: "Degree", es: "Título" },
    thesis: { en: "Thesis", es: "Tesis" },
    research: { en: "Research", es: "Investigación" },
  },
  builtWith: { en: "Built with Next.js · deployed on Vercel", es: "Hecho con Next.js · desplegado en Vercel" },
  projectsLabel: { en: "Selected work", es: "Trabajo seleccionado" },
  projectsTitle: { en: "Projects", es: "Proyectos" },
  projectsIntro: {
    en: "Each one told as problem → solution → result, with the evidence behind every number.",
    es: "Cada uno contado como problema → solución → resultado, con la evidencia detrás de cada cifra.",
  },
  moreProjects: { en: "More projects", es: "Más proyectos" },
  problem: { en: "Problem", es: "Problema" },
  solution: { en: "Solution", es: "Solución" },
  results: { en: "Results", es: "Resultados" },
  stack: { en: "Stack", es: "Stack" },
  openCase: { en: "Open case study", es: "Ver caso completo" },
  details: { en: "Details", es: "Detalles" },
  close: { en: "Close", es: "Cerrar" },
  gallery: { en: "Media gallery", es: "Galería" },
  previous: { en: "Previous", es: "Anterior" },
  next: { en: "Next", es: "Siguiente" },
  video: { en: "Video", es: "Video" },
  nda: { en: "Under NDA", es: "Bajo NDA" },
  confidential: { en: "Confidential", es: "Confidencial" },
  source: { en: "Source", es: "Fuente" },
  noMedia: { en: "Visuals coming soon", es: "Material visual en camino" },
  explore3d: { en: "Explore in 3D", es: "Explorar en 3D" },
  model3d: { en: "3D model", es: "Modelo 3D" },
  viewerHint: {
    en: "Drag to rotate, scroll or pinch to zoom. Keyboard: arrows rotate, + and − zoom, 0 resets.",
    es: "Arrastra para rotar; rueda o pellizco para el zoom. Teclado: flechas rotan, + y − hacen zoom, 0 reinicia.",
  },
  exploded: { en: "Exploded view", es: "Vista explosionada" },
  showTorso: { en: "Torso", es: "Torso" },
  resetView: { en: "Reset view", es: "Reiniciar vista" },
  parts: { en: "Parts", es: "Piezas" },
  loading3d: { en: "Loading 3D model…", es: "Cargando modelo 3D…" },
  error3d: {
    en: "The 3D viewer is not available on this device. Showing a render instead.",
    es: "El visor 3D no está disponible en este dispositivo. Se muestra un render.",
  },
} as const;

type Leaf = { en: string; es: string };
export function t(entry: Leaf) {
  return entry[locale];
}
export { COPY };
