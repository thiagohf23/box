import { Form, Head, Link, usePage } from '@inertiajs/react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, CategoriaView, SharedProps } from '@/types';

interface Props {
    ambiente: Ambiente;
    categorias: CategoriaView[];
}

function plural(count: number, one: string, many: string): string {
    return `${count} ${count === 1 ? one : many}`;
}

function NameForm({
    action,
    method,
    label,
    defaultValue,
    submitLabel,
}: {
    action: string;
    method: 'post' | 'put';
    label: string;
    defaultValue?: string;
    submitLabel: string;
}) {
    return (
        <Form action={action} method={method} resetOnSuccess={method === 'post'} className="flex items-start gap-2">
            {({ errors, processing }) => (
                <>
                    <div className="min-w-0 flex-1">
                        <Field
                            label={label}
                            name="nome"
                            defaultValue={defaultValue}
                            error={errors.nome}
                            maxLength={60}
                            required
                        />
                    </div>
                    <Button type="submit" variant="outline" disabled={processing} className="mt-[1.375rem]">
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}

function CategoriaRow({ categoria }: { categoria: CategoriaView }) {
    const url = `/app/categorias/${categoria.id}`;
    const warning =
        categoria.itens_count > 0
            ? `Excluir "${categoria.nome}"? ${plural(categoria.itens_count, 'item fica', 'itens ficam')} sem categoria.`
            : `Excluir "${categoria.nome}"?`;

    return (
        <li className="flex flex-col gap-2 rounded-lg border px-4 py-3">
            <p className="text-muted-foreground text-xs">{plural(categoria.itens_count, 'item', 'itens')}</p>
            <NameForm action={url} method="put" label="Categoria" defaultValue={categoria.nome} submitLabel="Salvar" />
            <Form action={url} method="delete" onBefore={() => window.confirm(warning)}>
                {({ processing }) => (
                    <Button type="submit" variant="ghost" size="sm" disabled={processing}>
                        Excluir categoria
                    </Button>
                )}
            </Form>
        </li>
    );
}

export default function Index({ ambiente, categorias }: Props) {
    const { status } = usePage<SharedProps>().props;

    return (
        <AppLayout title="Categorias" description={ambiente.nome}>
            <Head title={`Categorias · ${ambiente.nome}`} />
            <Link
                href={`/app/ambientes/${ambiente.id}`}
                className="text-muted-foreground text-sm underline-offset-4 hover:underline"
            >
                Voltar ao Ambiente
            </Link>
            {status && (
                <p role="status" className="text-sm font-medium">
                    {status}
                </p>
            )}
            {categorias.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhuma categoria cadastrada.</p>
            ) : (
                <ul className="flex flex-col gap-2">
                    {categorias.map((categoria) => (
                        <CategoriaRow key={categoria.id} categoria={categoria} />
                    ))}
                </ul>
            )}
            <Card>
                <CardHeader>
                    <CardTitle>Nova categoria</CardTitle>
                </CardHeader>
                <CardContent>
                    <NameForm
                        action={`/app/ambientes/${ambiente.id}/categorias`}
                        method="post"
                        label="Nome"
                        submitLabel="Criar"
                    />
                </CardContent>
            </Card>
        </AppLayout>
    );
}
