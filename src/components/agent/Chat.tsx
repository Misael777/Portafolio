import { FAQS } from "@/lib/agent/faq";
import { COPY, t } from "@/lib/copy";
import { locale, profile } from "@/lib/profile";
import { ChatLauncher } from "./ChatLauncher";

/** Servidor: arma textos y sugerencias (las preguntas frecuentes en caché) para el chat flotante. */
export function Chat() {
  return (
    <ChatLauncher
      suggestions={FAQS.slice(0, 4).map((f) => f.q[locale])}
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
        mailto: `mailto:${profile.contact.email}`,
      }}
    />
  );
}
