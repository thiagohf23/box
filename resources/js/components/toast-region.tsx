import { router, usePage } from '@inertiajs/react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from 'cn';

import { Button } from '@/components/ui/button';
import type { SharedProps, ToastFlash } from '@/types';

function readToast(flash: Record<string, unknown> | undefined, status: string | null): ToastFlash | null {
    const raw = flash?.toast;
    if (
        raw &&
        typeof raw === 'object' &&
        'message' in raw &&
        typeof (raw as { message?: unknown }).message === 'string'
    ) {
        const candidate = raw as { message: string; undo?: { label?: unknown; url?: unknown } };
        const undo =
            candidate.undo && typeof candidate.undo.label === 'string' && typeof candidate.undo.url === 'string'
                ? { label: candidate.undo.label, url: candidate.undo.url }
                : undefined;
        return { message: candidate.message, undo };
    }

    if (typeof raw === 'string' && raw.length > 0) {
        return { message: raw };
    }

    if (typeof status === 'string' && status.length > 0) {
        return { message: status };
    }

    return null;
}

export default function ToastRegion({ hasBottomNav = false }: { hasBottomNav?: boolean }) {
    const page = usePage<SharedProps>();
    const flash = (page as { flash?: Record<string, unknown> }).flash;
    const incoming = readToast(flash, page.props.status);
    const signature = incoming ? `${incoming.message}|${incoming.undo?.url ?? ''}|${page.url}` : null;

    const [visible, setVisible] = useState<ToastFlash | null>(incoming);
    const [paused, setPaused] = useState(false);
    const [undoing, setUndoing] = useState(false);

    useEffect(() => {
        setVisible(incoming);
        setUndoing(false);
    }, [signature]);

    useEffect(() => {
        if (!visible || paused || undoing) {
            return;
        }

        const duration = visible.undo ? 7000 : 4500;
        const timer = window.setTimeout(() => setVisible(null), duration);

        return () => window.clearTimeout(timer);
    }, [visible, paused, undoing]);

    if (!visible) {
        return null;
    }

    function handleUndo() {
        if (!visible?.undo || undoing) {
            return;
        }

        setUndoing(true);
        router.post(
            visible.undo.url,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setUndoing(false);
                },
            },
        );
    }

    return (
        <div
            role="status"
            aria-live="polite"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className={cn(
                'pointer-events-none fixed inset-x-4 z-50 flex justify-center lg:inset-x-auto lg:right-6 lg:bottom-6 lg:justify-end',
                hasBottomNav
                    ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
                    : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))]',
            )}
        >
            <div className="bg-foreground text-background pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm shadow-lg">
                <CheckCircle2 className="text-brand size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 font-medium wrap-anywhere">{visible.message}</span>
                {visible.undo && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={undoing}
                        onClick={handleUndo}
                        className="text-brand hover:bg-background/10 hover:text-brand h-8 shrink-0 px-2.5 font-semibold"
                    >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        {undoing ? 'Voltando…' : visible.undo.label}
                    </Button>
                )}
                <button
                    type="button"
                    aria-label="Fechar aviso"
                    onClick={() => setVisible(null)}
                    className="text-background/70 hover:text-background focus-visible:ring-brand -mr-1 flex size-8 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
