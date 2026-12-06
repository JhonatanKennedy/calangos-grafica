'use client';

import { Button } from '@/components/ui/button';

export interface FilterOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface FilterGroupProps<T extends string> {
  label: string;
  value: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
}

/**
 * A row of mutually exclusive options, presented as buttons rather than a select.
 *
 * The group is a `<fieldset>` so its `<legend>` gives it a name; `aria-pressed` on each button
 * makes the active option the thing a screen reader announces, not just a colour difference.
 * Three options fit in a row, and a select would hide two of them behind a popover.
 */
export function FilterGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterGroupProps<T>) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>

      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={option.value === value ? 'default' : 'outline'}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
