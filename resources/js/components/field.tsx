import { useId, type ComponentProps } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = ComponentProps<typeof Input> & {
    label: string;
    name: string;
    hint?: string;
    error?: string;
};

export default function Field({ label, hint, error, id, name, 'aria-describedby': describedBy, ...input }: Props) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const ariaDescribedBy = [describedBy, error ? errorId : hintId].filter(Boolean).join(' ') || undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={inputId}>{label}</Label>
            <Input
                id={inputId}
                name={name}
                aria-invalid={error ? true : undefined}
                aria-describedby={ariaDescribedBy}
                {...input}
            />
            {hint && !error && (
                <p id={hintId} className="text-muted-foreground text-xs">
                    {hint}
                </p>
            )}
            {error && (
                <p id={errorId} role="alert" className="text-destructive text-xs font-medium">
                    {error}
                </p>
            )}
        </div>
    );
}
