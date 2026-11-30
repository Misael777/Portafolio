import { OG_SIZE, ogAlt, ogImage } from "@/lib/og";

export const alt = ogAlt("es");
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogImage("es");
}
