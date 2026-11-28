"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { ChatLabels } from "./ChatWindow";

// El SDK del chat se descarga recién al abrirlo (o al pasar el mouse por el botón).
const loadWindow = () => import("./ChatWindow");
const ChatWindow = lazy(loadWindow);

export function ChatLauncher({ suggestions, labels }: { suggestions: string[]; labels: ChatLabels }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // tras abrir una vez queda montado: la conversación se conserva
  const orb = useRef<HTMLButtonElement>(null);

  const show = useCallback(() => {
    setMounted(true);
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    orb.current?.focus();
  }, []);

  // otras partes de la página (y el agente en el Sprint 6) pueden abrir el chat
  useEffect(() => {
    window.addEventListener("portfolio:open-chat", show);
    return () => window.removeEventListener("portfolio:open-chat", show);
  }, [show]);

  return (
    <>
      <button
        ref={orb}
        type="button"
        className="chat-orb"
        aria-expanded={open}
        aria-controls="chat-panel"
        onClick={() => (open ? hide() : show())}
        onPointerEnter={() => void loadWindow()}
        onFocus={() => void loadWindow()}
      >
        <span className="chat-orb-core" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
            <path d="M19 15l.8 1.9L21.7 17.7l-1.9.8L19 20.4l-.8-1.9-1.9-.8 1.9-.8z" />
          </svg>
        </span>
        <span className="chat-orb-label">{open ? labels.close : labels.open}</span>
      </button>
      {mounted && (
        <Suspense
          fallback={
            <div id="chat-panel" className="chat-panel" role="status">
              <p className="p-6 text-sm text-muted">{labels.loading}</p>
            </div>
          }
        >
          <ChatWindow open={open} onClose={hide} suggestions={suggestions} labels={labels} />
        </Suspense>
      )}
    </>
  );
}
