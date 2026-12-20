import { Form, Head, Link, usePage } from '@inertiajs/react';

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

    return (
        <AppLayout title="Ambientes" description="Escolha onde guardar e organizar suas coisas.">
            <Head title="Ambientes" />
            {status && (
                <p role="status" className="text-sm font-medium">
                    {status}
                </p>
            )}
            {ambientes.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    Você ainda não tem nenhum Ambiente. Crie o primeiro abaixo.
                </p>
            ) : (
                <ul className="flex flex-col gap-2">
                    {ambientes.map((ambiente) => (
                        <li key={ambiente.id}>
                            <Link
                                href={`/app/ambientes/${ambiente.id}`}
                                className="hover:bg-muted focus-visible:ring-ring/50 flex items-center justify-between rounded-lg border px-4 py-3 outline-none focus-visible:ring-3"
                            >
                                <span className="font-medium">{ambiente.nome}</span>
                                <span className="text-muted-foreground text-sm">{ambiente.tipo}</span>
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
                    <Form action="/app/ambientes" method="post" resetOnSuccess className="flex flex-col gap-4">
                        {({ errors, processing }) => (
                            <>
                                <Field label="Nome" name="nome" error={errors.nome} maxLength={60} required />
                                <Field label="Tipo" name="tipo" error={errors.tipo} maxLength={40} required />
                                <Button type="submit" disabled={processing}>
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
