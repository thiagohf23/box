import { useId, type ComponentProps } from 'react';
import { cn } from 'cn';

import { Label } from '@/components/ui/label';

type Props = ComponentProps<'textarea'> & {
    label: string;
    name: string;
    hint?: string;
    error?: string;
};

export default function TextareaField({
    label,
    hint,
    error,
    id,
    name,
    className,
    'aria-describedby': describedBy,
    ...textarea
}: Props) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const ariaDescribedBy = [describedBy, error ? errorId : hintId].filter(Boolean).join(' ') || undefined;

    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={inputId}>{label}</Label>
            <textarea
                id={inputId}
                name={name}
                rows={3}
                aria-invalid={error ? true : undefined}
                aria-describedby={ariaDescribedBy}
                className={cn(
                    'border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30 flex min-h-24 w-full resize-y rounded-lg border bg-transparent px-3 py-2 text-base transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50 md:text-sm',
                    className,
                )}
                {...textarea}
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
