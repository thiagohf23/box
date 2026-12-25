import { Link, usePage } from '@inertiajs/react';
import { Box, MapPin, Package, Settings2, Tags, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import Avatar from '@/components/avatar';
import ThemeToggle from '@/components/theme-toggle';
import { contrastText, isHex } from '@/lib/color';
import { cn } from 'cn';
import type { SharedProps } from '@/types';

interface Props {
    title: string;
    description?: string;
    ambiente?: { id: number; nome: string; cor?: string | null };
    children: ReactNode;
}

interface Tab {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
}

function tabsFor(ambiente: { id: number }, path: string): Tab[] {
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

export default function AppLayout({ title, description, ambiente, children }: Props) {
    const { url, props } = usePage<SharedProps>();
    const { user } = props;
    const path = url.split(/[?#]/)[0];
    const tabs = ambiente ? tabsFor(ambiente, path) : [];
    const isProfile = path === '/app/perfil';
    const brandHex = ambiente?.cor && isHex(ambiente.cor) ? ambiente.cor : null;

    return (
        <div className="bg-background text-foreground min-h-svh">
            <a
                href="#conteudo"
                className="bg-brand text-brand-foreground sr-only z-50 rounded-lg px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
                Pular para o conteúdo
            </a>
            <header className="bg-background/95 sticky top-0 z-30 border-b backdrop-blur">
                <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between gap-2 px-4 sm:px-6">
                    <Link
                        href="/app/ambientes"
                        aria-label={ambiente ? `${ambiente.nome}, trocar de Ambiente` : 'box, trocar de Ambiente'}
                        className="focus-visible:ring-ring/50 -ml-2 inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 font-semibold tracking-tight outline-none focus-visible:ring-3"
                    >
                        <span
                            className={cn(
                                'flex size-7 shrink-0 items-center justify-center rounded-md',
                                !brandHex && 'bg-primary text-primary-foreground',
                            )}
                            style={brandHex ? { backgroundColor: brandHex, color: contrastText(brandHex) } : undefined}
                        >
                            <Box className={cn('size-4', !brandHex && 'text-primary-foreground')} aria-hidden="true" />
                        </span>
                        <span className="truncate">{ambiente ? ambiente.nome : 'box'}</span>
                    </Link>
                    <div className="-mr-2 flex shrink-0 items-center gap-1">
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
            <main
                id="conteudo"
                className={cn(
                    'mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8',
                    ambiente
                        ? 'pb-[calc(10rem+env(safe-area-inset-bottom))]'
                        : 'pb-[calc(2rem+env(safe-area-inset-bottom))]',
                )}
            >
                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere text-balance">{title}</h1>
                    {description && <p className="text-muted-foreground text-sm">{description}</p>}
                </div>
                {children}
            </main>
            {ambiente && (
                <nav
                    aria-label="Navegação do Ambiente"
                    className="bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur"
                >
                    <ul className="mx-auto grid w-full max-w-xl grid-cols-4">
                        {tabs.map((tab) => (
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
        </div>
    );
}
