import {
  MAX_CATEGORY_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PHOTO_URL_LENGTH,
  PRICE_PATTERN,
  type ProductFormValues,
} from '@/lib/product-form';
import { Label } from '@/components/ui/label';
import { TextField } from './TextField';

/**
 * The fields of the product form, given the values and two ways to change them.
 *
 * ## Why the bounds are written onto the inputs
 *
 * `required`, `maxLength` and `pattern` are the browser's own constraints, and they are here so
 * that an address that cannot be a price, a stock count that cannot be one and a name longer than
 * the API accepts are refused before a request is made. The messages they produce are already
 * localised, which is the other half of the reason: a `400` from the API arrives in English and
 * the form can only report it as "check the fields", so the case worth catching is the one the
 * browser catches.
 *
 * Constraint checks run before `onSubmit`, so none of this is a rule the payload builder relies on
 * — `lib/product-form.ts` normalises regardless. It is what keeps the person from being told about
 * a mistake only after it has been sent.
 *
 * ## The publication checkbox
 *
 * Deliberately the browser's own checkbox rather than one of the vendored shadcn/ui inputs: none of
 * those is a checkbox, and the alternative — vendoring shadcn's `checkbox` — would add a Radix
 * primitive for a control that needs nothing. It carries theme tokens, so it is themed like
 * everything else.
 */

/** The fields that hold text: everything except the publication state. */
export type TextFieldName = Exclude<keyof ProductFormValues, 'published'>;

interface ProductFieldsProps {
  values: ProductFormValues;
  onTextChange: (field: TextFieldName, value: string) => void;
  onPublishedChange: (published: boolean) => void;
  disabled: boolean;
}

export function ProductFields({
  values,
  onTextChange,
  onPublishedChange,
  disabled,
}: ProductFieldsProps) {
  return (
    <>
      <TextField
        id="name"
        label="Nome"
        value={values.name}
        onValueChange={(value) => onTextChange('name', value)}
        disabled={disabled}
        required
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
      />

      <TextField
        id="category"
        label="Categoria"
        value={values.category}
        onValueChange={(value) => onTextChange('category', value)}
        disabled={disabled}
        required
        maxLength={MAX_CATEGORY_LENGTH}
        autoComplete="off"
      />

      <TextField
        id="price"
        label="Preço"
        value={values.price}
        onValueChange={(value) => onTextChange('price', value)}
        disabled={disabled}
        required
        pattern={PRICE_PATTERN}
        inputMode="decimal"
        placeholder="12.50"
        title="Um valor como 12.50, com até duas casas decimais."
      />

      <TextField
        id="quantity"
        label="Estoque"
        value={values.quantity}
        onValueChange={(value) => onTextChange('quantity', value)}
        disabled={disabled}
        required
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
      />

      <TextField
        id="description"
        label="Descrição"
        value={values.description}
        onValueChange={(value) => onTextChange('description', value)}
        disabled={disabled}
        maxLength={MAX_DESCRIPTION_LENGTH}
      />

      <TextField
        id="photoUrl"
        label="Endereço da foto"
        value={values.photoUrl}
        onValueChange={(value) => onTextChange('photoUrl', value)}
        disabled={disabled}
        type="url"
        maxLength={MAX_PHOTO_URL_LENGTH}
        placeholder="https://…"
      />

      <div className="flex items-center gap-2">
        <input
          id="published"
          name="published"
          type="checkbox"
          checked={values.published}
          onChange={(event) => onPublishedChange(event.target.checked)}
          disabled={disabled}
          className="accent-primary border-input size-4 rounded"
        />
        <Label htmlFor="published">Publicado no catálogo</Label>
      </div>
    </>
  );
}
