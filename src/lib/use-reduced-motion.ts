import { useSyncExternalStore } from "react";

/**
 * true si el visitante pidió menos movimiento (prefers-reduced-motion). Reacciona a cambios en vivo.
 * En el servidor y durante la hidratación vale false (igual que el HTML generado).
 */
const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
};

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
