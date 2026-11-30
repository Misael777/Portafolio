"use client";

import { useChat } from "@ai-sdk/react";
import { APICallError, DefaultChatTransport, type UIMessage } from "ai";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { ToolTargets } from "@/lib/agent/tools";
import { parseToolTags, runTool, stripToolTags, type ToolCall } from "./toolbus";
import { useSpeechRecognition, useSpeechSynthesis, useVoiceSupport } from "./voice";

export type ChatLabels = Record<
  | "open"
  | "close"
  | "title"
  | "subtitle"
  | "greeting"
  | "placeholder"
  | "send"
  | "stop"
  | "retry"
  | "loading"
  | "thinking"
  | "disclaimer"
  | "you"
  | "assistant"
  | "errRate"
  | "errQuota"
  | "errOffline"
  | "errLong"
  | "errBusy"
  | "errGeneric"
  | "email"
  | "showing"
  | "tour"
  | "again"
  | "suggestions"
  | "speechLang"
  | "micStart"
  | "micStop"
  | "listening"
  | "readAloud"
  | "voice"
  | "micDenied"
  | "micFailed"
  | "voicePrivacy",
  string
> & { mailto: string };

const MAX_CHARS = 500;
const HISTORY = 10;

type ErrKind = "rate" | "quota" | "offline" | "long" | "busy" | "generic";
function classify(error: Error | undefined): ErrKind | null {
  if (!error) return null;
  if (APICallError.isInstance(error)) {
    let code = "";
    try {
      code = JSON.parse(error.responseBody ?? "{}").code ?? "";
    } catch {}
    if (code === "rate_limited") return "rate";
    if (code === "daily_quota") return "quota";
    if (code === "not_configured") return "offline";
    if (code === "too_long") return "long";
    return error.statusCode && error.statusCode >= 500 ? "busy" : "generic";
  }
  return error.message === "upstream_error" ? "busy" : "generic";
}

type Props = { open: boolean; onClose: () => void; onTour: () => void; suggestions: string[]; labels: ChatLabels; targets: ToolTargets };

export default function ChatWindow({ open, onClose, onTour, suggestions, labels, targets }: Props) {
  // en móvil el panel tapa la página: tras una acción se cierra para que se vea (el chat queda guardado)
  const act = (call: ToolCall) => {
    const r = runTool(call, targets, { showing: labels.showing });
    if (r.ok && window.matchMedia("(max-width: 639px)").matches) onClose();
    return r;
  };
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        // el servidor solo usa las últimas vueltas: no hace falta enviar todo
        prepareSendMessagesRequest: ({ messages }) => ({ body: { messages: messages.slice(-HISTORY) } }),
      }),
    [],
  );
  const { messages, sendMessage, status, stop, error, regenerate, clearError } = useChat({ transport });

  // acciones del agente: cada tool call que llega en la respuesta se ejecuta una sola vez
  const ranCalls = useRef(new Set<string>());
  useEffect(() => {
    const m = messages.at(-1);
    if (!m || m.role !== "assistant") return;
    for (const p of m.parts) {
      if (!p.type.startsWith("tool-") || !("toolCallId" in p) || !("input" in p) || !p.input) continue;
      if (p.state === "input-streaming" || ranCalls.current.has(p.toolCallId)) continue;
      ranCalls.current.add(p.toolCallId);
      act({ name: p.type.slice(5), args: p.input as Record<string, unknown> });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- act depende de props estables
  }, [messages]);
  // modo texto: bloques <tool> en la respuesta terminada (una sola vez por mensaje)
  const ranTags = useRef(new Set<string>());
  useEffect(() => {
    if (status !== "ready") return;
    const m = messages.at(-1);
    if (!m || m.role !== "assistant" || ranTags.current.has(m.id)) return;
    ranTags.current.add(m.id);
    const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    for (const call of parseToolTags(text)) act(call);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- act depende de props estables
  }, [status, messages]);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const err = classify(error);

  // --- voz (Sprint 8): dictado → se envía como un mensaje más (las acciones funcionan igual) ---
  const support = useVoiceSupport();
  const [readAloud, setReadAloud] = useState(false);
  const tts = useSpeechSynthesis(labels.speechLang);
  const toggleReadAloud = () => {
    if (readAloud) tts.cancel();
    else {
      tts.unlock();
      // no leer lo que ya estaba en pantalla: solo las respuestas nuevas
      const last = messages.at(-1);
      if (last?.role === "assistant") tts.skip(last.id, textOf(last).length);
    }
    setReadAloud(!readAloud);
  };
  useEffect(() => {
    if (!readAloud) return;
    const m = messages.at(-1);
    if (!m || m.role !== "assistant") return;
    tts.feed(m.id, textOf(m), status === "ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- feed es estable mientras no cambie la voz
  }, [messages, status, readAloud]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy || t.length > MAX_CHARS) return;
    clearError();
    tts.cancel(); // una pregunta nueva corta la lectura anterior
    void sendMessage({ text: t });
    setInput("");
  };

  const stt = useSpeechRecognition(labels.speechLang, (text) => send(text));
  const toggleMic = () => {
    if (stt.listening) return stt.stop();
    tts.cancel();
    if (support.tts && !readAloud) {
      // quien habla espera oír la respuesta: se activa la lectura (desactivable con el botón del parlante)
      tts.unlock();
      const last = messages.at(-1);
      if (last?.role === "assistant") tts.skip(last.id, textOf(last).length);
      setReadAloud(true);
    }
    stt.start();
  };
  useEffect(() => {
    if (!open) {
      tts.cancel();
      stt.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cerrar el panel
  }, [open]);

  const errorText: Record<ErrKind, string> = {
    rate: labels.errRate,
    quota: labels.errQuota,
    offline: labels.errOffline,
    long: labels.errLong,
    busy: labels.errBusy,
    generic: labels.errGeneric,
  };

  return (
    <section
      id="chat-panel"
      className="chat-panel"
      hidden={!open}
      role="dialog"
      aria-modal="false"
      aria-labelledby="chat-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="chat-head">
        <div>
          <h2 id="chat-title" className="text-sm font-semibold text-fg">
            {labels.title}
          </h2>
          <p className="text-xs text-muted">{labels.subtitle}</p>
        </div>
        {support.tts && (
          <button type="button" className="chat-icon-btn ml-auto" aria-pressed={readAloud} onClick={toggleReadAloud} data-voice-toggle>
            <span className="sr-only">{labels.readAloud}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z" />
              {readAloud ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6M21 9l-5 6" />}
            </svg>
          </button>
        )}
        <button type="button" className="chat-icon-btn" onClick={onClose}>
          <span className="sr-only">{labels.close}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      {readAloud && tts.voices.length > 1 && (
        <div className="chat-voice">
          <label htmlFor="chat-voice-select">{labels.voice}</label>
          <select id="chat-voice-select" value={tts.voiceURI} onChange={(e) => tts.chooseVoice(e.target.value)}>
            {tts.voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      )}

      <div ref={logRef} className="chat-log" role="log" aria-live="polite" aria-relevant="additions" tabIndex={0} aria-label={labels.title}>
        <div className="chat-msg chat-msg-ai">
          <p>{labels.greeting}</p>
        </div>
        {messages.length === 0 && (
          <button type="button" className="chat-tour" onClick={onTour}>
            <span aria-hidden="true">▶</span> {labels.tour}
          </button>
        )}
        {messages.length === 0 && (
          <ul className="chat-suggestions" aria-label={labels.suggestions}>
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  className="chip model-chip text-left"
                  onClick={() => {
                    // la lista desaparece al enviar: el foco pasa al campo de texto (si no, se pierde y Escape no cierra)
                    inputRef.current?.focus();
                    send(s);
                  }}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        {messages.map((m) => (
          <Message key={m.id} message={m} labels={labels} targets={targets} act={act} />
        ))}
        {status === "submitted" && (
          <div className="chat-msg chat-msg-ai" aria-label={labels.thinking}>
            <span className="chat-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="sr-only">{labels.thinking}</span>
          </div>
        )}
        {err && (
          <div className="chat-error" role="alert">
            <p>{errorText[err]}</p>
            {(err === "quota" || err === "offline" || err === "rate") && (
              <a className="link-arrow text-sm" href={labels.mailto}>
                {labels.email}
              </a>
            )}
            {(err === "busy" || err === "generic") && (
              <button type="button" className="chip model-chip mt-2" onClick={() => void regenerate()}>
                {labels.retry}
              </button>
            )}
          </div>
        )}
      </div>

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          {labels.placeholder}
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={1}
          value={stt.listening ? stt.interim : input}
          readOnly={stt.listening}
          maxLength={MAX_CHARS}
          placeholder={stt.listening ? labels.listening : labels.placeholder}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          className="chat-input"
        />
        {support.stt && (
          <button
            type="button"
            className={`chat-mic ${stt.listening ? "is-listening" : ""}`}
            aria-pressed={stt.listening}
            disabled={busy}
            onClick={toggleMic}
            data-mic
          >
            <span className="sr-only">{stt.listening ? labels.micStop : labels.micStart}</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
        )}
        {busy ? (
          <button type="button" className="chat-send" onClick={() => void stop()}>
            {labels.stop}
          </button>
        ) : (
          <button type="submit" className="chat-send" disabled={!input.trim()}>
            {labels.send}
          </button>
        )}
      </form>
      {stt.listening && (
        <p className="sr-only" role="status">
          {labels.listening}
        </p>
      )}
      {stt.error && (
        <p className="chat-voice-error" role="alert">
          {stt.error === "denied" ? labels.micDenied : labels.micFailed}
        </p>
      )}
      <p className="chat-foot">
        {labels.disclaimer}
        {support.stt && <> {labels.voicePrivacy}</>}
        {input.length > MAX_CHARS * 0.8 && (
          <span className="font-mono">
            {" "}
            · {input.length}/{MAX_CHARS}
          </span>
        )}
      </p>
    </section>
  );
}

function Message({ message, labels, targets, act }: { message: UIMessage; labels: ChatLabels; targets: ToolTargets; act: (c: ToolCall) => unknown }) {
  const raw = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  const mine = message.role === "user";
  const text = mine ? raw : stripToolTags(raw);
  // acciones de la respuesta (tool calls nativas o bloques <tool>): chips para repetirlas
  const calls: ToolCall[] = mine
    ? []
    : [
        ...message.parts.flatMap((p) =>
          p.type.startsWith("tool-") && "input" in p && p.input ? [{ name: p.type.slice(5), args: p.input as Record<string, unknown> }] : [],
        ),
        ...parseToolTags(raw),
      ];
  const actions = calls.map((c) => ({ call: c, label: describe(c, targets) })).filter((a) => a.label);
  if (!text && !actions.length) return null;
  return (
    <div className={mine ? "chat-msg chat-msg-me" : "chat-msg chat-msg-ai"}>
      <span className="sr-only">{mine ? labels.you : labels.assistant}: </span>
      {mine ? <p>{text}</p> : text && <Markdown text={text} />}
      {actions.length > 0 && (
        <ul className="chat-actions">
          {actions.map((a, i) => (
            <li key={i}>
              <button type="button" className="chip model-chip" onClick={() => act(a.call)} aria-label={`${labels.again}: ${a.label}`}>
                ↳ {a.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Rótulo legible de una acción, o null si los IDs no son válidos (no se muestra). */
function describe({ name, args }: ToolCall, t: ToolTargets): string | null {
  const v = (k: string) => (typeof args[k] === "string" ? (args[k] as string) : "");
  if (name === "navigate_to") return t.sections[v("section_id")] ?? null;
  if (name === "highlight_project") return t.projects[v("project_id")] ?? null;
  if (name === "show_skill") return t.skills[v("category")] ?? null;
  if (name === "open_modal") {
    const p = t.projects[v("project_id")];
    const m = t.media[v("media_id")];
    return p ? (m?.type === "model" ? `${p} · 3D` : p) : null;
  }
  if (name === "play_video") return t.media[v("video_id")]?.label.split(":")[0] ?? null;
  return null;
}

/** Markdown mínimo y seguro (sin HTML): párrafos, viñetas, **negrita**, [enlaces](url), URLs y correos. */
function Markdown({ text }: { text: string }) {
  const blocks: { type: "p" | "ul"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      blocks.push({ type: "p", lines: [] });
      continue;
    }
    const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    const prev = blocks.at(-1);
    if (bullet) {
      if (prev?.type === "ul") prev.lines.push(bullet[1]);
      else blocks.push({ type: "ul", lines: [bullet[1]] });
    } else if (prev?.type === "p" && prev.lines.length) prev.lines.push(line);
    else blocks.push({ type: "p", lines: [line] });
  }
  return (
    <>
      {blocks
        .filter((b) => b.lines.length)
        .map((b, i) =>
          b.type === "ul" ? (
            <ul key={i}>
              {b.lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l} />
                </li>
              ))}
            </ul>
          ) : (
            <p key={i}>
              <Inline text={b.lines.join(" ")} />
            </p>
          ),
        )}
    </>
  );
}

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)|(https?:\/\/[^\s)]+[^\s).,;])|([\w.+-]+@[\w-]+\.[\w.-]+\w)/g;

function Inline({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(last, m.index));
    const [, bold, label, href, url, email] = m;
    const key = m.index;
    if (bold) out.push(<strong key={key}>{bold}</strong>);
    else if (label) out.push(<A key={key} href={href} label={label} />);
    else if (url) out.push(<A key={key} href={url} label={url.replace(/^https?:\/\//, "")} />);
    else if (email) out.push(<A key={key} href={`mailto:${email}`} label={email} />);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out.map((n, i) => (typeof n === "string" ? <Fragment key={`t${i}`}>{n}</Fragment> : n))}</>;
}

function A({ href, label }: { href: string; label: string }) {
  const external = href.startsWith("http");
  return (
    <a href={href} className="text-accent underline underline-offset-2" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {label}
    </a>
  );
}

/** Texto de un mensaje (sin las partes de herramientas). */
function textOf(m: UIMessage): string {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}
