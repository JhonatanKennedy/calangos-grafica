import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * One labelled text input in the product form.
 *
 * It exists for the pairing rather than for the markup: `htmlFor` and `id` have to agree for the
 * label to belong to the field, and five hand-written copies of that agreement are five chances to
 * mistype it — a mistake that leaves a screen-reader user with a label and an input that are not
 * connected, and cannot be seen in a browser.
 *
 * Everything the input itself needs (`type`, `pattern`, `inputMode`, `required`, `maxLength`) is
 * passed straight through, so this file states the pairing and nothing about the fields' rules.
 * Those rules come from `lib/product-form.ts` and the API's DTO.
 */
interface TextFieldProps extends Omit<ComponentProps<typeof Input>, 'id' | 'value' | 'onChange'> {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
}

export function TextField({ id, label, value, onValueChange, ...input }: TextFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...input}
        id={id}
        name={id}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />
    </div>
  );
}
