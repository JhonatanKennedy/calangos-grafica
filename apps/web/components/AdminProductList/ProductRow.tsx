import type { AdminProduct } from '@/lib/contracts';
import Link from 'next/link';
import { adminProductEditRoute } from '@/lib/admin-routes';
import { formatPrice } from '@/lib/format-price';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { DeleteProductButton } from './DeleteProductButton';
import { PublicationBadge } from './PublicationBadge';
import { PublicationToggle } from './PublicationToggle';

/**
 * One product in the console's table.
 *
 * It formats the price on the way in — the API sends characters and this is the one place the row
 * needs them rendered — and decides nothing else: the stock count is shown as the stored number
 * rather than as a level, because in the console the number is the fact being managed and
 * "Últimas unidades" is a message for a visitor.
 *
 * The actions are the same control in every row, so each carries the product's name in its
 * accessible name: a column of identical buttons tells a screen reader which action is offered but
 * not for what. The publication state is shown twice on purpose — once as the badge, which is the
 * fact, and once as the button, which is the action — because in this screen the difference between
 * a draft and a published product is the thing being managed.
 */
interface ProductRowProps {
  product: AdminProduct;
}

export function ProductRow({ product }: ProductRowProps) {
  return (
    <TableRow>
      <TableCell className="max-w-[22rem] truncate font-medium">{product.name}</TableCell>
      <TableCell className="text-muted-foreground">{product.category}</TableCell>
      <TableCell className="tabular-nums">{formatPrice(product.price)}</TableCell>
      <TableCell className="tabular-nums">{product.quantity}</TableCell>
      <TableCell>
        <PublicationBadge published={product.published} />
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={adminProductEditRoute(product.id)} aria-label={`Editar ${product.name}`}>
              Editar
            </Link>
          </Button>

          <PublicationToggle id={product.id} name={product.name} published={product.published} />

          <DeleteProductButton id={product.id} name={product.name} />
        </div>
      </TableCell>
    </TableRow>
  );
}
