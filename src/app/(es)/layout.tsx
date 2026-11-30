import { RootDocument } from "@/components/site/RootDocument";
import { siteMetadata } from "@/lib/site";

export { viewport } from "@/components/site/RootDocument";
export const metadata = siteMetadata("es");

/** Layout raíz en español ("/es"). */
export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="es">{children}</RootDocument>;
}
