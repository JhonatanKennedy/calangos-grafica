interface InstagramGlyphProps {
  className?: string;
}

/**
 * The Instagram camera, drawn as an outline rather than a filled mark so it reads at 20px and
 * stays legible on the gradient. Stroke and fill are `currentColor`, which the link sets to
 * white.
 */
export function InstagramGlyph({ className }: InstagramGlyphProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2.6" y="2.6" width="18.8" height="18.8" rx="5.2" />
      <circle cx="12" cy="12" r="4.35" />
      <circle cx="17.55" cy="6.45" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}
