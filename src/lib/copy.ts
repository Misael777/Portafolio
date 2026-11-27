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
} as const;

type Leaf = { en: string; es: string };
export function t(entry: Leaf) {
  return entry[locale];
}
export { COPY };
