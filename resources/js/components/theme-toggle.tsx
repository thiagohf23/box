import { Monitor, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

import { getStoredTheme, setTheme, subscribeTheme, type Theme } from '@/lib/theme';

const ORDER: Theme[] = ['light', 'dark', 'system'];
const LABEL: Record<Theme, string> = { light: 'Claro', dark: 'Escuro', system: 'Sistema' };
const ICON: Record<Theme, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

export default function ThemeToggle() {
    const [theme, setThemeState] = useState<Theme>(() => getStoredTheme());

    useEffect(() => subscribeTheme(setThemeState), []);

    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    const Icon = ICON[theme];

    return (
        <button
            type="button"
            onClick={() => setTheme(next)}
            aria-label={`Tema ${LABEL[theme]}. Mudar para ${LABEL[next]}`}
            title={`Tema: ${LABEL[theme]}`}
            className="focus-visible:ring-ring/50 text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3"
        >
            <Icon className="size-5" aria-hidden="true" />
        </button>
    );
}
