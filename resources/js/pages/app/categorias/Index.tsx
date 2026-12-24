import { Form, Head, usePage } from '@inertiajs/react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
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
    defaultCor,
    submitLabel,
}: {
    action: string;
    method: 'post' | 'put';
    label: string;
    defaultValue?: string;
    defaultCor?: string | null;
    submitLabel: string;
}) {
    const [colorKey, setColorKey] = useState(0);

    return (
        <Form
            action={action}
            method={method}
            resetOnSuccess={method === 'post'}
            onSuccess={() => {
                if (method === 'post') {
                    setColorKey((key) => key + 1);
                }
            }}
            className="flex flex-col gap-3"
        >
            {({ errors, processing }) => (
                <>
                    <Field
                        label={label}
                        name="nome"
                        defaultValue={defaultValue}
                        error={errors.nome}
                        maxLength={60}
                        required
                    />
                    <ColorField key={colorKey} name="cor" defaultValue={defaultCor} error={errors.cor} />
                    <Button type="submit" variant="outline" disabled={processing} className="self-start">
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
        <li className="flex flex-col gap-3 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
                <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
                    <ColorDot cor={categoria.cor} />
                    <span className="truncate">{categoria.nome}</span>
                    <span className="text-muted-foreground shrink-0 font-normal">
                        · {plural(categoria.itens_count, 'item', 'itens')}
                    </span>
                </p>
                <Form action={url} method="delete" onBefore={() => window.confirm(warning)}>
                    {({ processing }) => (
                        <Button
                            type="submit"
                            variant="ghost"
                            size="sm"
                            disabled={processing}
                            className="text-destructive hover:text-destructive"
                        >
                            Excluir
                        </Button>
                    )}
                </Form>
            </div>
            <NameForm
                action={url}
                method="put"
                label="Categoria"
                defaultValue={categoria.nome}
                defaultCor={categoria.cor}
                submitLabel="Salvar"
            />
        </li>
    );
}

export default function Index({ ambiente, categorias }: Props) {
    const { status } = usePage<SharedProps>().props;

    return (
        <AppLayout title="Categorias" ambiente={ambiente}>
            <Head title={`Categorias · ${ambiente.nome}`} />
            {status && (
                <p role="status" className="bg-ok/10 rounded-lg px-3 py-2 text-sm font-medium">
                    {status}
                </p>
            )}
            {categorias.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhuma categoria cadastrada.</p>
            ) : (
                <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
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
