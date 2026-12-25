import type { VisitOptions } from '@inertiajs/core';
import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import type { SharedProps } from '@/types';

export function deadline(dias: number): string {
    if (dias === 0) return 'apaga hoje';
    if (dias === 1) return 'apaga em 1 dia';
    return `apaga em ${dias} dias`;
}

export function useTrashActions(missingEntryStatus: string) {
    const { component, props } = usePage<SharedProps>();
    const statusRef = useRef<HTMLParagraphElement>(null);
    const [focusRequests, setFocusRequests] = useState(0);
    const [pending, setPending] = useState(false);
    const [reloading, setReloading] = useState(false);
    const [entryMissing, setEntryMissing] = useState(false);

    useEffect(() => {
        if (focusRequests > 0) statusRef.current?.focus();
    }, [focusRequests]);

    const focusStatus = () => setFocusRequests((count) => count + 1);
    const clearMissingEntry = () => setEntryMissing(false);
    const visitOptions: VisitOptions = {
        preserveScroll: true,
        onStart: () => {
            clearMissingEntry();
            setPending(true);
        },
        onFinish: () => setPending(false),
        onSuccess: focusStatus,
    };
    const entryVisitOptions: VisitOptions = {
        ...visitOptions,
        onHttpException: ({ status }) => {
            if (status !== 404) return;

            setReloading(true);
            router.reload({
                onSuccess: (page) => {
                    if (page.component === component) {
                        setEntryMissing(true);
                        focusStatus();
                    }
                },
                onFinish: () => setReloading(false),
            });
            return false;
        },
    };

    return {
        status: entryMissing ? missingEntryStatus : props.status,
        statusRef,
        pending: pending || reloading,
        visitOptions,
        entryVisitOptions,
        clearMissingEntry,
    };
}
