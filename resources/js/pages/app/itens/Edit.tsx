import { Form, Head, Link } from '@inertiajs/react';

import ItemForm from '@/components/item-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, CategoriaView, Item, LugarView } from '@/types';

interface Props {
    ambiente: Ambiente;
    item: Item;
    lugares: LugarView[];
    categorias: CategoriaView[];
}

export default function Edit({ ambiente, item, lugares, categorias }: Props) {
    return (
        <AppLayout title={item.nome} description={ambiente.nome}>
            <Head title={item.nome} />
            <Link
                href={`/app/ambientes/${ambiente.id}/itens`}
                className="text-muted-foreground text-sm underline-offset-4 hover:underline"
            >
                Voltar ao inventário
            </Link>
            <Card>
                <CardHeader>
                    <CardTitle>Editar item</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-6">
                    <ItemForm
                        action={`/app/itens/${item.id}`}
                        method="put"
                        item={item}
                        lugares={lugares}
                        categorias={categorias}
                        submitLabel="Salvar"
                    />
                    <Form
                        action={`/app/itens/${item.id}`}
                        method="delete"
                        onBefore={() => window.confirm('Excluir este item?')}
                    >
                        {({ processing }) => (
                            <Button type="submit" variant="destructive" disabled={processing}>
                                Excluir item
                            </Button>
                        )}
                    </Form>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
