import { profile, type Locale, type Localized } from "@/lib/profile";

/**
 * Preguntas frecuentes con respuesta precalculada: no gastan cuota del modelo.
 * Las respuestas se arman con los datos de profile.json, así que nunca se desalinean del sitio.
 * Son también las sugerencias iniciales del chat.
 */
type Faq = { id: string; q: Localized; a: Localized };

const p = profile;
const project = (id: string) => p.projects.find((x) => x.id === id)!;
const exp = (id: string) => p.experience.find((x) => x.id === id)!;
const skill = (id: string) => p.skills.find((x) => x.id === id)!;
const prosthesis = project("prosthesis");
const vision = project("creditex-vision");
const kyndryl = exp("kyndryl");
const nova = project("nova");

export const FAQS: Faq[] = [
  {
    id: "what-does-he-do",
    q: { en: "What does Misael do?", es: "¿A qué se dedica Misael?" },
    a: {
      en: `${p.heroSummary.en}\n\nToday he is ${kyndryl.role.en} at ${kyndryl.org.en}. Before that he spent over two years in industrial AI at Creditex (computer vision on NVIDIA GPUs, production scheduling).`,
      es: `${p.heroSummary.es}\n\nHoy es ${kyndryl.role.es} en ${kyndryl.org.es}. Antes pasó más de dos años en IA industrial en Creditex (visión por computadora en GPUs NVIDIA, planificación de producción).`,
    },
  },
  {
    id: "nova",
    q: { en: "What is NOVA?", es: "¿Qué es NOVA?" },
    a: {
      en: `NOVA (Next-gen Operation Visibility & AI-driven Automation) is the platform Misael works on at ${kyndryl.org.en}. ${nova.problem.en}

${nova.solution.en}

${nova.note?.en ?? ""}`,
      es: `NOVA (Next-gen Operation Visibility & AI-driven Automation) es la plataforma en la que Misael trabaja en ${kyndryl.org.es}. ${nova.problem.es}

${nova.solution.es}

${nova.note?.es ?? ""}`,
    },
  },
  {
    id: "prosthesis",
    q: { en: "Tell me about the shoulder prosthesis", es: "Cuéntame de la prótesis de hombro" },
    a: {
      en: `${prosthesis.solution.en}\n\n${prosthesis.results.map((r) => `- ${r.text.en}`).join("\n")}\n\nYou can explore the 3D assembly in the Projects section.`,
      es: `${prosthesis.solution.es}\n\n${prosthesis.results.map((r) => `- ${r.text.es}`).join("\n")}\n\nPuedes explorar el ensamble en 3D en la sección Proyectos.`,
    },
  },
  {
    id: "gpu",
    q: { en: "What is his GPU and CUDA experience?", es: "¿Qué experiencia tiene con GPUs y CUDA?" },
    a: {
      en: `${skill("gpu").items.join(" · ")}.\n\nIn production at Creditex: ${vision.solution.en} Result: ${vision.results.map((r) => r.text.en).join("; ")}.`,
      es: `${skill("gpu").items.join(" · ")}.\n\nEn producción en Creditex: ${vision.solution.es} Resultado: ${vision.results.map((r) => r.text.es).join("; ")}.`,
    },
  },
  {
    id: "contact",
    q: { en: "How can I contact him?", es: "¿Cómo lo contacto?" },
    a: {
      en: `By email: ${p.contact.email}. His code is on GitHub: ${p.contact.github}. ${p.contact.location.en}.`,
      es: `Por correo: ${p.contact.email}. Su código está en GitHub: ${p.contact.github}. ${p.contact.location.es}.`,
    },
  },
  {
    id: "availability",
    q: { en: "Is he open to remote roles?", es: "¿Está disponible para trabajo remoto?" },
    a: {
      en: `${p.availability.en}. He is based in ${p.contact.location.en.split(" · ")[0]}. The fastest way to start a conversation is email: ${p.contact.email}.`,
      es: `${p.availability.es}. Vive en ${p.contact.location.es.split(" · ")[0]}. La forma más rápida de conversar es por correo: ${p.contact.email}.`,
    },
  },
];

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const lookup = new Map<string, { faq: Faq; locale: Locale }>();
for (const faq of FAQS) for (const locale of ["en", "es"] as const) lookup.set(norm(faq.q[locale]), { faq, locale });

/** Respuesta en caché si el mensaje coincide con una pregunta frecuente (en cualquiera de los dos idiomas). */
export function cachedAnswer(text: string): string | null {
  const hit = lookup.get(norm(text));
  return hit ? hit.faq.a[hit.locale] : null;
}
