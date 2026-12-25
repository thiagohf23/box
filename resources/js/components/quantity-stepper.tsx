import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
    label?: string;
    name?: string;
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    disabled?: boolean;
    error?: string;
}

export default function QuantityStepper({
    label,
    name = 'quantidade',
    value,
    onChange,
    min = 1,
    max,
    disabled,
    error,
}: Props) {
    const inputId = useId();
    const errorId = error ? `${inputId}-error` : undefined;

    function clamp(next: number) {
        let clamped = Math.max(min, Math.trunc(next));
        if (max !== undefined) {
            clamped = Math.min(max, clamped);
        }
        return clamped;
    }

    return (
        <div className="flex flex-col gap-1.5">
            {label && <Label htmlFor={inputId}>{label}</Label>}
            <div className="flex items-center gap-1.5">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Diminuir quantidade"
                    disabled={disabled || value <= min}
                    onClick={() => onChange(clamp(value - 1))}
                >
                    <Minus aria-hidden="true" />
                </Button>
                <Input
                    id={inputId}
                    name={name}
                    type="number"
                    inputMode="numeric"
                    min={min}
                    max={max}
                    value={value}
                    disabled={disabled}
                    required
                    aria-invalid={error ? true : undefined}
                    aria-describedby={errorId}
                    onChange={(event) => {
                        const parsed = Number(event.target.value);
                        if (Number.isFinite(parsed) && parsed >= min) {
                            onChange(clamp(parsed));
                        }
                    }}
                    className="w-20 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Aumentar quantidade"
                    disabled={disabled || (max !== undefined && value >= max)}
                    onClick={() => onChange(clamp(value + 1))}
                >
                    <Plus aria-hidden="true" />
                </Button>
            </div>
            {error && (
                <p id={errorId} role="alert" className="text-destructive text-xs font-medium">
                    {error}
                </p>
            )}
        </div>
    );
}
