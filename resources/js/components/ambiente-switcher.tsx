import { Link } from '@inertiajs/react';
import { BatteryWarning, Box, Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';

import ColorDot from '@/components/color-dot';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { contrastText, isHex } from '@/lib/color';
import type { AmbienteResumo } from '@/types';

interface Props {
    current?: { id: number; nome: string; cor?: string | null };
    ambientes: AmbienteResumo[];
    fullWidth?: boolean;
}

export default function AmbienteSwitcher({ current, ambientes, fullWidth = false }: Props) {
    const [open, setOpen] = useState(false);
    const brandHex = current?.cor && isHex(current.cor) ? current.cor : null;

    if (!current && ambientes.length === 0) {
        return (
            <Link
                href="/app/ambientes"
                className="focus-visible:ring-ring/50 inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 font-semibold tracking-tight outline-none focus-visible:ring-3"
            >
                <span className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-md">
                    <Box className="size-4" aria-hidden="true" />
                </span>
                <span className="truncate">box</span>
            </Link>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={current ? `${current.nome}, trocar de Ambiente` : 'box, escolher Ambiente'}
                aria-haspopup="dialog"
                aria-expanded={open}
                className={cn(
                    'hover:bg-muted focus-visible:ring-ring/50 inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 font-semibold tracking-tight transition-colors outline-none focus-visible:ring-3',
                    fullWidth && 'w-full justify-between border px-2.5 py-1.5',
                )}
            >
                <span className="flex min-w-0 items-center gap-2">
                    <span
                        className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-md',
                            !brandHex && 'bg-primary text-primary-foreground',
                        )}
                        style={brandHex ? { backgroundColor: brandHex, color: contrastText(brandHex) } : undefined}
                    >
                        <Box className="size-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{current ? current.nome : 'box'}</span>
                </span>
                <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
            </button>

            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Ambientes</SheetTitle>
                        <SheetDescription>Alterne rapidamente entre seus espaços.</SheetDescription>
                    </SheetHeader>
                    <SheetBody className="flex flex-col gap-4">
                        {ambientes.length > 0 ? (
                            <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                                {ambientes.map((item) => {
                                    const active = current?.id === item.id;
                                    return (
                                        <li key={item.id}>
                                            <Link
                                                href={`/app/ambientes/${item.id}/itens`}
                                                onClick={() => setOpen(false)}
                                                className={cn(
                                                    'hover:bg-muted focus-visible:ring-ring/50 flex min-h-14 items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-inset',
                                                    active && 'bg-muted/60',
                                                )}
                                            >
                                                <span className="flex min-w-0 flex-col gap-0.5">
                                                    <span className="flex min-w-0 items-center gap-2 font-medium">
                                                        <ColorDot cor={item.cor} />
                                                        <span className="truncate">{item.nome}</span>
                                                    </span>
                                                    <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                                        <span>
                                                            {item.itens_count}{' '}
                                                            {item.itens_count === 1 ? 'item' : 'itens'}
                                                        </span>
                                                        {item.alertas_bateria_count > 0 && (
                                                            <span className="text-alert inline-flex items-center gap-1 font-medium">
                                                                <BatteryWarning
                                                                    className="size-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                                {item.alertas_bateria_count}{' '}
                                                                {item.alertas_bateria_count === 1
                                                                    ? 'bateria'
                                                                    : 'baterias'}
                                                            </span>
                                                        )}
                                                    </span>
                                                </span>
                                                {active && (
                                                    <Check
                                                        className="text-foreground size-4 shrink-0"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-muted-foreground text-sm">Nenhum Ambiente ativo ainda.</p>
                        )}
                        <Button asChild variant="outline" size="lg" className="w-full" onClick={() => setOpen(false)}>
                            <Link href="/app/ambientes">
                                <Plus aria-hidden="true" /> Gerenciar Ambientes
                            </Link>
                        </Button>
                    </SheetBody>
                </SheetContent>
            </Sheet>
        </>
    );
}
