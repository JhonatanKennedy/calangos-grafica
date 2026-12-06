interface RegistrationMarkProps {
  /**
   * Sizing and colour come from the caller, because the same mark sits at four different scales:
   * beside the masthead's annotation line, in the plate's number rail, inside an empty proof
   * field, and in the empty catalog. It draws in `currentColor` for the same reason.
   */
  className?: string;
}

/**
 * A printer's registration target: concentric rings and a cross that runs past them.
 *
 * Inline SVG rather than an image so it inherits the current ink and stays crisp at every size,
 * and `aria-hidden` because it is always an annotation beside text that already says what it is.
 */
export function RegistrationMark({ className }: RegistrationMarkProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      focusable="false"
      viewBox="0 0 100 100"
    >
      <circle cx="50" cy="50" r="30" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="16" stroke="currentColor" strokeWidth="1" />
      <circle cx="50" cy="50" r="2.5" fill="currentColor" />
      <path d="M50 2v26M50 72v26M2 50h26M72 50h26" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
