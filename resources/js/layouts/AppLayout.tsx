import { Link, usePage } from '@inertiajs/react';
import { Box } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { SharedProps } from '@/types';

interface Props {
    title: string;
    description?: string;
    children: ReactNode;
}

export default function AppLayout({ title, description, children }: Props) {
    const { props, url } = usePage<SharedProps>();
    const { user } = props;
    const isAmbientes = url.split(/[?#]/)[0].startsWith('/app/ambientes');
    const isProfile = url.split(/[?#]/)[0] === '/app/perfil';

    return (
        <div className="bg-background text-foreground min-h-svh">
            <header className="border-b">
                <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <Link
                        href="/app"
                        className="focus-visible:ring-ring/50 inline-flex shrink-0 items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-3"
                    >
                        <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-md">
                            <Box className="size-3.5" aria-hidden="true" />
                        </span>
                        <span>box</span>
                    </Link>
                    <nav aria-label="Navegação principal" className="flex min-w-0 items-center gap-2">
                        <Button asChild variant={isAmbientes ? 'secondary' : 'ghost'}>
                            <Link href="/app/ambientes" aria-current={isAmbientes ? 'page' : undefined}>
                                Ambientes
                            </Link>
                        </Button>
                        <Button asChild variant={isProfile ? 'secondary' : 'ghost'} className="min-w-0">
                            <Link href="/app/perfil" aria-current={isProfile ? 'page' : undefined}>
                                <span className="max-w-36 truncate sm:max-w-52">{user?.name ?? 'Perfil'}</span>
                            </Link>
                        </Button>
                        <Button asChild variant="outline" className="shrink-0">
                            <Link href="/logout" method="post" as="button">
                                Sair
                            </Link>
                        </Button>
                    </nav>
                </div>
            </header>
            <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
                <div className="flex flex-col gap-1">
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
                    {description && <p className="text-muted-foreground text-sm">{description}</p>}
                </div>
                {children}
            </main>
        </div>
    );
}
