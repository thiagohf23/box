import type { ComponentProps } from 'react';

import ColorDot from '@/components/color-dot';
import { Label } from '@/components/ui/label';

type Props = ComponentProps<'select'> & {
    label: string;
    name: string;
    options: { value: string | number; label: string }[];
    error?: string;
    cor?: string | null;
};

export default function SelectField({
    label,
    name,
    options,
    error,
    cor,
    id,
    'aria-describedby': describedBy,
    ...select
}: Props) {
    const selectId = id ?? name;
    const errorId = error ? `${selectId}-error` : undefined;
    const ariaDescribedBy = [describedBy, errorId].filter(Boolean).join(' ') || undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={selectId} className="flex items-center gap-2">
                <ColorDot cor={cor} />
                {label}
            </Label>
            <select
                id={selectId}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={ariaDescribedBy}
                className="border-input bg-card focus-visible:ring-ring/50 h-11 rounded-lg border px-3 text-base md:h-9 md:text-sm outline-none focus-visible:ring-3 disabled:opacity-50"
                {...select}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
            {error && (
                <p id={errorId} role="alert" className="text-destructive text-xs font-medium">
                    {error}
                </p>
            )}
        </div>
    );
}
