import { Head, Link, router, usePage } from '@inertiajs/react';
import { BatteryCharging, BatteryWarning } from 'lucide-react';

import InventoryFilters, { hasActiveFilters, visitInventory } from '@/components/inventory-filters';
import ItemForm from '@/components/item-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import {
    ESTADOS,
    type Ambiente,
    type CategoriaView,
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

function formatDate(value: string | null): string {
    return value ? new Date(value).toLocaleDateString('pt-BR') : '';
}

const PAGE_SIZE = 50;

function placeOf(item: Item, lugares: LugarView[], categorias: CategoriaView[]): string | null {
    const lugar = lugares.find((candidate) => candidate.id === item.lugar_id);
    const organizador = lugar?.organizadores.find((candidate) => candidate.id === item.organizador_id);
    const categoria = categorias.find((candidate) => candidate.id === item.categoria_id);
    const where = [lugar?.nome, organizador?.nome].filter(Boolean).join(' › ');

    return [where, categoria?.nome].filter(Boolean).join(' · ') || null;
}

export default function Index({ ambiente, itens, lugares, categorias, total, restantes, filtros }: Props) {
    const { status } = usePage<SharedProps>().props;

    return (
        <AppLayout title="Inventário" description={ambiente.nome}>
            <Head title={`Inventário · ${ambiente.nome}`} />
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
            {(total > 0 || hasActiveFilters(filtros)) && (
                <InventoryFilters
                    ambienteId={ambiente.id}
                    filtros={filtros}
                    lugares={lugares}
                    categorias={categorias}
                />
            )}
            {total === 0 ? (
                <p className="text-muted-foreground text-sm">
                    {hasActiveFilters(filtros)
                        ? 'Nenhum item encontrado.'
                        : 'Inventário vazio. Adicione o primeiro item abaixo.'}
                </p>
            ) : (
                <>
                    <p className="text-muted-foreground text-sm">{total === 1 ? '1 item' : `${total} itens`}</p>
                    <ul className="flex flex-col gap-2">
                        {itens.map((item) => (
                            <li key={item.id} className="flex flex-col gap-2 rounded-lg border px-4 py-3">
                                <div className="flex items-start justify-between gap-3">
                                    <Link
                                        href={`/app/itens/${item.id}/editar`}
                                        className="font-medium underline-offset-4 hover:underline"
                                    >
                                        {item.nome}
                                    </Link>
                                    <span className="text-muted-foreground shrink-0 text-sm">
                                        {item.quantidade > 1 ? `${item.quantidade}x · ` : ''}
                                        {ESTADOS.find((estado) => estado.value === item.estado)?.label}
                                    </span>
                                </div>
                                {placeOf(item, lugares, categorias) && (
                                    <p className="text-muted-foreground text-sm">
                                        {placeOf(item, lugares, categorias)}
                                    </p>
                                )}
                                {item.usa_bateria && (
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {item.carga_vencida ? (
                                            <Badge variant="destructive">
                                                <BatteryWarning aria-hidden="true" /> Carga atrasada desde{' '}
                                                {formatDate(item.proxima_carga_em)}
                                            </Badge>
                                        ) : item.carga_pendente ? (
                                            <Badge variant="outline">
                                                <BatteryWarning aria-hidden="true" /> Usado, falta carregar
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary">
                                                <BatteryCharging aria-hidden="true" /> Carregar até{' '}
                                                {formatDate(item.proxima_carga_em)}
                                            </Badge>
                                        )}
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    router.post(
                                                        `/app/itens/${item.id}/uso`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                            >
                                                Usei
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    router.post(
                                                        `/app/itens/${item.id}/carga`,
                                                        {},
                                                        { preserveScroll: true },
                                                    )
                                                }
                                            >
                                                Carreguei
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                    {restantes > 0 && (
                        <Button
                            variant="outline"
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
            <Card>
                <CardHeader>
                    <CardTitle>Novo item</CardTitle>
                </CardHeader>
                <CardContent>
                    <ItemForm
                        action={`/app/ambientes/${ambiente.id}/itens`}
                        method="post"
                        lugares={lugares}
                        categorias={categorias}
                        submitLabel="Salvar item"
                    />
                </CardContent>
            </Card>
        </AppLayout>
    );
}
