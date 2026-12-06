import { publicationLabel } from '@/lib/admin-product-list';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

/**
 * The publication state, made visible.
 *
 * The shadcn `Badge` rather than a span with the same classes, because `CLAUDE.md` rules out
 * hand-rolling a component that the vendored layer already provides. What it does not do is let
 * `Badge` decide the appearance: `variant` says published or not and the class overrides the
 * colour, so the draft state reads as muted rather than as one of the semantic variants the
 * component library reserves for something else.
 */
interface PublicationBadgeProps {
  published: boolean;
}

export function PublicationBadge({ published }: PublicationBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        published ? 'border-primary/30 bg-primary/10 text-primary' : 'text-muted-foreground',
      )}
    >
      {publicationLabel(published)}
    </Badge>
  );
}
