import { Form, Head, Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';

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
        <AppLayout title={item.nome} description="Editar item" ambiente={ambiente}>
            <Head title={item.nome} />
            <Link
                href={`/app/ambientes/${ambiente.id}/itens`}
                className="text-muted-foreground inline-flex min-h-11 items-center gap-1 self-start text-sm underline-offset-4 hover:underline"
            >
                <ChevronLeft className="size-4" aria-hidden="true" /> Inventário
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
                            <Button
                                type="submit"
                                variant="destructive"
                                size="lg"
                                disabled={processing}
                                className="w-full"
                            >
                                Excluir item
                            </Button>
                        )}
                    </Form>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
