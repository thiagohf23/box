import { Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, Package } from 'lucide-react';
import { useState } from 'react';

import ConfirmSheet from '@/components/confirm-sheet';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import { deadline, useTrashActions } from '@/lib/trash';
import { MOTIVOS, type Ambiente, type ExclusaoView } from '@/types';

interface Props {
    ambiente: Ambiente;
    exclusoes: ExclusaoView[];
}

type ConfirmAction = {
    title: string;
    description: string;
    confirmLabel: string;
    url: string;
    useEntryOptions: boolean;
} | null;

const exclusionDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'medium' });

function describeExclusions(exclusoes: ExclusaoView[]) {
    const counts = new Map<string, number>();
    const entries = exclusoes.map((exclusao) => {
        const quantityAndName = `${exclusao.quantidade} de ${exclusao.nome}`;
        const reason = MOTIVOS.find(({ value }) => value === exclusao.motivo)?.label ?? exclusao.motivo;
        const description = `${quantityAndName}, ${reason}`;
        counts.set(description, (counts.get(description) ?? 0) + 1);
        return { exclusao, quantityAndName, reason, description, actionDetails: reason };
    });

    const datedGroups = new Map<string, typeof entries>();
    for (const entry of entries) {
        if (counts.get(entry.description) === 1) continue;

        const date = exclusionDate.format(new Date(entry.exclusao.excluido_em));
        entry.actionDetails = `${entry.reason}, ${date}`;
        const key = `${entry.description}, ${date}`;
        const group = datedGroups.get(key) ?? [];
        group.push(entry);
        datedGroups.set(key, group);
    }

    for (const group of datedGroups.values()) {
        if (group.length === 1) continue;

        group.forEach((entry, index) => {
            entry.actionDetails += `, registro ${index + 1} de ${group.length}`;
        });
    }

    return entries;
}

export default function Index({ ambiente, exclusoes }: Props) {
    const { pending, visitOptions, entryVisitOptions } = useTrashActions('Isso já saiu da lixeira.');
    const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
    const base = `/app/ambientes/${ambiente.id}`;

    function executeConfirm() {
        if (!confirmAction || pending) {
            return;
        }
        const options = confirmAction.useEntryOptions ? entryVisitOptions : visitOptions;
        router.delete(confirmAction.url, {
            ...options,
            onSuccess: () => setConfirmAction(null),
        });
    }

    return (
        <AppLayout title="Lixeira" ambiente={ambiente}>
            <Head title={`Lixeira · ${ambiente.nome}`} />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button asChild variant="ghost">
                    <Link href={`${base}/itens`}>
                        <ChevronLeft aria-hidden="true" /> Inventário
                    </Link>
                </Button>
                {exclusoes.length > 0 && (
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={pending}
                        onClick={() =>
                            setConfirmAction({
                                title: 'Esvaziar a lixeira?',
                                description: 'Todos os registros e fotos da lixeira serão apagados permanentemente.',
                                confirmLabel: 'Esvaziar lixeira',
                                url: `${base}/lixeira`,
                                useEntryOptions: false,
                            })
                        }
                    >
                        Esvaziar lixeira
                    </Button>
                )}
            </div>

            {exclusoes.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col gap-1">
                        <h2 className="text-base font-medium">Lixeira vazia</h2>
                        <p className="text-muted-foreground">O que você excluir fica aqui por 30 dias.</p>
                    </CardContent>
                </Card>
            ) : (
                <ul className="flex flex-col gap-3">
                    {describeExclusions(exclusoes).map(({ exclusao, quantityAndName, reason, actionDetails }) => {
                        const url = `/app/exclusoes/${exclusao.id}`;
                        const units = exclusao.quantidade === 1 ? 'unidade' : 'unidades';
                        const date = new Date(exclusao.excluido_em).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                        });

                        return (
                            <li key={exclusao.id}>
                                <Card>
                                    <CardContent className="flex flex-col gap-3">
                                        <div className="flex items-start gap-3">
                                            {exclusao.foto ? (
                                                <img
                                                    src={exclusao.foto}
                                                    alt=""
                                                    className="size-12 shrink-0 rounded-lg object-cover"
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <span
                                                    aria-hidden="true"
                                                    className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-lg"
                                                >
                                                    <Package className="size-5" />
                                                </span>
                                            )}
                                            <div className="flex min-w-0 flex-col gap-0.5">
                                                <h2 className="text-base font-medium wrap-anywhere">{exclusao.nome}</h2>
                                                <p className="text-muted-foreground text-sm">
                                                    {exclusao.quantidade} · {reason} ·{' '}
                                                    <time dateTime={exclusao.excluido_em}>{date}</time> ·{' '}
                                                    {deadline(exclusao.dias_restantes)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                aria-label={`Restaurar ${quantityAndName}, ${actionDetails}`}
                                                disabled={pending}
                                                onClick={() => router.post(`${url}/restauracao`, {}, entryVisitOptions)}
                                            >
                                                Restaurar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                aria-label={`Apagar ${quantityAndName} de vez, ${actionDetails}`}
                                                disabled={pending}
                                                onClick={() =>
                                                    setConfirmAction({
                                                        title: `Apagar ${exclusao.nome} de vez?`,
                                                        description: `Apagar permanentemente ${exclusao.quantidade} ${units}. Esta ação não pode ser desfeita.`,
                                                        confirmLabel: 'Apagar de vez',
                                                        url,
                                                        useEntryOptions: true,
                                                    })
                                                }
                                            >
                                                Apagar de vez
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </li>
                        );
                    })}
                </ul>
            )}

            <ConfirmSheet
                open={confirmAction !== null}
                onOpenChange={(open) => !open && setConfirmAction(null)}
                title={confirmAction?.title ?? ''}
                description={confirmAction?.description}
                confirmLabel={confirmAction?.confirmLabel ?? 'Confirmar'}
                pending={pending}
                onConfirm={executeConfirm}
            />
        </AppLayout>
    );
}
