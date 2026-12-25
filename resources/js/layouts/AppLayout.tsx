import { Link, router, usePage } from '@inertiajs/react';
import { Box, MapPin, Package, Search, Settings2, Tags, Trash2, type LucideIcon } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { cn } from 'cn';

import AmbienteSwitcher from '@/components/ambiente-switcher';
import Avatar from '@/components/avatar';
import BoxLogo from '@/components/box-logo';
import ThemeToggle from '@/components/theme-toggle';
import ToastRegion from '@/components/toast-region';
import type { SharedProps } from '@/types';

interface Props {
    title: string;
    description?: string;
    ambiente?: { id: number; nome: string; cor?: string | null };
    hasFab?: boolean;
    headerAction?: ReactNode;
    children: ReactNode;
}

interface Tab {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
    badge?: number;
}

function mobileTabsFor(ambiente: { id: number }, path: string): Tab[] {
    const base = `/app/ambientes/${ambiente.id}`;

    return [
        {
            href: `${base}/itens`,
            label: 'Inventário',
            icon: Package,
            active: path.startsWith(`${base}/itens`) || path.startsWith('/app/itens') || path === `${base}/lixeira`,
        },
        { href: `${base}/lugares`, label: 'Lugares', icon: MapPin, active: path.startsWith(`${base}/lugares`) },
        { href: `${base}/categorias`, label: 'Categorias', icon: Tags, active: path.startsWith(`${base}/categorias`) },
        { href: base, label: 'Ambiente', icon: Settings2, active: path === base },
    ];
}

function sidebarTabsFor(ambiente: { id: number }, path: string, lixeiraCount: number): Tab[] {
    const base = `/app/ambientes/${ambiente.id}`;

    return [
        {
            href: `${base}/itens`,
            label: 'Inventário',
            icon: Package,
            active: path.startsWith(`${base}/itens`) || path.startsWith('/app/itens'),
        },
        { href: `${base}/lugares`, label: 'Lugares', icon: MapPin, active: path.startsWith(`${base}/lugares`) },
        { href: `${base}/categorias`, label: 'Categorias', icon: Tags, active: path.startsWith(`${base}/categorias`) },
        {
            href: `${base}/lixeira`,
            label: 'Lixeira',
            icon: Trash2,
            active: path === `${base}/lixeira`,
            badge: lixeiraCount > 0 ? lixeiraCount : undefined,
        },
        { href: base, label: 'Ambiente', icon: Settings2, active: path === base },
    ];
}

export default function AppLayout({ title, description, ambiente, hasFab = false, headerAction, children }: Props) {
    const { url, props } = usePage<SharedProps>();
    const { user, ambientes_resumo: ambientesResumo = [] } = props;
    const path = url.split(/[?#]/)[0];
    const isProfile = path === '/app/perfil';
    const isBusca = path === '/app/busca';
    const isAmbientes = path === '/app/ambientes';
    const canGlobalSearch = ambientesResumo.length >= 2;
    const activeResumo = ambiente ? ambientesResumo.find((candidate) => candidate.id === ambiente.id) : undefined;
    const mobileTabs = ambiente ? mobileTabsFor(ambiente, path) : [];
    const sidebarTabs = ambiente ? sidebarTabsFor(ambiente, path, activeResumo?.lixeira_count ?? 0) : [];

    useEffect(() => {
        if (!canGlobalSearch) {
            return;
        }

        function onKeyDown(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                router.get('/app/busca');
            }
        }

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [canGlobalSearch]);

    return (
        <div className="bg-background text-foreground min-h-svh">
            <a
                href="#conteudo"
                className="bg-brand text-brand-foreground sr-only z-50 rounded-lg px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
                Pular para o conteúdo
            </a>

            <aside
                aria-label="Navegação lateral"
                className="bg-sidebar text-sidebar-foreground border-sidebar-border fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r lg:flex"
            >
                <div className="border-sidebar-border flex h-14 items-center border-b px-4">
                    <Link
                        href="/app/ambientes"
                        aria-label="box — Ambientes"
                        className="focus-visible:ring-ring/50 inline-flex items-center rounded-lg outline-none focus-visible:ring-3"
                    >
                        <BoxLogo size="sm" animation="hover" />
                    </Link>
                </div>
                <div className="flex flex-col gap-3 p-4">
                    <AmbienteSwitcher current={ambiente} ambientes={ambientesResumo} fullWidth />
                    {canGlobalSearch && (
                        <Link
                            href="/app/busca"
                            aria-current={isBusca ? 'page' : undefined}
                            className={cn(
                                'border-input text-muted-foreground hover:bg-muted focus-visible:ring-ring/50 flex h-10 items-center justify-between gap-2 rounded-lg border px-3 text-sm transition-colors outline-none focus-visible:ring-3',
                                isBusca && 'bg-muted text-foreground font-medium',
                            )}
                        >
                            <span className="flex items-center gap-2 truncate">
                                <Search className="size-4 shrink-0" aria-hidden="true" />
                                <span className="truncate">Buscar em tudo…</span>
                            </span>
                            <kbd className="bg-muted text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-[10px]">
                                ⌘K
                            </kbd>
                        </Link>
                    )}
                </div>

                <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-1">
                    {ambiente ? (
                        <ul className="flex flex-col gap-1">
                            {sidebarTabs.map((tab) => (
                                <li key={tab.href}>
                                    <Link
                                        href={tab.href}
                                        aria-current={tab.active ? 'page' : undefined}
                                        className={cn(
                                            'focus-visible:ring-ring/50 flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-3',
                                            tab.active
                                                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                                                : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                                        )}
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <tab.icon className="size-4 shrink-0" aria-hidden="true" />
                                            {tab.label}
                                        </span>
                                        {tab.badge !== undefined && (
                                            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                                                {tab.badge}
                                            </span>
                                        )}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <ul className="flex flex-col gap-1">
                            <li>
                                <Link
                                    href="/app/ambientes"
                                    aria-current={isAmbientes ? 'page' : undefined}
                                    className={cn(
                                        'focus-visible:ring-ring/50 flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-3',
                                        isAmbientes
                                            ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                                            : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                                    )}
                                >
                                    <Box className="size-4 shrink-0" aria-hidden="true" />
                                    Ambientes
                                </Link>
                            </li>
                        </ul>
                    )}
                </nav>

                <div className="border-sidebar-border flex items-center justify-between gap-2 border-t p-3">
                    <Link
                        href="/app/perfil"
                        aria-label={user ? `Perfil de ${user.name}` : 'Perfil'}
                        aria-current={isProfile ? 'page' : undefined}
                        className={cn(
                            'hover:bg-sidebar-accent focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors outline-none focus-visible:ring-3',
                            isProfile && 'bg-sidebar-accent',
                        )}
                    >
                        <Avatar name={user?.name ?? ''} size="sm" />
                        <span className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-medium">{user?.name || 'Perfil'}</span>
                            <span className="text-muted-foreground truncate text-xs">{user?.email}</span>
                        </span>
                    </Link>
                    <ThemeToggle />
                </div>
            </aside>

            <header className="bg-background/95 sticky top-0 z-30 border-b backdrop-blur lg:hidden">
                <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-2 px-4 sm:px-6">
                    <div className="-ml-2 min-w-0">
                        <AmbienteSwitcher current={ambiente} ambientes={ambientesResumo} />
                    </div>
                    <div className="-mr-2 flex shrink-0 items-center gap-1">
                        {canGlobalSearch && (
                            <Link
                                href="/app/busca"
                                aria-label="Buscar em todos os Ambientes"
                                aria-current={isBusca ? 'page' : undefined}
                                className={cn(
                                    'focus-visible:ring-ring/50 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3',
                                    isBusca ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted',
                                )}
                            >
                                <Search className="size-5" aria-hidden="true" />
                            </Link>
                        )}
                        <ThemeToggle />
                        <Link
                            href="/app/perfil"
                            aria-label={user ? `Perfil de ${user.name}` : 'Perfil'}
                            aria-current={isProfile ? 'page' : undefined}
                            className={cn(
                                'focus-visible:ring-ring/50 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3',
                                isProfile ? 'ring-brand ring-2' : 'hover:bg-muted',
                            )}
                        >
                            <Avatar name={user?.name ?? ''} size="sm" />
                        </Link>
                    </div>
                </div>
            </header>

            <div className="lg:pl-64">
                <main
                    id="conteudo"
                    className={cn(
                        'mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8 lg:px-8',
                        ambiente && hasFab
                            ? 'pb-[calc(9.5rem+env(safe-area-inset-bottom))] lg:pb-12'
                            : ambiente
                              ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-12'
                              : 'pb-[calc(2.5rem+env(safe-area-inset-bottom))] lg:pb-12',
                    )}
                >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                            <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere text-balance">
                                {title}
                            </h1>
                            {description && <p className="text-muted-foreground text-sm">{description}</p>}
                        </div>
                        {headerAction && <div className="shrink-0">{headerAction}</div>}
                    </div>
                    {children}
                </main>
            </div>

            {ambiente && (
                <nav
                    aria-label="Navegação do Ambiente"
                    className="bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
                >
                    <ul className="mx-auto grid w-full max-w-3xl grid-cols-4">
                        {mobileTabs.map((tab) => (
                            <li key={tab.href}>
                                <Link
                                    href={tab.href}
                                    aria-current={tab.active ? 'page' : undefined}
                                    className={cn(
                                        'focus-visible:ring-ring/50 relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-3 focus-visible:ring-inset',
                                        tab.active ? 'text-foreground font-semibold' : 'text-muted-foreground',
                                    )}
                                >
                                    {tab.active && (
                                        <span
                                            aria-hidden="true"
                                            className="bg-brand absolute top-0 h-1 w-10 rounded-b-full"
                                        />
                                    )}
                                    <tab.icon className="size-5" aria-hidden="true" />
                                    {tab.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}

            <ToastRegion hasBottomNav={Boolean(ambiente)} />
        </div>
    );
}
