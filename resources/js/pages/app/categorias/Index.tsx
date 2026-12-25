import { Form, Head, Link, router } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import ConfirmSheet from '@/components/confirm-sheet';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, CategoriaView } from '@/types';

interface Props {
    ambiente: Ambiente;
    categorias: CategoriaView[];
}

type SheetState = { kind: 'new' } | { kind: 'edit'; categoria: CategoriaView } | null;

function plural(count: number, one: string, many: string): string {
    return `${count} ${count === 1 ? one : many}`;
}

export default function Index({ ambiente, categorias }: Props) {
    const [sheet, setSheet] = useState<SheetState>(null);
    const [toDelete, setToDelete] = useState<CategoriaView | null>(null);
    const [deleting, setDeleting] = useState(false);

    function executeDelete() {
        if (!toDelete || deleting) {
            return;
        }
        setDeleting(true);
        router.delete(`/app/categorias/${toDelete.id}`, {
            preserveScroll: true,
            onSuccess: () => setToDelete(null),
            onFinish: () => setDeleting(false),
        });
    }

    return (
        <AppLayout
            title="Categorias"
            description="Agrupe itens por tipo para filtrar rapidamente no inventário."
            ambiente={ambiente}
            headerAction={
                <Button type="button" variant="brand" onClick={() => setSheet({ kind: 'new' })}>
                    <Plus aria-hidden="true" /> Nova categoria
                </Button>
            }
        >
            <Head title={`Categorias · ${ambiente.nome}`} />

            {categorias.length === 0 ? (
                <div className="bg-card flex flex-col items-start gap-3 rounded-2xl border p-5">
                    <p className="text-base font-medium">Nenhuma categoria cadastrada</p>
                    <p className="text-muted-foreground text-sm">
                        Crie categorias como Ferramentas, Cabos, Documentos ou Camping.
                    </p>
                    <Button type="button" variant="brand" onClick={() => setSheet({ kind: 'new' })}>
                        <Plus aria-hidden="true" /> Criar primeira categoria
                    </Button>
                </div>
            ) : (
                <>
                    <p className="text-muted-foreground text-sm">
                        {plural(categorias.length, 'categoria', 'categorias')}
                    </p>
                    <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                        {categorias.map((categoria) => (
                            <li key={categoria.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <ColorDot cor={categoria.cor} />
                                    <span className="truncate font-medium">{categoria.nome}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                    <Link
                                        href={`/app/ambientes/${ambiente.id}/itens?categoria_id=${categoria.id}`}
                                        className="bg-muted hover:bg-muted/80 focus-visible:ring-ring/50 rounded-full px-2.5 py-1 text-xs font-medium outline-none focus-visible:ring-3"
                                    >
                                        {plural(categoria.itens_count, 'item', 'itens')}
                                    </Link>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Editar categoria ${categoria.nome}`}
                                        onClick={() => setSheet({ kind: 'edit', categoria })}
                                    >
                                        <Pencil className="size-4" aria-hidden="true" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Excluir categoria ${categoria.nome}`}
                                        className="text-muted-foreground hover:text-destructive"
                                        onClick={() => setToDelete(categoria)}
                                    >
                                        <Trash2 className="size-4" aria-hidden="true" />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <Sheet open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
                <SheetContent>
                    {sheet?.kind === 'new' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Nova categoria</SheetTitle>
                                <SheetDescription>Ex.: Ferramentas, Eletrônicos, Camping.</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    action={`/app/ambientes/${ambiente.id}/categorias`}
                                    method="post"
                                    resetOnSuccess
                                    onSuccess={() => setSheet(null)}
                                    className="flex flex-col gap-4"
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <Field
                                                label="Nome"
                                                name="nome"
                                                error={errors.nome}
                                                maxLength={60}
                                                autoFocus
                                                required
                                            />
                                            <ColorField name="cor" error={errors.cor} />
                                            <Button type="submit" size="lg" variant="brand" disabled={processing}>
                                                {processing ? 'Criando…' : 'Criar categoria'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </SheetBody>
                        </>
                    )}

                    {sheet?.kind === 'edit' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Editar categoria</SheetTitle>
                                <SheetDescription>{sheet.categoria.nome}</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    key={sheet.categoria.id}
                                    action={`/app/categorias/${sheet.categoria.id}`}
                                    method="put"
                                    onSuccess={() => setSheet(null)}
                                    className="flex flex-col gap-4"
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <Field
                                                label="Nome"
                                                name="nome"
                                                defaultValue={sheet.categoria.nome}
                                                error={errors.nome}
                                                maxLength={60}
                                                autoFocus
                                                required
                                            />
                                            <ColorField
                                                key={`${sheet.categoria.id}-${sheet.categoria.cor ?? ''}`}
                                                name="cor"
                                                defaultValue={sheet.categoria.cor}
                                                error={errors.cor}
                                            />
                                            <Button type="submit" size="lg" disabled={processing}>
                                                {processing ? 'Salvando…' : 'Salvar alterações'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </SheetBody>
                        </>
                    )}
                </SheetContent>
            </Sheet>

            <ConfirmSheet
                open={toDelete !== null}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={toDelete ? `Excluir "${toDelete.nome}"?` : ''}
                description={
                    toDelete && toDelete.itens_count > 0
                        ? `${plural(toDelete.itens_count, 'item ficará', 'itens ficarão')} sem categoria (nenhum item é apagado).`
                        : 'Nenhum item será apagado.'
                }
                confirmLabel="Excluir"
                pending={deleting}
                onConfirm={executeDelete}
            />
        </AppLayout>
    );
}
