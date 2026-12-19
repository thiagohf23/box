import { Head } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';

export default function Home() {
    return (
        <AppLayout title="Inventário">
            <Head title="Inventário" />
            <p className="text-muted-foreground text-sm">O inventário chega na fase 3.</p>
        </AppLayout>
    );
}
