import { Head, Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';

import DeleteItem from '@/components/delete-item';
import ItemForm from '@/components/item-form';
import { Card, CardContent } from '@/components/ui/card';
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
                <CardContent className="flex flex-col gap-6">
                    <ItemForm
                        action={`/app/itens/${item.id}`}
                        method="put"
                        item={item}
                        fotoUrl={item.foto}
                        lugares={lugares}
                        categorias={categorias}
                        submitLabel="Salvar"
                    />
                    <DeleteItem item={item} />
                </CardContent>
            </Card>
        </AppLayout>
    );
}
