import { Head, Link, router, usePage } from '@inertiajs/react';
import { BatteryCharging, BatteryWarning, ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'cn';

import DeleteItem from '@/components/delete-item';
import ItemForm from '@/components/item-form';
import ItemVault from '@/components/item-vault';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Ambiente, CategoriaView, Item, ItemAnexoView, LugarView } from '@/types';

interface Props {
    ambiente: Ambiente;
    item: Item;
    anexos?: ItemAnexoView[];
    lugares: LugarView[];
    categorias: CategoriaView[];
}

function formatDate(value: string | null): string {
    return value
        ? new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : '—';
}

function parseReturnUrl(url: string, fallback: string): string {
    try {
        const parsed = new URL(url, 'http://localhost');
        const target = parsed.searchParams.get('retornar_para');
        if (target && target.startsWith('/app/') && !target.startsWith('//')) {
            return target;
        }
    } catch {
        // ignore invalid url
    }
    return fallback;
}

export default function Edit({ ambiente, item, anexos, lugares, categorias }: Props) {
    const { url } = usePage();
    const defaultBack = `/app/ambientes/${ambiente.id}/itens`;
    const backHref = parseReturnUrl(url, defaultBack);
    const [batteryPending, setBatteryPending] = useState(false);

    const needsCharge = item.carga_vencida || item.carga_pendente;
    const BatteryIcon = item.carga_vencida ? BatteryWarning : BatteryCharging;

    function registerBattery(kind: 'uso' | 'carga') {
        if (batteryPending) return;
        setBatteryPending(true);
        router.post(
            `/app/itens/${item.id}/${kind}`,
            {},
            { preserveScroll: true, onFinish: () => setBatteryPending(false) },
        );
    }

    return (
        <AppLayout title={item.nome} description="Editar item" ambiente={ambiente}>
            <Head title={item.nome} />
            <Link
                href={backHref}
                className="text-muted-foreground inline-flex min-h-11 items-center gap-1 self-start text-sm underline-offset-4 hover:underline"
            >
                <ChevronLeft className="size-4" aria-hidden="true" /> Voltar ao inventário
            </Link>

            {item.usa_bateria && (
                <Card>
                    <CardContent className="flex flex-col gap-3">
                        <div className="flex items-start gap-2.5">
                            <BatteryIcon
                                className={cn(
                                    'mt-0.5 size-4 shrink-0',
                                    item.carga_vencida ? 'text-alert' : item.carga_pendente ? 'text-warn' : 'text-ok',
                                )}
                                aria-hidden="true"
                            />
                            <div className="flex flex-col gap-0.5 text-sm">
                                <span className={cn(needsCharge && 'font-medium')}>
                                    {item.carga_vencida
                                        ? `Carga atrasada desde ${formatDate(item.proxima_carga_em)}`
                                        : item.carga_pendente
                                          ? 'Usado, falta carregar'
                                          : `Próxima carga até ${formatDate(item.proxima_carga_em)}`}
                                </span>
                                <span className="text-muted-foreground text-xs">
                                    Última carga: {formatDate(item.ultima_carga_em)} · Último uso:{' '}
                                    {formatDate(item.ultimo_uso_em)}
                                </span>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:flex">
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
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle>Galeria e documentos</CardTitle>
                    <CardDescription>
                        Adicione mais fotos ou anexe notas fiscais, manuais e garantias em PDF.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <ItemVault item={item} initialAnexos={anexos} />
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex flex-col gap-6">
                    <ItemForm
                        ambienteId={ambiente.id}
                        action={`/app/itens/${item.id}`}
                        method="put"
                        item={item}
                        fotoUrl={item.foto}
                        retornarPara={backHref !== defaultBack ? backHref : null}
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
