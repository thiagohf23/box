import { Form, Head, Link, router } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { useState } from 'react';

import ColorField from '@/components/color-field';
import ConfirmSheet from '@/components/confirm-sheet';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente } from '@/types';

interface Props {
    ambiente: Ambiente;
    is_owner: boolean;
}

export default function Show({ ambiente, is_owner }: Props) {
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const url = `/app/ambientes/${ambiente.id}`;

    function executeDelete() {
        if (deleting) {
            return;
        }
        setDeleting(true);
        router.delete(url, {
            onFinish: () => setDeleting(false),
        });
    }

    return (
        <AppLayout title={ambiente.nome} description={ambiente.tipo} ambiente={ambiente}>
            <Head title={ambiente.nome} />
            <Button asChild variant="outline" size="lg" className="sm:self-start">
                <Link href="/app/ambientes">Gerenciar todos os Ambientes</Link>
            </Button>

            <Card>
                <CardHeader>
                    <CardTitle>Exportar dados</CardTitle>
                    <CardDescription>
                        Baixe um arquivo ZIP com todos os itens deste Ambiente (JSON, planilha CSV, fotos originais e
                        documentos PDF).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                        <a href={`${url}/exportacao`}>
                            <Download aria-hidden="true" /> Exportar Ambiente (.zip)
                        </a>
                    </Button>
                </CardContent>
            </Card>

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
                                        {processing ? 'Salvando…' : 'Salvar'}
                                    </Button>
                                </>
                            )}
                        </Form>
                        <Button
                            type="button"
                            variant="destructive"
                            size="lg"
                            className="w-full"
                            onClick={() => setConfirmDelete(true)}
                        >
                            Excluir Ambiente
                        </Button>
                    </CardContent>
                </Card>
            )}

            <ConfirmSheet
                open={confirmDelete}
                onOpenChange={setConfirmDelete}
                title={`Excluir "${ambiente.nome}"?`}
                description="O Ambiente vai para a lixeira e pode ser restaurado em até 30 dias."
                confirmLabel="Enviar para a lixeira"
                pending={deleting}
                onConfirm={executeDelete}
            />
        </AppLayout>
    );
}
