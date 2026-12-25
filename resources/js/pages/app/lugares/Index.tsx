import { Form, Head, Link, router } from '@inertiajs/react';
import { ArrowRightLeft, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';

import ColorDot from '@/components/color-dot';
import ColorField from '@/components/color-field';
import ConfirmSheet from '@/components/confirm-sheet';
import Field from '@/components/field';
import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, LugarView, OrganizadorView } from '@/types';

interface Props {
    ambiente: Ambiente;
    lugares: LugarView[];
}

type SheetState =
    | { kind: 'new-lugar' }
    | { kind: 'edit-lugar'; lugar: LugarView }
    | { kind: 'new-org'; lugar: LugarView }
    | { kind: 'edit-org'; lugar: LugarView; organizador: OrganizadorView }
    | { kind: 'move-org'; lugar: LugarView; organizador: OrganizadorView }
    | null;

type ConfirmState = {
    title: string;
    description: string;
    url: string;
} | null;

function plural(count: number, one: string, many: string): string {
    return `${count} ${count === 1 ? one : many}`;
}

export default function Index({ ambiente, lugares }: Props) {
    const [expanded, setExpanded] = useState<Record<number, boolean>>({});
    const [sheet, setSheet] = useState<SheetState>(null);
    const [confirm, setConfirm] = useState<ConfirmState>(null);
    const [deleting, setDeleting] = useState(false);
    const [moveTargetId, setMoveTargetId] = useState('');
    const [moving, setMoving] = useState(false);

    function toggleExpand(id: number) {
        setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
    }

    function openMoveOrg(lugar: LugarView, organizador: OrganizadorView) {
        const firstOther = lugares.find((candidate) => candidate.id !== lugar.id);
        setMoveTargetId(firstOther ? String(firstOther.id) : '');
        setSheet({ kind: 'move-org', lugar, organizador });
    }

    function submitMoveOrg() {
        if (!sheet || sheet.kind !== 'move-org' || !moveTargetId || moving) {
            return;
        }
        setMoving(true);
        router.post(
            `/app/organizadores/${sheet.organizador.id}/movimentacao`,
            { lugar_destino_id: Number(moveTargetId) },
            {
                preserveScroll: true,
                onSuccess: () => setSheet(null),
                onFinish: () => setMoving(false),
            },
        );
    }

    function executeDelete() {
        if (!confirm || deleting) {
            return;
        }
        setDeleting(true);
        router.delete(confirm.url, {
            preserveScroll: true,
            onSuccess: () => setConfirm(null),
            onFinish: () => setDeleting(false),
        });
    }

    return (
        <AppLayout
            title="Lugares"
            description="Organize cômodos, armários e as caixas ou gavetas dentro deles."
            ambiente={ambiente}
            headerAction={
                <Button type="button" variant="brand" onClick={() => setSheet({ kind: 'new-lugar' })}>
                    <Plus aria-hidden="true" /> Novo lugar
                </Button>
            }
        >
            <Head title={`Lugares · ${ambiente.nome}`} />

            {lugares.length === 0 ? (
                <div className="bg-card flex flex-col items-start gap-3 rounded-2xl border p-5">
                    <p className="text-base font-medium">Nenhum lugar cadastrado</p>
                    <p className="text-muted-foreground text-sm">
                        Comece criando os espaços principais (ex.: Garagem, Escritório, Armário da sala).
                    </p>
                    <Button type="button" variant="brand" onClick={() => setSheet({ kind: 'new-lugar' })}>
                        <Plus aria-hidden="true" /> Criar primeiro lugar
                    </Button>
                </div>
            ) : (
                <>
                    <p className="text-muted-foreground text-sm">{plural(lugares.length, 'lugar', 'lugares')}</p>
                    <ul className="flex flex-col gap-3">
                        {lugares.map((lugar) => {
                            const isOpen = Boolean(expanded[lugar.id]);
                            const lugarWarning = [
                                lugar.organizadores.length > 0
                                    ? `Os ${plural(lugar.organizadores.length, 'organizador', 'organizadores')} também serão removidos.`
                                    : '',
                                lugar.itens_count > 0
                                    ? `${plural(lugar.itens_count, 'item ficará', 'itens ficarão')} sem lugar (nenhum item é apagado).`
                                    : 'Nenhum item será apagado.',
                            ]
                                .filter(Boolean)
                                .join(' ');

                            return (
                                <li key={lugar.id} className="bg-card overflow-hidden rounded-2xl border">
                                    <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
                                        <button
                                            type="button"
                                            aria-expanded={isOpen}
                                            onClick={() => toggleExpand(lugar.id)}
                                            className="focus-visible:ring-ring/50 flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 text-left outline-none focus-visible:ring-3"
                                        >
                                            <ChevronDown
                                                className={cn(
                                                    'text-muted-foreground size-4 shrink-0 transition-transform duration-150',
                                                    isOpen && 'rotate-180',
                                                )}
                                                aria-hidden="true"
                                            />
                                            <ColorDot cor={lugar.cor} />
                                            <span className="flex min-w-0 flex-col">
                                                <span className="truncate font-medium">{lugar.nome}</span>
                                                <span className="text-muted-foreground text-xs">
                                                    {plural(lugar.organizadores.length, 'organizador', 'organizadores')}
                                                </span>
                                            </span>
                                        </button>

                                        <Link
                                            href={`/app/ambientes/${ambiente.id}/itens?lugar_id=${lugar.id}`}
                                            className="bg-muted hover:bg-muted/80 focus-visible:ring-ring/50 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium outline-none focus-visible:ring-3"
                                        >
                                            {plural(lugar.itens_count, 'item', 'itens')}
                                        </Link>

                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Editar lugar ${lugar.nome}`}
                                            onClick={() => setSheet({ kind: 'edit-lugar', lugar })}
                                        >
                                            <Pencil className="size-4" aria-hidden="true" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={`Excluir lugar ${lugar.nome}`}
                                            className="text-muted-foreground hover:text-destructive"
                                            onClick={() =>
                                                setConfirm({
                                                    title: `Excluir "${lugar.nome}"?`,
                                                    description: lugarWarning,
                                                    url: `/app/lugares/${lugar.id}`,
                                                })
                                            }
                                        >
                                            <Trash2 className="size-4" aria-hidden="true" />
                                        </Button>
                                    </div>

                                    {isOpen && (
                                        <div className="bg-muted/25 flex flex-col gap-3 border-t px-4 py-3.5">
                                            {lugar.organizadores.length === 0 ? (
                                                <p className="text-muted-foreground text-sm">
                                                    Nenhum organizador neste lugar ainda.
                                                </p>
                                            ) : (
                                                <ul className="bg-card divide-y overflow-hidden rounded-xl border">
                                                    {lugar.organizadores.map((org) => (
                                                        <li
                                                            key={org.id}
                                                            className="flex items-center justify-between gap-2 px-3 py-2"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2">
                                                                <ColorDot cor={org.cor} />
                                                                <span className="truncate text-sm font-medium">
                                                                    {org.nome}
                                                                </span>
                                                            </div>
                                                            <div className="flex shrink-0 items-center gap-1">
                                                                <Link
                                                                    href={`/app/ambientes/${ambiente.id}/itens?lugar_id=${lugar.id}&organizador_id=${org.id}`}
                                                                    className="bg-muted hover:bg-muted/80 rounded-full px-2.5 py-1 text-xs font-medium"
                                                                >
                                                                    {plural(org.itens_count, 'item', 'itens')}
                                                                </Link>
                                                                {lugares.length >= 2 && (
                                                                    <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon-sm"
                                                                        aria-label={`Mover ${org.nome} para outro lugar`}
                                                                        title="Mover caixa para outro lugar"
                                                                        onClick={() => openMoveOrg(lugar, org)}
                                                                    >
                                                                        <ArrowRightLeft
                                                                            className="size-3.5"
                                                                            aria-hidden="true"
                                                                        />
                                                                    </Button>
                                                                )}
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    aria-label={`Editar organizador ${org.nome}`}
                                                                    onClick={() =>
                                                                        setSheet({
                                                                            kind: 'edit-org',
                                                                            lugar,
                                                                            organizador: org,
                                                                        })
                                                                    }
                                                                >
                                                                    <Pencil className="size-3.5" aria-hidden="true" />
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon-sm"
                                                                    aria-label={`Excluir organizador ${org.nome}`}
                                                                    className="text-muted-foreground hover:text-destructive"
                                                                    onClick={() =>
                                                                        setConfirm({
                                                                            title: `Excluir "${org.nome}"?`,
                                                                            description:
                                                                                org.itens_count > 0
                                                                                    ? `${plural(org.itens_count, 'item ficará', 'itens ficarão')} sem organizador (mantendo o lugar).`
                                                                                    : 'Nenhum item será apagado.',
                                                                            url: `/app/organizadores/${org.id}`,
                                                                        })
                                                                    }
                                                                >
                                                                    <Trash2 className="size-3.5" aria-hidden="true" />
                                                                </Button>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="self-start"
                                                onClick={() => setSheet({ kind: 'new-org', lugar })}
                                            >
                                                <Plus className="size-3.5" aria-hidden="true" /> Novo organizador
                                            </Button>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}

            <Sheet open={sheet !== null} onOpenChange={(open) => !open && setSheet(null)}>
                <SheetContent>
                    {sheet?.kind === 'new-lugar' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Novo lugar</SheetTitle>
                                <SheetDescription>Ex.: Garagem, Armário do corredor, Escritório.</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    action={`/app/ambientes/${ambiente.id}/lugares`}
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
                                                {processing ? 'Criando…' : 'Criar lugar'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </SheetBody>
                        </>
                    )}

                    {sheet?.kind === 'edit-lugar' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Editar lugar</SheetTitle>
                                <SheetDescription>{sheet.lugar.nome}</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    key={sheet.lugar.id}
                                    action={`/app/lugares/${sheet.lugar.id}`}
                                    method="put"
                                    onSuccess={() => setSheet(null)}
                                    className="flex flex-col gap-4"
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <Field
                                                label="Nome"
                                                name="nome"
                                                defaultValue={sheet.lugar.nome}
                                                error={errors.nome}
                                                maxLength={60}
                                                autoFocus
                                                required
                                            />
                                            <ColorField
                                                key={`${sheet.lugar.id}-${sheet.lugar.cor ?? ''}`}
                                                name="cor"
                                                defaultValue={sheet.lugar.cor}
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

                    {sheet?.kind === 'new-org' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Novo organizador</SheetTitle>
                                <SheetDescription>Dentro de {sheet.lugar.nome}</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    action={`/app/lugares/${sheet.lugar.id}/organizadores`}
                                    method="post"
                                    resetOnSuccess
                                    onSuccess={() => {
                                        setExpanded((prev) => ({ ...prev, [sheet.lugar.id]: true }));
                                        setSheet(null);
                                    }}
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
                                                placeholder="Ex.: Caixa Azul, Gaveta 2…"
                                                required
                                            />
                                            <ColorField name="cor" error={errors.cor} />
                                            <Button type="submit" size="lg" variant="brand" disabled={processing}>
                                                {processing ? 'Adicionando…' : 'Adicionar organizador'}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </SheetBody>
                        </>
                    )}

                    {sheet?.kind === 'edit-org' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Editar organizador</SheetTitle>
                                <SheetDescription>Em {sheet.lugar.nome}</SheetDescription>
                            </SheetHeader>
                            <SheetBody>
                                <Form
                                    key={sheet.organizador.id}
                                    action={`/app/organizadores/${sheet.organizador.id}`}
                                    method="put"
                                    onSuccess={() => setSheet(null)}
                                    className="flex flex-col gap-4"
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <Field
                                                label="Nome"
                                                name="nome"
                                                defaultValue={sheet.organizador.nome}
                                                error={errors.nome}
                                                maxLength={60}
                                                autoFocus
                                                required
                                            />
                                            <ColorField
                                                key={`${sheet.organizador.id}-${sheet.organizador.cor ?? ''}`}
                                                name="cor"
                                                defaultValue={sheet.organizador.cor}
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

                    {sheet?.kind === 'move-org' && (
                        <>
                            <SheetHeader>
                                <SheetTitle>Mover organizador</SheetTitle>
                                <SheetDescription>
                                    Mover &ldquo;{sheet.organizador.nome}&rdquo; e todos os seus itens para outro lugar.
                                </SheetDescription>
                            </SheetHeader>
                            <SheetBody className="flex flex-col gap-4">
                                <SelectField
                                    label="Lugar de destino"
                                    name="lugar_destino_id"
                                    value={moveTargetId}
                                    onChange={(event) => setMoveTargetId(event.target.value)}
                                    options={lugares
                                        .filter((candidate) => candidate.id !== sheet.lugar.id)
                                        .map((candidate) => ({ value: candidate.id, label: candidate.nome }))}
                                />
                                <Button
                                    type="button"
                                    size="lg"
                                    variant="brand"
                                    disabled={moving || !moveTargetId}
                                    onClick={submitMoveOrg}
                                >
                                    {moving ? 'Movendo…' : 'Mover caixa e itens'}
                                </Button>
                            </SheetBody>
                        </>
                    )}
                </SheetContent>
            </Sheet>

            <ConfirmSheet
                open={confirm !== null}
                onOpenChange={(open) => !open && setConfirm(null)}
                title={confirm?.title ?? ''}
                description={confirm?.description}
                confirmLabel="Excluir"
                pending={deleting}
                onConfirm={executeDelete}
            />
        </AppLayout>
    );
}
