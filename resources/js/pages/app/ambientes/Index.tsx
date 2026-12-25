import { Form, Head, Link, router } from '@inertiajs/react';
import { BatteryWarning, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import ConfirmSheet from '@/components/confirm-sheet';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import { deadline, useTrashActions } from '@/lib/trash';
import type { AmbienteExcluido, AmbienteResumo } from '@/types';

interface Props {
    ambientes: AmbienteResumo[];
    excluidos: AmbienteExcluido[];
}

export default function Index({ ambientes, excluidos }: Props) {
    const [colorKey, setColorKey] = useState(0);
    const [toPurge, setToPurge] = useState<AmbienteExcluido | null>(null);
    const { pending, entryVisitOptions, clearMissingEntry } = useTrashActions('O Ambiente já saiu da lixeira.');

    function confirmPurge() {
        if (!toPurge || pending) {
            return;
        }
        router.delete(`/app/ambientes-excluidos/${toPurge.id}`, {
            ...entryVisitOptions,
            data: { excluido_em: toPurge.excluido_em },
            onSuccess: () => setToPurge(null),
        });
    }

    return (
        <AppLayout title="Ambientes" description="Escolha onde guardar e organizar suas coisas.">
            <Head title="Ambientes" />

            {ambientes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {excluidos.length > 0
                        ? 'Nenhum Ambiente ativo. Crie um novo ou restaure da lixeira.'
                        : 'Você ainda não tem nenhum Ambiente. Crie o primeiro abaixo.'}
                </p>
            ) : (
                <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                    {ambientes.map((ambiente) => (
                        <li key={ambiente.id}>
                            <Link
                                href={`/app/ambientes/${ambiente.id}/itens`}
                                className="hover:bg-muted focus-visible:ring-ring/50 flex min-h-16 items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-inset"
                            >
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="flex min-w-0 items-center gap-2 text-base font-medium">
                                        <ColorDot cor={ambiente.cor} />
                                        <span className="truncate">{ambiente.nome}</span>
                                    </span>
                                    <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                                        <span>{ambiente.tipo}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                            {ambiente.itens_count} {ambiente.itens_count === 1 ? 'item' : 'itens'}
                                        </span>
                                        {ambiente.alertas_bateria_count > 0 && (
                                            <>
                                                <span aria-hidden="true">·</span>
                                                <span className="text-alert inline-flex items-center gap-1 font-medium">
                                                    <BatteryWarning className="size-3.5" aria-hidden="true" />
                                                    {ambiente.alertas_bateria_count}{' '}
                                                    {ambiente.alertas_bateria_count === 1 ? 'bateria' : 'baterias'}
                                                </span>
                                            </>
                                        )}
                                    </span>
                                </span>
                                <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}

            <Card>
                <CardHeader>
                    <CardTitle>Novo Ambiente</CardTitle>
                    <CardDescription>Ex.: Casa, Escritório, Garagem.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form
                        action="/app/ambientes"
                        method="post"
                        resetOnSuccess
                        onSuccess={() => {
                            clearMissingEntry();
                            setColorKey((key) => key + 1);
                        }}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <Field label="Nome" name="nome" error={errors.nome} maxLength={60} required />
                                <Field label="Tipo" name="tipo" error={errors.tipo} maxLength={40} required />
                                <ColorField key={colorKey} name="cor" error={errors.cor} />
                                <Button type="submit" size="lg" variant="brand" disabled={processing}>
                                    {processing ? 'Criando…' : 'Criar Ambiente'}
                                </Button>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>

            {excluidos.length > 0 && (
                <section aria-labelledby="ambientes-na-lixeira" className="flex flex-col gap-3">
                    <h2 id="ambientes-na-lixeira" className="text-lg font-semibold">
                        Na lixeira
                    </h2>
                    <ul className="flex flex-col gap-3">
                        {excluidos.map((ambiente) => (
                            <li key={ambiente.id}>
                                <Card>
                                    <CardContent className="flex flex-col gap-3">
                                        <div className="flex flex-col gap-0.5">
                                            <h3 className="flex items-center gap-2 text-base font-medium">
                                                <ColorDot cor={ambiente.cor} />
                                                <span className="min-w-0 wrap-anywhere">{ambiente.nome}</span>
                                            </h3>
                                            <p className="text-muted-foreground">{deadline(ambiente.dias_restantes)}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                aria-label={`Restaurar ${ambiente.nome}`}
                                                disabled={pending}
                                                onClick={() =>
                                                    router.post(
                                                        `/app/ambientes/${ambiente.id}/restauracao`,
                                                        {},
                                                        entryVisitOptions,
                                                    )
                                                }
                                            >
                                                Restaurar
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                aria-label={`Apagar ${ambiente.nome} de vez`}
                                                disabled={pending}
                                                onClick={() => setToPurge(ambiente)}
                                            >
                                                Apagar de vez
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <ConfirmSheet
                open={toPurge !== null}
                onOpenChange={(open) => !open && setToPurge(null)}
                title={toPurge ? `Apagar "${toPurge.nome}" de vez?` : ''}
                description="Esta ação é permanente e apaga todos os itens e fotos deste Ambiente."
                confirmLabel="Apagar de vez"
                pending={pending}
                onConfirm={confirmPurge}
            />
        </AppLayout>
    );
}
