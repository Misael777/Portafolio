import { FAQS } from "@/lib/agent/faq";
import { toolTargets } from "@/lib/agent/tools";
import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";
import { ChatLauncher } from "./ChatLauncher";
import type { TourStop } from "./GuideBar";

/** Servidor: textos, sugerencias (preguntas en caché), IDs válidos para las acciones y el guion del tour. */
export function Chat({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const p = profile;
  const sectionLabels = { hero: t(COPY.homeLabel), ...Object.fromEntries(p.sections.map((s) => [s.id, s.label[locale]])) };
  const kyndryl = p.experience.find((e) => e.id === "kyndryl")!;
  const creditex = p.experience.find((e) => e.id === "creditex")!;
  const prosthesis = p.projects.find((x) => x.id === "prosthesis")!;

  // El tour no usa el modelo (no gasta cuota): el texto sale de profile.json.
  const tour: TourStop[] = [
    { title: t(COPY.tourIntroTitle), text: p.heroSummary[locale], action: { name: "navigate_to", args: { section_id: "hero" } } },
    { title: t(COPY.tourSkillsTitle), text: t(COPY.tourSkillsText), action: { name: "show_skill", args: { category: "llmops" } } },
    {
      title: t(COPY.tourExperienceTitle),
      text:
        locale === "es"
          ? `${kyndryl.role.es} en ${kyndryl.org.es} (${kyndryl.period.es}), donde trabaja en NOVA. Antes: ${creditex.role.es} en ${creditex.org.es} (${creditex.period.es}).`
          : `${kyndryl.role.en} at ${kyndryl.org.en} (${kyndryl.period.en}), working on NOVA. Before: ${creditex.role.en} at ${creditex.org.en} (${creditex.period.en}).`,
      action: { name: "navigate_to", args: { section_id: "experience" } },
    },
    {
      title: `${t(COPY.tourProjectsTitle)}: ${prosthesis.title[locale].split(" — ")[0]}`,
      text: `${prosthesis.results[0].text[locale]}. ${prosthesis.results[1].text[locale]}.`,
      action: { name: "highlight_project", args: { project_id: "prosthesis" } },
      extra: { label: t(COPY.tourOpen3d), action: { name: "open_modal", args: { project_id: "prosthesis", media_id: "prosthesis-3d" } } },
    },
    {
      title: t(COPY.tourContactTitle),
      text: `${p.availability[locale]}. ${p.contact.email}`,
      action: { name: "navigate_to", args: { section_id: "contact" } },
    },
  ];

  return (
    <ChatLauncher
      suggestions={FAQS.slice(0, 4).map((f) => f.q[locale])}
      targets={toolTargets(locale, sectionLabels)}
      tour={tour}
      guideLabels={{
        showing: t(COPY.chatShowing),
        stop: t(COPY.guideStop),
        next: t(COPY.guideNext),
        prev: t(COPY.guidePrev),
        finish: t(COPY.guideFinish),
        tourName: t(COPY.guideTourName),
        region: t(COPY.guideRegion),
      }}
      labels={{
        open: t(COPY.chatOpen),
        close: t(COPY.chatClose),
        title: t(COPY.chatTitle),
        subtitle: t(COPY.chatSubtitle),
        greeting: t(COPY.chatGreeting),
        placeholder: t(COPY.chatPlaceholder),
        send: t(COPY.chatSend),
        stop: t(COPY.chatStop),
        retry: t(COPY.chatRetry),
        loading: t(COPY.chatLoading),
        thinking: t(COPY.chatThinking),
        disclaimer: t(COPY.chatDisclaimer),
        you: t(COPY.chatYou),
        assistant: t(COPY.chatAssistant),
        errRate: t(COPY.chatErrRate),
        errQuota: t(COPY.chatErrQuota),
        errOffline: t(COPY.chatErrOffline),
        errLong: t(COPY.chatErrLong),
        errBusy: t(COPY.chatErrBusy),
        errGeneric: t(COPY.chatErrGeneric),
        email: t(COPY.chatEmail),
        showing: t(COPY.chatShowing),
        tour: t(COPY.chatTour),
        again: t(COPY.chatAgain),
        suggestions: t(COPY.suggestions),
        speechLang: t(COPY.speechLang),
        micStart: t(COPY.micStart),
        micStop: t(COPY.micStop),
        listening: t(COPY.listening),
        readAloud: t(COPY.readAloud),
        voice: t(COPY.voice),
        micDenied: t(COPY.micDenied),
        micFailed: t(COPY.micFailed),
        voicePrivacy: t(COPY.voicePrivacy),
        mailto: `mailto:${profile.contact.email}`,
      }}
    />
  );
}
