import type { ComponentProps } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = ComponentProps<typeof Input> & { label: string; name: string; error?: string };

export default function Field({ label, error, id, name, ...input }: Props) {
    const inputId = id ?? name;

    return (
        <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>{label}</Label>
            <Input id={inputId} name={name} aria-invalid={error ? true : undefined} {...input} />
            {error && <p className="text-destructive text-sm">{error}</p>}
        </div>
    );
}
