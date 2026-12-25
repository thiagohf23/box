import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

import { getStoredTheme, resolveTheme, setTheme, subscribeTheme } from '@/lib/theme';

export default function ThemeToggle() {
    const [theme, setThemeState] = useState(() => resolveTheme(getStoredTheme()));

    useEffect(() => subscribeTheme((stored) => setThemeState(resolveTheme(stored))), []);

    const isDark = theme === 'dark';
    const Icon = isDark ? Moon : Sun;
    const label = isDark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';

    return (
        <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={label}
            title={label}
            className="focus-visible:ring-ring/50 text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3"
        >
            <Icon className="size-5" aria-hidden="true" />
        </button>
    );
}
