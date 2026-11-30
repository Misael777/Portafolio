/** Atributo srcset de una imagen pre-optimizada. Módulo aparte (sin zod ni JSON) para que lo usen componentes cliente. */
export function srcSetOf(item: { srcSet: { src: string; width: number }[] }) {
  return item.srcSet.map((s) => `${s.src} ${s.width}w`).join(", ");
}
