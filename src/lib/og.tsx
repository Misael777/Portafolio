import { ImageResponse } from "next/og";
import { profile, type Locale } from "@/lib/profile";

/** Imagen para compartir (LinkedIn, WhatsApp, X…): 1200×630, generada en el build con los datos de profile.json. */
export const OG_SIZE = { width: 1200, height: 630 };
export const ogAlt = (locale: Locale) =>
  locale === "es" ? `${profile.name} — ${profile.role}. Portafolio.` : `${profile.name} — ${profile.role}. Portfolio.`;

export function ogImage(locale: Locale) {
  const p = profile;
  const stats = p.stats.slice(0, 3);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(ellipse at 85% 10%, rgba(56,189,248,0.28), transparent 55%), radial-gradient(ellipse at 10% 100%, rgba(129,140,248,0.25), transparent 55%), #05070d",
          color: "#e6edf6",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 14,
              background: "linear-gradient(135deg, #38bdf8, #818cf8)",
              color: "#05070d",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            {p.initials}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#8b9bb4", letterSpacing: 4 }}>{p.tagline.toUpperCase()}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{p.shortName.first}</div>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, color: "#38bdf8" }}>{p.shortName.last}</div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 34, color: "#b7c3d4" }}>{p.role}</div>
        </div>

        <div style={{ display: "flex", gap: 56, borderTop: "1px solid rgba(148,163,184,0.25)", paddingTop: 28 }}>
          {stats.map((s) => (
            <div key={s.id} style={{ display: "flex", flexDirection: "column", maxWidth: 320 }}>
              <div style={{ display: "flex", fontSize: 44, fontWeight: 800, color: "#e6edf6" }}>{`${s.prefix ?? ""}${s.value}${s.suffix ?? ""}`}</div>
              <div style={{ display: "flex", fontSize: 20, color: "#8b9bb4" }}>{s.label[locale]}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
