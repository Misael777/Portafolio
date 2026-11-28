"use client";

import { useChat } from "@ai-sdk/react";
import { APICallError, DefaultChatTransport, type UIMessage } from "ai";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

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
  | "email",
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

export default function ChatWindow({ open, onClose, suggestions, labels }: { open: boolean; onClose: () => void; suggestions: string[]; labels: ChatLabels }) {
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
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const err = classify(error);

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
    void sendMessage({ text: t });
    setInput("");
  };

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
        <button type="button" className="chat-icon-btn" onClick={onClose}>
          <span className="sr-only">{labels.close}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div ref={logRef} className="chat-log" role="log" aria-live="polite" aria-relevant="additions" tabIndex={0} aria-label={labels.title}>
        <div className="chat-msg chat-msg-ai">
          <p>{labels.greeting}</p>
        </div>
        {messages.length === 0 && (
          <ul className="chat-suggestions" aria-label="Suggestions">
            {suggestions.map((s) => (
              <li key={s}>
                <button type="button" className="chip model-chip text-left" onClick={() => send(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        {messages.map((m) => (
          <Message key={m.id} message={m} labels={labels} />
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
          value={input}
          maxLength={MAX_CHARS}
          placeholder={labels.placeholder}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          className="chat-input"
        />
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
      <p className="chat-foot">
        {labels.disclaimer}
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

function Message({ message, labels }: { message: UIMessage; labels: ChatLabels }) {
  const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  if (!text) return null;
  const mine = message.role === "user";
  return (
    <div className={mine ? "chat-msg chat-msg-me" : "chat-msg chat-msg-ai"}>
      <span className="sr-only">{mine ? labels.you : labels.assistant}: </span>
      {mine ? <p>{text}</p> : <Markdown text={text} />}
    </div>
  );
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
