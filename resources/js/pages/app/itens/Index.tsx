import { Head, Link, router, usePage } from '@inertiajs/react';
import { BatteryCharging, BatteryWarning, ImagePlus, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type MouseEvent } from 'react';

import ColorDot from '@/components/color-dot';
import InventoryFilters, { hasActiveFilters, visitInventory } from '@/components/inventory-filters';
import ItemForm from '@/components/item-form';
import PhotoCapture, { type PhotoCaptureHandle } from '@/components/photo-capture';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import AppLayout from '@/layouts/AppLayout';
import { cn } from 'cn';
import {
    ESTADOS,
    type Ambiente,
    type CategoriaView,
    type Estado,
    type Filtros,
    type Item,
    type LugarView,
    type SharedProps,
} from '@/types';

interface Props {
    ambiente: Ambiente;
    itens: Item[];
    lugares: LugarView[];
    categorias: CategoriaView[];
    total: number;
    restantes: number;
    filtros: Filtros;
}

const PAGE_SIZE = 50;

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

    return (
        <div className="bg-muted mt-3 flex flex-col gap-2 rounded-xl p-3">
            <p className={cn('flex items-center gap-2 text-sm', needsCharge ? 'font-medium' : 'text-muted-foreground')}>
                <Icon
                    className={cn(
                        'size-4 shrink-0',
                        item.carga_vencida ? 'text-alert' : item.carga_pendente ? 'text-warn' : 'text-ok',
                    )}
                    aria-hidden="true"
                />
                {message}
            </p>
            <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" disabled={pending} onClick={() => register('uso')}>
                    Usei
                </Button>
                <Button
                    variant={needsCharge ? 'brand' : 'outline'}
                    disabled={pending}
                    onClick={() => register('carga')}
                >
                    Carreguei
                </Button>
            </div>
        </div>
    );
}

function ItemRow({ item, lugares, categorias }: { item: Item; lugares: LugarView[]; categorias: CategoriaView[] }) {
    const { where, category } = placeOf(item, lugares, categorias);
    const estado = ESTADOS.find((candidate) => candidate.value === item.estado);

    return (
        <li className="px-4 py-3">
            <div className="flex items-start justify-between gap-3">
                <Link
                    href={`/app/itens/${item.id}/editar`}
                    className="focus-visible:ring-ring/50 -m-1 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg p-1 outline-none focus-visible:ring-3"
                >
                    {item.foto ? (
                        <img
                            src={item.foto}
                            alt=""
                            className="size-12 shrink-0 rounded-lg object-cover"
                            loading="lazy"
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
                </Link>
                <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm">
                    <span className="flex items-center gap-1.5">
                        <span aria-hidden="true" className={cn('size-2 rounded-full', ESTADO_DOT[item.estado])} />
                        {estado?.label}
                    </span>
                    {item.quantidade > 1 && <span className="text-muted-foreground">×{item.quantidade}</span>}
                </div>
            </div>
            {item.usa_bateria && <BatteryStrip item={item} />}
        </li>
    );
}

export default function Index({ ambiente, itens, lugares, categorias, total, restantes, filtros }: Props) {
    const { status } = usePage<SharedProps>().props;
    const [adding, setAdding] = useState(false);
    const photoCapture = useRef<PhotoCaptureHandle>(null);
    const [foto, setFoto] = useState<File | null>(null);
    const filtered = hasActiveFilters(filtros);

    function startAdding({ currentTarget }: MouseEvent<HTMLButtonElement>) {
        setFoto(null);
        photoCapture.current?.openCamera(() => currentTarget);
    }

    function chooseFromGallery({ currentTarget }: MouseEvent<HTMLButtonElement>) {
        photoCapture.current?.chooseFromGallery(() => currentTarget);
    }

    function closeAdding() {
        setAdding(false);
        setFoto(null);
    }

    return (
        <AppLayout title="Inventário" ambiente={ambiente}>
            <Head title={`Inventário · ${ambiente.nome}`} />
            {status && (
                <p
                    role="status"
                    className="bg-ok/10 text-foreground rounded-lg px-3 py-2 text-sm font-medium wrap-anywhere"
                >
                    {status}
                </p>
            )}
            {(total > 0 || filtered) && (
                <InventoryFilters
                    ambienteId={ambiente.id}
                    filtros={filtros}
                    lugares={lugares}
                    categorias={categorias}
                    total={total}
                />
            )}
            <div className="-mb-2 flex items-center justify-between gap-2">
                {total === 0 ? (
                    <p className="text-lg font-medium">{filtered ? 'Nenhum item encontrado' : 'Inventário vazio'}</p>
                ) : (
                    <p role="status" className="text-muted-foreground text-sm">
                        {total === 1 ? '1 item' : `${total} itens`}
                    </p>
                )}
                <Button asChild variant="ghost" className="min-h-11">
                    <Link href={`/app/ambientes/${ambiente.id}/lixeira`}>
                        <Trash2 aria-hidden="true" /> Lixeira
                    </Link>
                </Button>
            </div>
            {total === 0 ? (
                <div className="flex flex-col items-start gap-3 pb-6">
                    <p className="text-muted-foreground text-sm">
                        {filtered
                            ? 'Tente outra busca ou limpe os filtros.'
                            : 'Cadastre o primeiro item para saber onde ele está.'}
                    </p>
                    {!filtered && (
                        <div className="flex flex-wrap gap-2">
                            <Button variant="brand" size="lg" onClick={startAdding}>
                                <Plus aria-hidden="true" /> Adicionar primeiro item
                            </Button>
                            <Button variant="outline" size="lg" onClick={chooseFromGallery}>
                                <ImagePlus aria-hidden="true" /> Escolher da galeria
                            </Button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                        {itens.map((item) => (
                            <ItemRow key={item.id} item={item} lugares={lugares} categorias={categorias} />
                        ))}
                    </ul>
                    {restantes > 0 && (
                        <Button
                            variant="outline"
                            size="lg"
                            onClick={() =>
                                visitInventory(ambiente.id, filtros, {
                                    limite: Math.max(filtros.limite, itens.length) + PAGE_SIZE,
                                })
                            }
                        >
                            Mostrar mais ({restantes} restantes)
                        </Button>
                    )}
                </>
            )}
            {total > 0 && (
                <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30">
                    <div className="mx-auto flex w-full max-w-xl items-center justify-end gap-2 px-4 sm:px-6">
                        <Button
                            variant="outline"
                            size="icon-lg"
                            aria-label="Adicionar da galeria"
                            onClick={chooseFromGallery}
                            className="pointer-events-auto rounded-full shadow-lg md:size-11"
                        >
                            <ImagePlus aria-hidden="true" />
                        </Button>
                        <Button
                            variant="brand"
                            size="lg"
                            onClick={startAdding}
                            className="pointer-events-auto rounded-full px-5 shadow-lg"
                        >
                            <Plus aria-hidden="true" /> Adicionar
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
                    }
                }}
            >
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Novo item</SheetTitle>
                        <SheetDescription>Preencha os dados do item.</SheetDescription>
                    </SheetHeader>
                    <SheetBody>
                        <ItemForm
                            action={`/app/ambientes/${ambiente.id}/itens`}
                            method="post"
                            fotoInicial={foto}
                            lugares={lugares}
                            categorias={categorias}
                            submitLabel="Salvar item"
                            onSuccess={closeAdding}
                        />
                    </SheetBody>
                </SheetContent>
            </Sheet>
        </AppLayout>
    );
}
