import { Form, Head, Link, router } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import { deadline, useTrashActions } from '@/lib/trash';
import type { Ambiente, AmbienteExcluido } from '@/types';

interface Props {
    ambientes: Ambiente[];
    excluidos: AmbienteExcluido[];
}

export default function Index({ ambientes, excluidos }: Props) {
    const [colorKey, setColorKey] = useState(0);
    const { status, statusRef, pending, entryVisitOptions, clearMissingEntry } = useTrashActions(
        'O Ambiente já saiu da lixeira.',
    );

    return (
        <AppLayout title="Ambientes" description="Escolha onde guardar e organizar suas coisas.">
            <Head title="Ambientes" />
            {status && (
                <p
                    ref={statusRef}
                    role="status"
                    tabIndex={-1}
                    className="bg-ok/10 scroll-mt-16 rounded-lg px-3 py-2 text-sm font-medium outline-none"
                >
                    {status}
                </p>
            )}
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
                                <span className="flex min-w-0 flex-col">
                                    <span className="flex min-w-0 items-center gap-2 text-base font-medium">
                                        <ColorDot cor={ambiente.cor} />
                                        <span className="truncate">{ambiente.nome}</span>
                                    </span>
                                    <span className="text-muted-foreground text-sm">{ambiente.tipo}</span>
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
                                <Button type="submit" size="lg" disabled={processing}>
                                    Criar Ambiente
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
                                                onClick={() => {
                                                    if (
                                                        window.confirm(
                                                            `Apagar de vez o Ambiente ${ambiente.nome}? Esta ação é permanente.`,
                                                        )
                                                    ) {
                                                        router.delete(`/app/ambientes-excluidos/${ambiente.id}`, {
                                                            ...entryVisitOptions,
                                                            data: { excluido_em: ambiente.excluido_em },
                                                        });
                                                    }
                                                }}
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
        </AppLayout>
    );
}
