"use client";

import { useState } from "react";

/** Copia `value` al portapapeles y lo anuncia a lectores de pantalla (aria-live). */
export function CopyButton({ value, label, copiedLabel, announce }: { value: string; label: string; copiedLabel: string; announce: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${value}`; // sin permiso de portapapeles: abre el cliente de correo
    }
  };

  return (
    <>
      <button type="button" onClick={copy} className="btn btn-ghost !px-4 !py-2 text-sm">
        {copied ? `✓ ${copiedLabel}` : label}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? announce : ""}
      </span>
    </>
  );
}
