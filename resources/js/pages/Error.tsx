import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Box } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

const FRIENDLY_TITLES: Record<number, string> = {
    403: 'Acesso não permitido',
    404: 'Página não encontrada',
    419: 'Sessão expirada',
    429: 'Muitas tentativas',
    500: 'Algo deu errado',
};

const FRIENDLY_HINTS: Record<number, string> = {
    404: 'Este item ou página não existe mais ou foi movido.',
    419: 'Sua sessão expirou. Recarregue a página para continuar.',
    429: 'Aguarde um instante antes de tentar novamente.',
    500: 'Ocorreu um erro interno. Tente novamente em instantes.',
};

export default function Error({ error }: Props) {
    const heading = FRIENDLY_TITLES[error.status] ?? error.message;
    const hint = FRIENDLY_HINTS[error.status] ?? error.message;

    return (
        <>
            <Head title={`Erro ${error.status}`} />
            <div className="bg-background text-foreground flex min-h-svh items-center justify-center px-6">
                <main className="flex max-w-sm flex-col items-center gap-4 text-center">
                    <span className="bg-muted text-foreground flex size-12 items-center justify-center rounded-2xl border">
                        <Box className="size-6" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1">
                        <p className="text-muted-foreground font-mono text-xs font-semibold">Erro {error.status}</p>
                        <h1 className="text-xl font-semibold tracking-tight">{heading}</h1>
                        <p className="text-muted-foreground text-sm">{hint}</p>
                    </div>
                    <Button asChild size="lg">
                        <Link href="/app">
                            <ArrowLeft aria-hidden="true" /> Voltar para o Box
                        </Link>
                    </Button>
                </main>
            </div>
        </>
    );
}
