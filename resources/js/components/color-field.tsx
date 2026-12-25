import { useState, useId } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isHex } from '@/lib/color';
import { cn } from 'cn';

const PRESETS = [
    { label: 'Vermelho', hex: '#DC2626' },
    { label: 'Laranja', hex: '#EA580C' },
    { label: 'Amarelo', hex: '#CA8A04' },
    { label: 'Verde', hex: '#16A34A' },
    { label: 'Verde-água', hex: '#0D9488' },
    { label: 'Azul', hex: '#2563EB' },
    { label: 'Violeta', hex: '#7C3AED' },
    { label: 'Rosa', hex: '#DB2777' },
    { label: 'Cinza', hex: '#64748B' },
] as const;

interface Props {
    label?: string;
    name?: string;
    defaultValue?: string | null;
    onChange?: (value: string | null) => void;
    error?: string;
    hint?: string;
    id?: string;
}

export default function ColorField({ label = 'Cor', name = 'cor', defaultValue, onChange, error, hint, id }: Props) {
    const generatedId = useId();
    const textId = id ?? `${generatedId}-text`;
    const hintId = hint ? `${textId}-hint` : undefined;
    const errorId = error ? `${textId}-error` : undefined;
    const ariaDescribedBy = [error ? errorId : hintId].filter(Boolean).join(' ') || undefined;
    const [value, setValue] = useState(() => (defaultValue ?? '').trim().toUpperCase());
    const defined = isHex(value);

    function updateValue(next: string) {
        setValue(next);
        onChange?.(next.trim() ? next.trim() : null);
    }

    function handleTextChange(next: string) {
        updateValue(next.toUpperCase());
    }

    function handleBlur() {
        if (/^[0-9A-F]{6}$/.test(value)) {
            updateValue(`#${value}`);
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={textId}>{label}</Label>
            <div
                className="-mx-2 flex flex-wrap items-center md:mx-0 md:gap-1.5"
                role="group"
                aria-label="Cores sugeridas"
            >
                {PRESETS.map((preset) => {
                    const selected = value === preset.hex;

                    return (
                        <button
                            key={preset.hex}
                            type="button"
                            aria-label={preset.label}
                            title={preset.label}
                            aria-pressed={selected}
                            onClick={() => updateValue(preset.hex)}
                            className="group/preset flex size-11 shrink-0 items-center justify-center rounded-full outline-none md:size-7"
                        >
                            <span
                                className={cn(
                                    'group-focus-visible/preset:ring-ring/50 size-7 rounded-full border border-black/10 transition-transform group-focus-visible/preset:ring-3 group-active/preset:scale-95 dark:border-white/15',
                                    selected && 'ring-ring ring-offset-background ring-2 ring-offset-2',
                                )}
                                style={{ backgroundColor: preset.hex }}
                            />
                        </button>
                    );
                })}
            </div>
            <div className="flex items-center gap-2">
                <input
                    type="color"
                    aria-label="Selecionar cor personalizada"
                    value={defined ? value.toLowerCase() : '#64748b'}
                    onChange={(event) => updateValue(event.target.value.toUpperCase())}
                    className="border-input bg-card h-11 w-12 shrink-0 cursor-pointer rounded-lg border p-1 md:h-9"
                />
                <Input
                    id={textId}
                    value={value}
                    onChange={(event) => handleTextChange(event.target.value)}
                    onBlur={handleBlur}
                    placeholder="#2563EB"
                    maxLength={7}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={ariaDescribedBy}
                    className="font-mono uppercase"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => updateValue('')} disabled={!value}>
                    Sem cor
                </Button>
            </div>
            <input type="hidden" name={name} value={value} />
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
