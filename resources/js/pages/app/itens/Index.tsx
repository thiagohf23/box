import { Head, Link, router } from '@inertiajs/react';
import {
    BatteryCharging,
    BatteryWarning,
    Camera,
    ChevronLeft,
    ChevronRight,
    Images,
    MapPin,
    Package,
    Paperclip,
    Plus,
    Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { cn } from 'cn';

import ColorDot from '@/components/color-dot';
import InventoryFilters, {
    emptyFilters,
    hasActiveFilters,
    visitInventory,
    type ViewMode,
} from '@/components/inventory-filters';
import ItemDetailSheet from '@/components/item-detail-sheet';
import ItemForm from '@/components/item-form';
import PhotoCapture, { type PhotoCaptureHandle } from '@/components/photo-capture';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import AppLayout from '@/layouts/AppLayout';
import {
    ESTADOS,
    type Ambiente,
    type CategoriaView,
    type Estado,
    type Filtros,
    type Item,
    type LugarView,
} from '@/types';

interface Props {
    ambiente: Ambiente;
    itens: Item[];
    lugares: LugarView[];
    categorias: CategoriaView[];
    total: number;
    restantes: number;
    pagina: number;
    ultima_pagina: number;
    lixeira_count: number;
    alertas_bateria_count: number;
    filtros: Filtros;
}

const VIEW_STORAGE_KEY = 'box:inventory-view';

const ESTADO_DOT: Record<Estado, string> = {
    otimo: 'bg-ok',
    bom: 'bg-ok',
    regular: 'bg-warn',
    ruim: 'bg-alert',
    inutilizavel: 'bg-muted-foreground',
};

function formatDate(value: string | null): string {
    return value ? new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
}

function placeOf(item: Item, lugares: LugarView[], categorias: CategoriaView[]) {
    const lugar = lugares.find((candidate) => candidate.id === item.lugar_id);
    const organizador = lugar?.organizadores.find((candidate) => candidate.id === item.organizador_id);
    const categoria = categorias.find((candidate) => candidate.id === item.categoria_id);

    return {
        where: [lugar?.nome, organizador?.nome].filter(Boolean).join(' › '),
        category: categoria,
    };
}

function BatteryStrip({ item }: { item: Item }) {
    const needsCharge = item.carga_vencida || item.carga_pendente;
    const Icon = item.carga_vencida ? BatteryWarning : BatteryCharging;
    const message = item.carga_vencida
        ? `Carga atrasada desde ${formatDate(item.proxima_carga_em)}`
        : item.carga_pendente
          ? 'Usado, falta carregar'
          : `Carregar até ${formatDate(item.proxima_carga_em)}`;

    const [pending, setPending] = useState(false);

    function register(kind: 'uso' | 'carga') {
        router.post(
            `/app/itens/${item.id}/${kind}`,
            {},
            { preserveScroll: true, onStart: () => setPending(true), onFinish: () => setPending(false) },
        );
    }

    if (!needsCharge) {
        return (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5">
                <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                    <Icon className="text-ok size-3.5 shrink-0" aria-hidden="true" />
                    {message}
                </p>
                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => register('uso')}
                        className="h-7 px-2 text-xs"
                    >
                        Usei
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => register('carga')}
                        className="h-7 px-2 text-xs"
                    >
                        Carreguei
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-muted mt-3 flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm font-medium">
                <Icon
                    className={cn('size-4 shrink-0', item.carga_vencida ? 'text-alert' : 'text-warn')}
                    aria-hidden="true"
                />
                {message}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => register('uso')}>
                    Usei
                </Button>
                <Button type="button" size="sm" variant="brand" disabled={pending} onClick={() => register('carga')}>
                    Carreguei
                </Button>
            </div>
        </div>
    );
}

function ItemRow({
    item,
    lugares,
    categorias,
    onSelect,
}: {
    item: Item;
    lugares: LugarView[];
    categorias: CategoriaView[];
    onSelect: (item: Item) => void;
}) {
    const { where, category } = placeOf(item, lugares, categorias);
    const estado = ESTADOS.find((candidate) => candidate.value === item.estado);
    const thumb = item.foto_miniatura ?? item.foto;

    return (
        <li className="px-4 py-3">
            <div className="flex items-start justify-between gap-3">
                <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="focus-visible:ring-ring/50 -m-1 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left outline-none focus-visible:ring-3"
                >
                    {thumb ? (
                        <img
                            src={thumb}
                            alt=""
                            className="size-12 shrink-0 rounded-lg object-cover"
                            loading="lazy"
                            decoding="async"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-lg"
                        >
                            <Package className="size-5" />
                        </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
                        <span className="truncate text-base font-medium">{item.nome}</span>
                        {(where || category) && (
                            <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
                                {where && <MapPin className="size-3.5 shrink-0" aria-hidden="true" />}
                                {where && <span className="truncate">{where}</span>}
                                {where && category && <span aria-hidden="true">·</span>}
                                {category && (
                                    <span className="flex min-w-0 items-center gap-1">
                                        <ColorDot cor={category.cor} />
                                        <span className="truncate">{category.nome}</span>
                                    </span>
                                )}
                            </span>
                        )}
                    </span>
                </button>
                <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm">
                    <span className="flex items-center gap-1.5">
                        <span aria-hidden="true" className={cn('size-2 rounded-full', ESTADO_DOT[item.estado])} />
                        {estado?.label}
                    </span>
                    <div className="text-muted-foreground flex items-center gap-2 text-xs">
                        {(item.fotos_count ?? 0) > 1 && (
                            <span className="inline-flex items-center gap-0.5" title={`${item.fotos_count} fotos`}>
                                <Images className="size-3" aria-hidden="true" />
                                {item.fotos_count}
                            </span>
                        )}
                        {(item.documentos_count ?? 0) > 0 && (
                            <span
                                className="inline-flex items-center gap-0.5"
                                title={`${item.documentos_count} documento(s) PDF`}
                            >
                                <Paperclip className="size-3" aria-hidden="true" />
                                {item.documentos_count}
                            </span>
                        )}
                        {item.quantidade > 1 && <span className="text-sm">×{item.quantidade}</span>}
                    </div>
                </div>
            </div>
            {item.usa_bateria && <BatteryStrip item={item} />}
        </li>
    );
}

function ItemGridCard({
    item,
    lugares,
    categorias,
    onSelect,
}: {
    item: Item;
    lugares: LugarView[];
    categorias: CategoriaView[];
    onSelect: (item: Item) => void;
}) {
    const { where, category } = placeOf(item, lugares, categorias);
    const thumb = item.foto_miniatura ?? item.foto;
    const needsCharge = item.carga_vencida || item.carga_pendente;

    return (
        <li>
            <button
                type="button"
                onClick={() => onSelect(item)}
                className="bg-card hover:border-ring/50 focus-visible:ring-ring/50 flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-colors outline-none focus-visible:ring-3"
            >
                <div className="bg-muted relative aspect-[4/3] w-full overflow-hidden">
                    {thumb ? (
                        <img
                            src={thumb}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                            decoding="async"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="text-muted-foreground flex h-full w-full items-center justify-center"
                        >
                            <Package className="size-8 opacity-50" />
                        </span>
                    )}
                    {item.quantidade > 1 && (
                        <span className="bg-foreground/80 text-background absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-semibold backdrop-blur">
                            ×{item.quantidade}
                        </span>
                    )}
                    {needsCharge && (
                        <span
                            title={item.carga_vencida ? 'Carga atrasada' : 'Falta carregar'}
                            className={cn(
                                'absolute top-2 left-2 flex size-7 items-center justify-center rounded-full shadow-xs',
                                item.carga_vencida ? 'bg-alert text-white' : 'bg-warn text-white',
                            )}
                        >
                            <BatteryWarning className="size-4" aria-hidden="true" />
                        </span>
                    )}
                    {((item.fotos_count ?? 0) > 1 || (item.documentos_count ?? 0) > 0) && (
                        <div className="absolute right-2 bottom-2 flex items-center gap-1">
                            {(item.fotos_count ?? 0) > 1 && (
                                <span
                                    title={`${item.fotos_count} fotos`}
                                    className="bg-foreground/75 text-background inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium backdrop-blur"
                                >
                                    <Images className="size-3" aria-hidden="true" />
                                    {item.fotos_count}
                                </span>
                            )}
                            {(item.documentos_count ?? 0) > 0 && (
                                <span
                                    title={`${item.documentos_count} documento(s) PDF`}
                                    className="bg-foreground/75 text-background inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium backdrop-blur"
                                >
                                    <Paperclip className="size-3" aria-hidden="true" />
                                    {item.documentos_count}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                    <span className="line-clamp-2 text-sm leading-snug font-medium">{item.nome}</span>
                    {(where || category) && (
                        <span className="text-muted-foreground mt-auto flex min-w-0 items-center gap-1 pt-1 text-xs">
                            {category && <ColorDot cor={category.cor} />}
                            <span className="truncate">{where || category?.nome}</span>
                        </span>
                    )}
                </div>
            </button>
        </li>
    );
}

export default function Index({
    ambiente,
    itens,
    lugares,
    categorias,
    total,
    pagina,
    ultima_pagina,
    lixeira_count,
    alertas_bateria_count,
    filtros,
}: Props) {
    const [adding, setAdding] = useState(false);
    const [draftNome, setDraftNome] = useState('');
    const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
    const [viewMode, setViewMode] = useState<ViewMode>(() => {
        if (typeof window === 'undefined') return 'list';
        return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'grid' ? 'grid' : 'list';
    });
    const photoCapture = useRef<PhotoCaptureHandle>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const [foto, setFoto] = useState<File | null>(null);
    const filtered = hasActiveFilters(filtros);

    const selectedItem =
        selectedItemId !== null ? (itens.find((candidate) => candidate.id === selectedItemId) ?? null) : null;

    function changeViewMode(mode: ViewMode) {
        setViewMode(mode);
        try {
            window.localStorage.setItem(VIEW_STORAGE_KEY, mode);
        } catch {
            // ignore storage quota errors
        }
    }

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.metaKey || event.ctrlKey || event.altKey) {
                return;
            }
            const target = event.target as HTMLElement | null;
            const inField =
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable);

            if (event.key === '/' && !inField) {
                event.preventDefault();
                searchInputRef.current?.focus();
            } else if (event.key.toLowerCase() === 'n' && !inField && !adding && selectedItemId === null) {
                event.preventDefault();
                setDraftNome('');
                setFoto(null);
                setAdding(true);
            } else if (event.key === 'Escape' && document.activeElement === searchInputRef.current && filtros.q) {
                visitInventory(ambiente.id, filtros, { q: '' });
            }
        }

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [adding, selectedItemId, ambiente.id, filtros]);

    function openAddForm(prefillName = '') {
        setDraftNome(prefillName);
        setFoto(null);
        setAdding(true);
    }

    function openQuickCamera({ currentTarget }: MouseEvent<HTMLButtonElement>) {
        setDraftNome('');
        setFoto(null);
        photoCapture.current?.openCamera(() => currentTarget);
    }

    function closeAdding() {
        setAdding(false);
        setFoto(null);
        setDraftNome('');
    }

    return (
        <AppLayout
            title="Inventário"
            ambiente={ambiente}
            hasFab={total > 0}
            headerAction={
                <Button type="button" variant="brand" onClick={() => openAddForm()} className="hidden lg:inline-flex">
                    <Plus aria-hidden="true" /> Novo item
                </Button>
            }
        >
            <Head title={`Inventário · ${ambiente.nome}`} />

            {alertas_bateria_count > 0 && filtros.bateria !== 'precisa_carregar' && (
                <button
                    type="button"
                    onClick={() => visitInventory(ambiente.id, filtros, { bateria: 'precisa_carregar' })}
                    className="border-alert/30 bg-alert/10 hover:bg-alert/15 text-foreground focus-visible:ring-ring/50 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3"
                >
                    <span className="flex items-center gap-2 font-medium">
                        <BatteryWarning className="text-alert size-4 shrink-0" aria-hidden="true" />
                        {alertas_bateria_count === 1
                            ? '1 item precisa de carga'
                            : `${alertas_bateria_count} itens precisam de carga`}
                    </span>
                    <span className="text-alert shrink-0 text-xs font-semibold">Ver agora</span>
                </button>
            )}

            {(total > 0 || filtered) && (
                <InventoryFilters
                    ambienteId={ambiente.id}
                    filtros={filtros}
                    lugares={lugares}
                    categorias={categorias}
                    total={total}
                    alertasBateriaCount={alertas_bateria_count}
                    viewMode={viewMode}
                    onViewModeChange={changeViewMode}
                    searchInputRef={searchInputRef}
                />
            )}

            <div className="-mb-2 flex items-center justify-between gap-2">
                {total === 0 ? (
                    <p className="text-lg font-medium">{filtered ? 'Nenhum item encontrado' : 'Inventário vazio'}</p>
                ) : (
                    <p role="status" className="text-muted-foreground text-sm">
                        {total === 1 ? '1 item' : `${total} itens`}
                        {ultima_pagina > 1 && ` · página ${pagina} de ${ultima_pagina}`}
                    </p>
                )}
                <Button asChild variant="ghost" className="min-h-11 gap-1.5 lg:hidden">
                    <Link href={`/app/ambientes/${ambiente.id}/lixeira`}>
                        <Trash2 aria-hidden="true" />
                        Lixeira
                        {lixeira_count > 0 && (
                            <span className="bg-muted text-foreground rounded-full px-1.5 py-0.5 text-xs font-semibold">
                                {lixeira_count}
                            </span>
                        )}
                    </Link>
                </Button>
            </div>

            {total === 0 ? (
                <div className="flex flex-col items-start gap-3 pb-6">
                    <p className="text-muted-foreground text-sm">
                        {filtered
                            ? 'Tente outra busca, limpe os filtros ou cadastre esse item agora.'
                            : 'Cadastre o primeiro item para saber onde ele está.'}
                    </p>
                    {filtered ? (
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                onClick={() => visitInventory(ambiente.id, filtros, emptyFilters())}
                            >
                                Limpar filtros
                            </Button>
                            {filtros.q && (
                                <Button type="button" variant="brand" size="lg" onClick={() => openAddForm(filtros.q)}>
                                    <Plus aria-hidden="true" /> Adicionar &ldquo;{filtros.q}&rdquo;
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="brand" size="lg" onClick={() => openAddForm()}>
                                <Plus aria-hidden="true" /> Adicionar primeiro item
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                onClick={openQuickCamera}
                                className="lg:hidden"
                            >
                                <Camera aria-hidden="true" /> Tirar foto primeiro
                            </Button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {viewMode === 'list' ? (
                        <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                            {itens.map((item) => (
                                <ItemRow
                                    key={item.id}
                                    item={item}
                                    lugares={lugares}
                                    categorias={categorias}
                                    onSelect={(chosen) => setSelectedItemId(chosen.id)}
                                />
                            ))}
                        </ul>
                    ) : (
                        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                            {itens.map((item) => (
                                <ItemGridCard
                                    key={item.id}
                                    item={item}
                                    lugares={lugares}
                                    categorias={categorias}
                                    onSelect={(chosen) => setSelectedItemId(chosen.id)}
                                />
                            ))}
                        </ul>
                    )}

                    {ultima_pagina > 1 && (
                        <nav
                            aria-label="Paginação do inventário"
                            className="flex items-center justify-between gap-2 pt-2"
                        >
                            <Button
                                type="button"
                                variant="outline"
                                disabled={pagina <= 1}
                                onClick={() => visitInventory(ambiente.id, filtros, { pagina: pagina - 1 })}
                            >
                                <ChevronLeft aria-hidden="true" /> Anterior
                            </Button>
                            <span className="text-muted-foreground text-sm">
                                Página {pagina} de {ultima_pagina}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={pagina >= ultima_pagina}
                                onClick={() => visitInventory(ambiente.id, filtros, { pagina: pagina + 1 })}
                            >
                                Próxima <ChevronRight aria-hidden="true" />
                            </Button>
                        </nav>
                    )}
                </>
            )}

            {total > 0 && (
                <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
                    <div className="mx-auto flex w-full max-w-3xl items-center justify-end gap-2 px-4 sm:px-6">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon-lg"
                            aria-label="Câmera rápida"
                            onClick={openQuickCamera}
                            className="pointer-events-auto rounded-full shadow-lg"
                        >
                            <Camera aria-hidden="true" />
                        </Button>
                        <Button
                            type="button"
                            variant="brand"
                            size="lg"
                            onClick={() => openAddForm()}
                            className="pointer-events-auto rounded-full px-5 shadow-lg"
                        >
                            <Plus aria-hidden="true" /> Novo item
                        </Button>
                    </div>
                </div>
            )}

            <PhotoCapture
                ref={photoCapture}
                restoreFocusOnSave={false}
                onSave={(file) => {
                    setFoto(file);
                    setAdding(true);
                }}
                onSkip={() => setAdding(true)}
            />

            <Sheet
                open={adding}
                onOpenChange={(open) => {
                    setAdding(open);
                    if (!open) {
                        setFoto(null);
                        setDraftNome('');
                    }
                }}
            >
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Novo item</SheetTitle>
                        <SheetDescription>
                            Só o nome é obrigatório. O resto você completa quando quiser.
                        </SheetDescription>
                    </SheetHeader>
                    <SheetBody>
                        <ItemForm
                            ambienteId={ambiente.id}
                            action={`/app/ambientes/${ambiente.id}/itens`}
                            method="post"
                            defaultNome={draftNome}
                            fotoInicial={foto}
                            lugares={lugares}
                            categorias={categorias}
                            submitLabel="Salvar item"
                            allowSaveAndAddAnother
                            onSuccess={closeAdding}
                        />
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <ItemDetailSheet
                item={selectedItem}
                lugares={lugares}
                categorias={categorias}
                onClose={() => setSelectedItemId(null)}
                onFilter={(changes) => visitInventory(ambiente.id, filtros, changes)}
            />
        </AppLayout>
    );
}
