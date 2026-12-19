import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { SharedProps } from '@/types';

export default function AppLayout({ title, children }: { title: string; children: ReactNode }) {
    const { user } = usePage<SharedProps>().props;

    return (
        <div className="bg-background text-foreground min-h-svh">
            <header className="flex items-center justify-between gap-4 border-b px-4 py-3">
                <Link href="/app" className="font-semibold">
                    box
                </Link>
                <nav className="flex items-center gap-2">
                    <Button asChild variant="ghost">
                        <Link href="/app/perfil">{user?.name ?? 'Perfil'}</Link>
                    </Button>
                    <Button asChild variant="outline">
                        <Link href="/logout" method="post" as="button">
                            Sair
                        </Link>
                    </Button>
                </nav>
            </header>
            <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
                <h1 className="text-xl font-semibold">{title}</h1>
                {children}
            </main>
        </div>
    );
}
