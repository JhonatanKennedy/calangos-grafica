'use client';

import { useRouter } from 'next/navigation';
import { ADMIN_PRODUCTS_ROUTE } from '@/lib/admin-routes';
import {
  SAVE_SUBMIT_LABEL,
  toUpdatePayload,
  valuesFromProduct,
  type ProductFormValues,
} from '@/lib/product-form';
import { useProduct, useUpdateProduct } from '@/lib/queries/products';
import { ProductForm } from '@/components/ProductForm';

/**
 * Changing a product from the console.
 *
 * Three things and nothing else: it loads the product, it starts the form from what it loaded, and
 * it sends the difference between what was loaded and what was submitted.
 *
 * ## Why the form is only rendered once the product is here
 *
 * A form's state is seeded on its first render and never again, so a form mounted before the
 * product arrives would hold the blank values it started with and the person would be editing an
 * empty product. Rendering only after the load is what makes `useState(initial)` correct, and why
 * the identifier is passed down as the form's `key`: editing one product and then another has to
 * be a different form, not the same form with different contents.
 *
 * ## Why the difference is what gets sent
 *
 * `toUpdatePayload` compares the submitted values with the loaded ones and sends only the fields
 * that changed, so a product nobody touched is a request that asks for nothing. The case that
 * matters is the publication state: it is on the form, but a person who changed a price and left
 * the checkbox alone must not end up publishing or unpublishing anything.
 */
interface EditProductFormProps {
  id: string;
}

export function EditProductForm({ id }: EditProductFormProps) {
  const router = useRouter();
  const { data: product, isPending, error } = useProduct(id);
  const update = useUpdateProduct();

  if (isPending) {
    return <p className="text-muted-foreground">Carregando produto…</p>;
  }

  if (error !== null) {
    return (
      <p role="alert" className="text-destructive">
        Não foi possível carregar o produto.
      </p>
    );
  }

  const loaded = valuesFromProduct(product);

  function handleSubmit(values: ProductFormValues): void {
    update.mutate(
      { id, changes: toUpdatePayload(values, loaded) },
      { onSuccess: () => router.replace(ADMIN_PRODUCTS_ROUTE) },
    );
  }

  return (
    <ProductForm
      key={product.id}
      initial={loaded}
      submitLabel={SAVE_SUBMIT_LABEL}
      onSubmit={handleSubmit}
      isPending={update.isPending}
      error={update.error}
    />
  );
}
