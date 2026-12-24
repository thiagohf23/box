import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, SharedProps } from '@/types';

interface Props {
    ambientes: Ambiente[];
}

export default function Index({ ambientes }: Props) {
    const { status } = usePage<SharedProps>().props;
    const [colorKey, setColorKey] = useState(0);

    return (
        <AppLayout title="Ambientes" description="Escolha onde guardar e organizar suas coisas.">
            <Head title="Ambientes" />
            {status && (
                <p role="status" className="bg-ok/10 rounded-lg px-3 py-2 text-sm font-medium">
                    {status}
                </p>
            )}
            {ambientes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    Você ainda não tem nenhum Ambiente. Crie o primeiro abaixo.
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
                        onSuccess={() => setColorKey((key) => key + 1)}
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
        </AppLayout>
    );
}
