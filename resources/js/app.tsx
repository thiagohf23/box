import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { initTheme } from '@/lib/theme';

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#ca8a04',
    },
});

initTheme();

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
