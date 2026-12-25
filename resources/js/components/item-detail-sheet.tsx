import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRightLeft, BatteryCharging, BatteryWarning, MapPin, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from 'cn';

import ColorDot from '@/components/color-dot';
import DeleteItem from '@/components/delete-item';
import ItemMoveSheet from '@/components/item-move-sheet';
import ItemVault from '@/components/item-vault';
import QuantityStepper from '@/components/quantity-stepper';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ESTADOS, type CategoriaView, type Estado, type Filtros, type Item, type LugarView } from '@/types';

interface Props {
    item: Item | null;
    lugares: LugarView[];
    categorias: CategoriaView[];
    onClose: () => void;
    onFilter: (changes: Partial<Filtros>) => void;
}

const ESTADO_DOT: Record<Estado, string> = {
    otimo: 'bg-ok',
    bom: 'bg-ok',
    regular: 'bg-warn',
    ruim: 'bg-alert',
    inutilizavel: 'bg-muted-foreground',
};

function formatDate(value: string | null): string {
    return value
        ? new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : '—';
}

export default function ItemDetailSheet({ item, lugares, categorias, onClose, onFilter }: Props) {
    const { url } = usePage();
    const [qty, setQty] = useState(item?.quantidade ?? 1);
    const [qtyPending, setQtyPending] = useState(false);
    const [batteryPending, setBatteryPending] = useState(false);
    const [moving, setMoving] = useState(false);

    useEffect(() => {
        if (item) {
            setQty(item.quantidade);
        }
    }, [item?.id, item?.quantidade]);

    if (!item) {
        return null;
    }

    const lugar = lugares.find((candidate) => candidate.id === item.lugar_id);
    const organizador = lugar?.organizadores.find((candidate) => candidate.id === item.organizador_id);
    const categoria = categorias.find((candidate) => candidate.id === item.categoria_id);
    const estado = ESTADOS.find((candidate) => candidate.value === item.estado);
    const needsCharge = item.carga_vencida || item.carga_pendente;
    const BatteryIcon = item.carga_vencida ? BatteryWarning : BatteryCharging;
    const editHref = `/app/itens/${item.id}/editar?retornar_para=${encodeURIComponent(url)}`;

    function saveQuantity() {
        if (!item || qtyPending || qty === item.quantidade) {
            return;
        }
        setQtyPending(true);
        router.put(
            `/app/itens/${item.id}/quantidade`,
            {
                quantidade: qty,
                quantidade_original: item.quantidade,
            },
            {
                preserveScroll: true,
                onFinish: () => setQtyPending(false),
            },
        );
    }

    function registerBattery(kind: 'uso' | 'carga') {
        if (!item || batteryPending) {
            return;
        }
        setBatteryPending(true);
        router.post(
            `/app/itens/${item.id}/${kind}`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setBatteryPending(false),
            },
        );
    }

    return (
        <>
            <Sheet open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle className="wrap-anywhere">{item.nome}</SheetTitle>
                        <SheetDescription className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5">
                                <span
                                    aria-hidden="true"
                                    className={cn('size-2 rounded-full', ESTADO_DOT[item.estado])}
                                />
                                {estado?.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.quantidade === 1 ? '1 unidade' : `${item.quantidade} unidades`}</span>
                        </SheetDescription>
                    </SheetHeader>
                    <SheetBody className="flex flex-col gap-5">
                        <ItemVault
                            item={item}
                            onVaultChanged={() => router.reload({ only: ['itens'], preserveUrl: true })}
                        />

                        <div className="flex flex-wrap items-center gap-2">
                            {lugar ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onFilter({ lugar_id: lugar.id, organizador_id: null, sem_lugar: false });
                                        onClose();
                                    }}
                                    className="bg-muted hover:bg-muted/80 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
                                >
                                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                                    <ColorDot cor={lugar.cor} />
                                    {lugar.nome}
                                </button>
                            ) : (
                                <span className="text-muted-foreground text-xs">Sem lugar definido</span>
                            )}
                            {lugar && organizador && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onFilter({
                                            lugar_id: lugar.id,
                                            organizador_id: organizador.id,
                                            sem_lugar: false,
                                        });
                                        onClose();
                                    }}
                                    className="bg-muted hover:bg-muted/80 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
                                >
                                    <ColorDot cor={organizador.cor} />
                                    {organizador.nome}
                                </button>
                            )}
                            {categoria && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onFilter({ categoria_id: categoria.id, sem_categoria: false });
                                        onClose();
                                    }}
                                    className="bg-muted hover:bg-muted/80 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
                                >
                                    <ColorDot cor={categoria.cor} />
                                    {categoria.nome}
                                </button>
                            )}
                        </div>

                        {item.observacoes && (
                            <div className="bg-muted/50 flex flex-col gap-1 rounded-xl border px-3.5 py-3">
                                <span className="text-muted-foreground text-xs font-medium">Observações</span>
                                <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
                                    {item.observacoes}
                                </p>
                            </div>
                        )}

                        <div className="flex flex-col gap-2 rounded-xl border p-3.5">
                            <span className="text-sm font-medium">Ajustar quantidade</span>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <QuantityStepper value={qty} onChange={setQty} disabled={qtyPending} />
                                {qty !== item.quantidade && (
                                    <Button type="button" disabled={qtyPending} onClick={saveQuantity}>
                                        {qtyPending ? 'Salvando…' : 'Aplicar'}
                                    </Button>
                                )}
                            </div>
                        </div>

                        {item.usa_bateria && (
                            <div className="bg-muted flex flex-col gap-3 rounded-xl p-3.5">
                                <div className="flex items-start gap-2">
                                    <BatteryIcon
                                        className={cn(
                                            'mt-0.5 size-4 shrink-0',
                                            item.carga_vencida
                                                ? 'text-alert'
                                                : item.carga_pendente
                                                  ? 'text-warn'
                                                  : 'text-ok',
                                        )}
                                        aria-hidden="true"
                                    />
                                    <div className="flex flex-col gap-0.5 text-sm">
                                        <span className={cn(needsCharge && 'font-medium')}>
                                            {item.carga_vencida
                                                ? `Carga atrasada desde ${formatDate(item.proxima_carga_em)}`
                                                : item.carga_pendente
                                                  ? 'Usado, falta carregar'
                                                  : `Carregar até ${formatDate(item.proxima_carga_em)}`}
                                        </span>
                                        <span className="text-muted-foreground text-xs">
                                            Última carga: {formatDate(item.ultima_carga_em)} · Último uso:{' '}
                                            {formatDate(item.ultimo_uso_em)}
                                        </span>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={batteryPending}
                                        onClick={() => registerBattery('uso')}
                                    >
                                        Usei
                                    </Button>
                                    <Button
                                        type="button"
                                        variant={needsCharge ? 'brand' : 'outline'}
                                        disabled={batteryPending}
                                        onClick={() => registerBattery('carga')}
                                    >
                                        Carreguei
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col gap-2 pt-1">
                            <div className="grid grid-cols-2 gap-2">
                                <Button type="button" variant="outline" size="lg" onClick={() => setMoving(true)}>
                                    <ArrowRightLeft aria-hidden="true" /> Mover
                                </Button>
                                <Button asChild variant="outline" size="lg">
                                    <Link href={editHref}>
                                        <Pencil aria-hidden="true" /> Editar tudo
                                    </Link>
                                </Button>
                            </div>
                            <DeleteItem item={item} onDeleted={onClose} />
                        </div>
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <ItemMoveSheet
                item={item}
                lugaresAtuais={lugares}
                open={moving}
                onOpenChange={setMoving}
                onMoved={onClose}
            />
        </>
    );
}
