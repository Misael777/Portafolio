import { RootDocument } from "@/components/site/RootDocument";
import { siteMetadata } from "@/lib/site";

export { viewport } from "@/components/site/RootDocument";
export const metadata = siteMetadata("en");

/** Layout raíz en inglés ("/"). El español tiene su propio layout raíz en app/(es) para que <html lang> sea correcto. */
export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
