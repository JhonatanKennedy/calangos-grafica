'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PublicationFilter, ProductFilters, StockFilter } from '@/lib/admin-product-filters';
import { hasActiveFilters } from '@/lib/admin-product-filters';
import { FilterGroup, type FilterOption } from './FilterGroup';

const NAME_INPUT_ID = 'admin-product-name-filter';

const PUBLICATION_OPTIONS: readonly FilterOption<PublicationFilter>[] = [
  { value: 'all', label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Rascunhos' },
];

const STOCK_OPTIONS: readonly FilterOption<StockFilter>[] = [
  { value: 'all', label: 'Todos' },
  { value: 'in-stock', label: 'Em estoque' },
  { value: 'out-of-stock', label: 'Esgotados' },
];

interface AdminProductFiltersProps {
  filters: ProductFilters;
  onNameChange: (name: string) => void;
  onPublicationChange: (publication: PublicationFilter) => void;
  onStockChange: (stock: StockFilter) => void;
  onClear: () => void;
}

/**
 * The console's filter bar: a name search and two button groups over the loaded product list.
 *
 * Presentational by design. It receives the effective filters and reports changes upward, where
 * the list owns the URL; here there is no query, no request, and no copy of the product data.
 * The bar is rendered only when the catalogue has products, because filtering an empty catalogue
 * has no meaning.
 */
export function AdminProductFilters({
  filters,
  onNameChange,
  onPublicationChange,
  onStockChange,
  onClear,
}: AdminProductFiltersProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-56 flex-1 space-y-2">
          <Label htmlFor={NAME_INPUT_ID}>Nome</Label>
          <Input
            id={NAME_INPUT_ID}
            type="search"
            value={filters.name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="Buscar pelo nome"
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <FilterGroup
          label="Publicação"
          value={filters.publication}
          options={PUBLICATION_OPTIONS}
          onChange={onPublicationChange}
        />

        <FilterGroup
          label="Estoque"
          value={filters.stock}
          options={STOCK_OPTIONS}
          onChange={onStockChange}
        />
      </div>

      {hasActiveFilters(filters) && (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Limpar filtros
          </Button>
        </div>
      )}
    </div>
  );
}
