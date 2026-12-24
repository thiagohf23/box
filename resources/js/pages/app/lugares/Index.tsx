import { Form, Head, usePage } from '@inertiajs/react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, LugarView, OrganizadorView, SharedProps } from '@/types';

interface Props {
    ambiente: Ambiente;
    lugares: LugarView[];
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

function OrganizadorRow({ organizador }: { organizador: OrganizadorView }) {
    const url = `/app/organizadores/${organizador.id}`;
    const warning =
        organizador.itens_count > 0
            ? `Excluir "${organizador.nome}"? ${plural(organizador.itens_count, 'item fica', 'itens ficam')} sem organizador.`
            : `Excluir "${organizador.nome}"?`;

    return (
        <li className="flex flex-col gap-3 border-l-2 pl-3">
            <p className="flex items-center gap-2 text-xs font-medium">
                <ColorDot cor={organizador.cor} />
                <span className="truncate">{organizador.nome}</span>
                <span className="text-muted-foreground font-normal">
                    · {plural(organizador.itens_count, 'item', 'itens')}
                </span>
            </p>
            <NameForm
                action={url}
                method="put"
                label="Organizador"
                defaultValue={organizador.nome}
                defaultCor={organizador.cor}
                submitLabel="Salvar"
            />
            <Form action={url} method="delete" onBefore={() => window.confirm(warning)}>
                {({ processing }) => (
                    <Button type="submit" variant="ghost" size="sm" disabled={processing}>
                        Excluir organizador
                    </Button>
                )}
            </Form>
        </li>
    );
}

function LugarCard({ lugar }: { lugar: LugarView }) {
    const url = `/app/lugares/${lugar.id}`;
    const warning = [
        `Excluir "${lugar.nome}"?`,
        lugar.organizadores.length > 0
            ? `Os ${plural(lugar.organizadores.length, 'organizador', 'organizadores')} também somem.`
            : '',
        lugar.itens_count > 0 ? `${plural(lugar.itens_count, 'item fica', 'itens ficam')} sem lugar.` : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <li className="rounded-lg border">
            <details>
                <summary className="focus-visible:ring-ring/50 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-4 py-3 outline-none focus-visible:ring-3">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                        <ColorDot cor={lugar.cor} />
                        <span className="truncate">{lugar.nome}</span>
                    </span>
                    <span className="text-muted-foreground text-sm">
                        {plural(lugar.itens_count, 'item', 'itens')} ·{' '}
                        {plural(lugar.organizadores.length, 'organizador', 'organizadores')}
                    </span>
                </summary>
                <div className="flex flex-col gap-4 border-t px-4 py-4">
                    <NameForm
                        action={url}
                        method="put"
                        label="Nome do lugar"
                        defaultValue={lugar.nome}
                        defaultCor={lugar.cor}
                        submitLabel="Salvar"
                    />
                    {lugar.organizadores.length === 0 ? (
                        <p className="text-muted-foreground text-sm">Nenhum organizador cadastrado neste lugar.</p>
                    ) : (
                        <ul className="flex flex-col gap-4">
                            {lugar.organizadores.map((organizador) => (
                                <OrganizadorRow key={organizador.id} organizador={organizador} />
                            ))}
                        </ul>
                    )}
                    <NameForm
                        action={`${url}/organizadores`}
                        method="post"
                        label="Novo organizador"
                        submitLabel="Adicionar"
                    />
                    <Form action={url} method="delete" onBefore={() => window.confirm(warning)}>
                        {({ processing }) => (
                            <Button type="submit" variant="destructive" disabled={processing}>
                                Excluir lugar
                            </Button>
                        )}
                    </Form>
                </div>
            </details>
        </li>
    );
}

export default function Index({ ambiente, lugares }: Props) {
    const { status } = usePage<SharedProps>().props;

    return (
        <AppLayout title="Lugares" ambiente={ambiente}>
            <Head title={`Lugares · ${ambiente.nome}`} />
            {status && (
                <p role="status" className="bg-ok/10 rounded-lg px-3 py-2 text-sm font-medium">
                    {status}
                </p>
            )}
            {lugares.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhum lugar cadastrado.</p>
            ) : (
                <>
                    <p className="text-muted-foreground text-sm">{plural(lugares.length, 'lugar', 'lugares')}</p>
                    <ul className="flex flex-col gap-2">
                        {lugares.map((lugar) => (
                            <LugarCard key={lugar.id} lugar={lugar} />
                        ))}
                    </ul>
                </>
            )}
            <Card>
                <CardHeader>
                    <CardTitle>Novo lugar</CardTitle>
                </CardHeader>
                <CardContent>
                    <NameForm
                        action={`/app/ambientes/${ambiente.id}/lugares`}
                        method="post"
                        label="Nome"
                        submitLabel="Criar"
                    />
                </CardContent>
            </Card>
        </AppLayout>
    );
}
