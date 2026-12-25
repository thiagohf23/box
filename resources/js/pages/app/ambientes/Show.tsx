import { Form, Head, Link, usePage } from '@inertiajs/react';

import ColorField from '@/components/color-field';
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
        <AppLayout title={ambiente.nome} description={ambiente.tipo} ambiente={ambiente}>
            <Head title={ambiente.nome} />
            {status && (
                <p role="status" className="bg-ok/10 rounded-lg px-3 py-2 text-sm font-medium">
                    {status}
                </p>
            )}
            <Button asChild variant="outline" size="lg">
                <Link href="/app/ambientes">Trocar de Ambiente</Link>
            </Button>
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
                                    <ColorField defaultValue={ambiente.cor} error={errors.cor} />
                                    <Button type="submit" size="lg" disabled={processing}>
                                        Salvar
                                    </Button>
                                </>
                            )}
                        </Form>
                        <Form
                            action={url}
                            method="delete"
                            onBefore={() => window.confirm('Excluir este Ambiente? Ele fica na lixeira por 30 dias.')}
                        >
                            {({ processing }) => (
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    size="lg"
                                    disabled={processing}
                                    className="w-full"
                                >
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
