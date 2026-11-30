"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Voz con las APIs nativas del navegador (gratis, sin claves):
 *  - dictado: Web Speech API (SpeechRecognition). Chrome/Edge/Safari. En Chrome el audio lo procesa
 *    el servicio de Google → la UI lo avisa. Firefox no la tiene → el botón no se muestra.
 *  - lectura: speechSynthesis, frase por frase mientras llega la respuesta (frases cortas evitan el
 *    corte de ~15 s de Chrome con textos largos).
 */

// Tipos mínimos: lib.dom no incluye SpeechRecognition.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type RecognitionError = { error: string };
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionError) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

const getRecognition = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const noop = () => () => {};
/** Soporte real del navegador; en el servidor (y al hidratar) false → el botón aparece solo en el cliente. */
export function useVoiceSupport() {
  const stt = useSyncExternalStore(noop, () => !!getRecognition(), () => false);
  const tts = useSyncExternalStore(noop, () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window, () => false);
  return { stt, tts };
}

export type SttError = "denied" | "failed";

/** Dictado de una frase: start() → texto parcial en `interim` → onFinal(texto) al terminar de hablar. */
export function useSpeechRecognition(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<SttError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const finalCb = useRef(onFinal);
  useEffect(() => {
    finalCb.current = onFinal;
  });

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false; // una pregunta por vez: se detiene sola al callar
    r.maxAlternatives = 1;
    let finalText = "";
    r.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else partial += res[0].transcript;
      }
      setInterim((finalText + partial).trim());
    };
    r.onerror = (e) => {
      // "no-speech" y "aborted" no son errores para el visitante: simplemente no dijo nada
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("denied");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError("failed");
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      setInterim("");
      const t = finalText.trim();
      if (t) finalCb.current(t);
    };
    setError(null);
    setInterim("");
    try {
      r.start();
      rec.current = r;
      setListening(true);
    } catch {
      setError("failed");
    }
  }, [lang]);

  useEffect(() => () => rec.current?.abort(), []);
  return { listening, interim, error, start, stop };
}

const VOICE_KEY = "chat_voice";

/** Lectura en voz alta por frases. feed(id, texto acumulado, terminado) habla solo lo nuevo. */
export function useSpeechSynthesis(lang: string) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const progress = useRef<{ id: string; spoken: number }>({ id: "", spoken: 0 });
  const pending = useRef(0);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const prefix = lang.slice(0, 2);
    const load = () => {
      const all = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(prefix));
      // primero el acento exacto (es-PE / en-US), luego el resto del idioma
      all.sort((a, b) => Number(b.lang === lang) - Number(a.lang === lang) || a.name.localeCompare(b.name));
      setVoices(all);
      let saved = "";
      try {
        saved = localStorage.getItem(`${VOICE_KEY}_${prefix}`) ?? "";
      } catch {}
      setVoiceURI((cur) => cur || (all.some((v) => v.voiceURI === saved) ? saved : (all.find((v) => v.default)?.voiceURI ?? all[0]?.voiceURI ?? "")));
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [lang]);

  const chooseVoice = useCallback(
    (uri: string) => {
      setVoiceURI(uri);
      try {
        localStorage.setItem(`${VOICE_KEY}_${lang.slice(0, 2)}`, uri);
      } catch {}
    },
    [lang],
  );

  const say = useCallback(
    (text: string) => {
      const clean = toSpeech(text);
      if (!clean) return;
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = lang;
      const v = voices.find((x) => x.voiceURI === voiceURI);
      try {
        if (v) u.voice = v;
      } catch {
        /* voz no válida en este navegador: se usa la predeterminada del idioma */
      }
      pending.current += 1;
      setSpeaking(true);
      const done = () => {
        pending.current = Math.max(0, pending.current - 1);
        if (!pending.current) setSpeaking(false);
      };
      u.onend = done;
      u.onerror = done;
      try {
        window.speechSynthesis.speak(u);
      } catch {
        done(); // la lectura es un extra: nunca debe romper el chat
      }
    },
    [lang, voices, voiceURI],
  );

  const cancel = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    pending.current = 0;
    setSpeaking(false);
  }, []);

  /** Habla las frases completas nuevas de `text`; con `final` también el resto. */
  const feed = useCallback(
    (id: string, text: string, final: boolean) => {
      if (progress.current.id !== id) progress.current = { id, spoken: 0 };
      const rest = text.slice(progress.current.spoken);
      let cut = final ? rest.length : lastBoundary(rest);
      if (cut <= 0) return;
      // no partir una frase a mitad de un bloque <tool> en streaming
      const open = rest.lastIndexOf("<tool", cut);
      if (!final && open !== -1 && rest.indexOf("</tool>", open) === -1) cut = open;
      if (cut <= 0) return;
      say(rest.slice(0, cut));
      progress.current.spoken += cut;
    },
    [say],
  );

  /** Marca un mensaje como ya leído (p. ej. el historial al activar la voz). */
  const skip = useCallback((id: string, length: number) => {
    progress.current = { id, spoken: length };
  }, []);

  /** iOS solo permite hablar si la primera locución sale de un gesto del usuario. */
  const unlock = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }, []);

  useEffect(() => () => cancel(), [cancel]);
  return { voices, voiceURI, chooseVoice, speaking, feed, skip, cancel, unlock };
}

/** Fin de la última frase completa (después de . ! ? … : o salto de línea seguido de espacio). */
function lastBoundary(s: string): number {
  let end = 0;
  for (const m of s.matchAll(/[.!?…:;](?=\s)|\n/g)) end = (m.index ?? 0) + 1;
  return end;
}

/** Texto apto para leer: sin bloques <tool>, Markdown, URLs ni viñetas. */
export function toSpeech(md: string): string {
  return md
    .replace(/<tool>[\s\S]*?<\/tool>/g, " ")
    .replace(/<tool>[\s\S]*$/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`#>]/g, "")
    .replace(/^\s*(?:[-•]|\d+\.)\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}
