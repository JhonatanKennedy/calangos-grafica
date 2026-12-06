import { publicationActionLabel } from '@/lib/admin-product-list';
import { writeFailureMessage } from '@/lib/failure-messages';
import { useUpdateProduct } from '@/lib/queries/products';
import { Button } from '@/components/ui/button';

/**
 * The control that publishes or unpublishes one product from the list.
 *
 * ## Why it is a component of its own
 *
 * It owns a mutation, and therefore mutation state — pending, failed. Given to the row, a failure
 * would be the row's failure and two rows failing at once would be indistinguishable; here each
 * row's toggle has its own, so the sentence appears beside the product it is about.
 *
 * ## Why it sends `published` and nothing else
 *
 * It has nothing to send but the flag: the route leaves absent fields alone, so this is the
 * smallest request that can change a publication state, and it cannot alter a price or a name by
 * round-tripping values it never read.
 *
 * The list refreshes because the mutation invalidates the product keys in `lib/queries/products.ts`
 * — the one place any of these writes arrange that, so no component refetches by hand.
 *
 * The visible word is the action ("Publicar"), because that is what the button does; the accessible
 * name adds the product, since a column of identical buttons tells a screen reader nothing.
 */
interface PublicationToggleProps {
  id: string;
  name: string;
  published: boolean;
}

export function PublicationToggle({ id, name, published }: PublicationToggleProps) {
  const update = useUpdateProduct();
  const action = publicationActionLabel(published);

  function toggle(): void {
    update.mutate({ id, changes: { published: !published } });
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={toggle}
        disabled={update.isPending}
        aria-label={`${action} ${name}`}
      >
        {action}
      </Button>

      {update.error != null && (
        <p role="alert" className="text-destructive text-sm">
          {writeFailureMessage(update.error)}
        </p>
      )}
    </div>
  );
}
