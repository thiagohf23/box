import { Form, Head, Link, usePage } from '@inertiajs/react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, SharedProps } from '@/types';

interface Props {
    ambiente: Ambiente;
    is_owner: boolean;
}

export default function Show({ ambiente, is_owner }: Props) {
    const { status } = usePage<SharedProps>().props;
    const url = `/app/ambientes/${ambiente.id}`;

    return (
        <AppLayout title={ambiente.nome} description={ambiente.tipo}>
            <Head title={ambiente.nome} />
            <Link href="/app/ambientes" className="text-muted-foreground text-sm underline-offset-4 hover:underline">
                Trocar de Ambiente
            </Link>
            {status && (
                <p role="status" className="text-sm font-medium">
                    {status}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button asChild>
                    <Link href={`/app/ambientes/${ambiente.id}/itens`}>Ver inventário</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={`/app/ambientes/${ambiente.id}/lugares`}>Lugares e organizadores</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={`/app/ambientes/${ambiente.id}/categorias`}>Categorias</Link>
                </Button>
            </div>
            {is_owner && (
                <Card>
                    <CardHeader>
                        <CardTitle>Editar Ambiente</CardTitle>
                        <CardDescription>Só o dono altera ou exclui o Ambiente.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-6">
                        <Form action={url} method="put" className="flex flex-col gap-4">
                            {({ errors, processing }) => (
                                <>
                                    <Field
                                        label="Nome"
                                        name="nome"
                                        defaultValue={ambiente.nome}
                                        error={errors.nome}
                                        maxLength={60}
                                        required
                                    />
                                    <Field
                                        label="Tipo"
                                        name="tipo"
                                        defaultValue={ambiente.tipo}
                                        error={errors.tipo}
                                        maxLength={40}
                                        required
                                    />
                                    <Button type="submit" disabled={processing}>
                                        Salvar
                                    </Button>
                                </>
                            )}
                        </Form>
                        <Form
                            action={url}
                            method="delete"
                            onBefore={() => window.confirm('Excluir este Ambiente? Tudo dentro dele será apagado.')}
                        >
                            {({ processing }) => (
                                <Button type="submit" variant="destructive" disabled={processing}>
                                    Excluir Ambiente
                                </Button>
                            )}
                        </Form>
                    </CardContent>
                </Card>
            )}
        </AppLayout>
    );
}
