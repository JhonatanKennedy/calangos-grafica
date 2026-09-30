import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Joins class names and resolves Tailwind conflicts in favour of the last one, so a component's
 * `className` prop can override the classes it sets itself.
 *
 * Conditional classes go through this rather than through a template string: `cn('p-2', isWide &&
 * 'p-4')` drops the losing padding, while a template string would emit both and leave the
 * winner to stylesheet order. shadcn/ui's components import this from `@/lib/utils`, which is
 * why it lives at this exact path.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
