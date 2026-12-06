'use client';

import { useRouter } from 'next/navigation';
import { ADMIN_PRODUCTS_ROUTE } from '@/lib/admin-routes';
import {
  BLANK_PRODUCT_FORM,
  CREATE_SUBMIT_LABEL,
  toCreatePayload,
  type ProductFormValues,
} from '@/lib/product-form';
import { useCreateProduct } from '@/lib/queries/products';
import { ProductForm } from '@/components/ProductForm';

/**
 * Registering a product from the console.
 *
 * The smallest possible amount of code around `ProductForm`: it owns the one thing the create
 * screen does differently, which is what a submitted form becomes — a `POST` body, and then the
 * list. The form's own state, fields and failure message are the shared component's.
 *
 * The list is reached with `router.replace` rather than by pushing, so the back button returns to
 * wherever the person came from rather than to a form they have already submitted.
 */
export function CreateProductForm() {
  const router = useRouter();
  const create = useCreateProduct();

  function handleSubmit(values: ProductFormValues): void {
    create.mutate(toCreatePayload(values), {
      onSuccess: () => router.replace(ADMIN_PRODUCTS_ROUTE),
    });
  }

  return (
    <ProductForm
      initial={BLANK_PRODUCT_FORM}
      submitLabel={CREATE_SUBMIT_LABEL}
      onSubmit={handleSubmit}
      isPending={create.isPending}
      error={create.error}
    />
  );
}
