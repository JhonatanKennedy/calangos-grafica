'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ADMIN_PRODUCTS_PATH,
  adminProductPath,
  parseAdminProduct,
  parseAdminProductList,
  type CreateProductPayload,
  type UpdateProductPayload,
} from '@/lib/admin-products';
import { apiRequest } from '@/lib/api';
import { productKeys } from './product-keys';

/**
 * The console's product queries and mutations.
 *
 * Every read parses at the boundary rather than asserting a type, and every write goes through
 * `apiRequest` so the session cookie rides along. Neither is repeated in a component: the rule that
 * components never call `fetch` exists so this is the only place the cookie can be forgotten, and
 * a response body is checked here because it is a body this app did not construct.
 *
 * ## Why every mutation invalidates `productKeys.all`
 *
 * The list and any open detail view are the same data seen twice. Invalidating the list alone
 * would leave the detail view showing a price that was just changed, and invalidating by hand in
 * each component would be the same rule written as many times as there are screens. TanStack Query
 * invalidates by prefix, so the one call covers both, and the extra refetch is cheap next to a
 * screen that disagrees with the server.
 */

export function useProducts() {
  return useQuery({
    queryKey: productKeys.list(),
    queryFn: async () => parseAdminProductList(await apiRequest(ADMIN_PRODUCTS_PATH)),
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: async () => parseAdminProduct(await apiRequest(adminProductPath(id))),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateProductPayload) =>
      parseAdminProduct(await apiRequest(ADMIN_PRODUCTS_PATH, { method: 'POST', body: payload })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: UpdateProductPayload }) =>
      parseAdminProduct(await apiRequest(adminProductPath(id), { method: 'PATCH', body: changes })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}

/**
 * Removes a product, and answers with the row that was removed.
 *
 * The API returns it rather than an empty body, so the caller has the name to report and the
 * console needs no special case for a success with nothing in it.
 */
export function useDeleteProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) =>
      parseAdminProduct(await apiRequest(adminProductPath(id), { method: 'DELETE' })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}
