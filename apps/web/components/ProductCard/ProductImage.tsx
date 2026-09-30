const FRAME_CLASSES = 'bg-muted h-48 w-full';

interface ProductImageProps {
  src: string | null;
  alt: string;
}

/**
 * A product's photo, or the space where one would be.
 *
 * A plain `<img>` rather than `next/image`: the optimizer needs every remote host declared in
 * `next.config.ts`, and `photoUrl` is free text an admin types. The trade is a larger image for
 * a catalog this size; the change that puts real photos in will be the one that decides whether
 * the hosts are knowable enough to configure.
 *
 * The placeholder is `aria-hidden` and has no text. A product with no photo is not a product
 * named "sem imagem", and the name is already the next thing the reader hears.
 */
export function ProductImage({ src, alt }: ProductImageProps) {
  if (src === null) {
    return <div className={FRAME_CLASSES} aria-hidden="true" />;
  }

  return <img src={src} alt={alt} className={`${FRAME_CLASSES} object-cover`} />;
}
