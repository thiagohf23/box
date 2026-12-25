export type Theme = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'box:theme';
const CHANGE_EVENT = 'box:theme-change';
const THEME_COLORS = { light: '#fbf8f1', dark: '#0a0a0a' } as const;

// Holds the choice when storage is blocked, so the toggle still works until the page reloads.
let unsavedTheme: Theme | null = null;

function isTheme(value: string | null): value is Theme {
    return value === 'light' || value === 'dark' || value === 'system';
}

export function getStoredTheme(): Theme {
    if (unsavedTheme) {
        return unsavedTheme;
    }

    try {
        const value = localStorage.getItem(STORAGE_KEY);

        return isTheme(value) ? value : 'system';
    } catch {
        return 'system';
    }
}

export function resolveTheme(theme: Theme): 'light' | 'dark' {
    if (theme !== 'system') {
        return theme;
    }

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return 'light';
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: Theme) {
    if (typeof document === 'undefined') {
        return;
    }

    const resolved = resolveTheme(theme);
    const root = document.documentElement;

    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');

    if (meta) {
        meta.setAttribute('content', THEME_COLORS[resolved]);
    }
}

export function setTheme(theme: Theme) {
    try {
        localStorage.setItem(STORAGE_KEY, theme);
        unsavedTheme = null;
    } catch {
        // Storage can be unavailable in private contexts; the theme still applies for this page view.
        unsavedTheme = theme;
    }

    applyTheme(theme);
    window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeTheme(listener: (theme: Theme) => void): () => void {
    if (typeof window === 'undefined') {
        return () => {};
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const notify = () => listener(getStoredTheme());

    window.addEventListener(CHANGE_EVENT, notify);
    window.addEventListener('storage', notify);
    media.addEventListener('change', notify);

    return () => {
        window.removeEventListener(CHANGE_EVENT, notify);
        window.removeEventListener('storage', notify);
        media.removeEventListener('change', notify);
    };
}

export function initTheme(): () => void {
    if (typeof window === 'undefined') {
        return () => {};
    }

    applyTheme(getStoredTheme());

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
        if (getStoredTheme() === 'system') {
            applyTheme('system');
        }
    };

    const onStorage = () => applyTheme(getStoredTheme());

    media.addEventListener('change', onChange);
    window.addEventListener('storage', onStorage);

    return () => {
        media.removeEventListener('change', onChange);
        window.removeEventListener('storage', onStorage);
    };
}
