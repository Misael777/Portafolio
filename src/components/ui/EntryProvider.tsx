"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from "react";
import { ENTRY_KEY } from "@/lib/entry";

/**
 * Estado "el visitante ya pasó la portada".
 * - Se recuerda por sesión (sessionStorage) para no repetir el cover al recargar.
 * - `ENTRY_BOOT_SCRIPT` (lib/entry.ts) corre antes del primer pintado y marca <html data-entered>,
 *   así el CSS oculta el cover sin parpadeo; aquí solo leemos esa marca.
 */
/**
 * `restored`: la entrada viene de la sesión (recarga), no de un clic. El cover debe desaparecer
 * sin animación ni efectos (scroll arriba / mover foco), o la recarga perdería la posición del lector.
 */
type EntryState = { entered: boolean; restored: boolean; enter: () => void };
const EntryContext = createContext<EntryState | null>(null);

const noopSubscribe = () => () => {};
const readBootFlag = () => document.documentElement.dataset.entered === "1";

export function EntryProvider({ children }: { children: React.ReactNode }) {
  const enteredBefore = useSyncExternalStore(noopSubscribe, readBootFlag, () => false);
  const [clicked, setClicked] = useState(false);

  const enter = useCallback(() => {
    setClicked(true);
    try {
      sessionStorage.setItem(ENTRY_KEY, "1");
    } catch {
      /* modo privado: no pasa nada */
    }
  }, []);

  const value = useMemo(
    () => ({ entered: enteredBefore || clicked, restored: enteredBefore && !clicked, enter }),
    [enteredBefore, clicked, enter],
  );
  return <EntryContext.Provider value={value}>{children}</EntryContext.Provider>;
}

export function useEntry() {
  const ctx = useContext(EntryContext);
  if (!ctx) throw new Error("useEntry debe usarse dentro de <EntryProvider>");
  return ctx;
}

/** Envuelve el sitio: queda `inert` (sin foco ni lectores de pantalla) mientras el cover está abierto. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const { entered } = useEntry();
  return (
    <div id="site" inert={!entered} className="site-shell">
      {children}
    </div>
  );
}
