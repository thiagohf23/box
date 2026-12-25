import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
    BatteryCharging,
    BatteryWarning,
    Globe,
    LayoutGrid,
    List,
    Loader2,
    Search,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from 'cn';

import ColorDot from '@/components/color-dot';
import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
    ESTADOS,
    ORDENACOES,
    type CategoriaView,
    type Filtros,
    type LugarView,
    type OrdenacaoItem,
    type SharedProps,
} from '@/types';

export type ViewMode = 'list' | 'grid';

export function visitInventory(
    ambienteId: number,
    filtros: Filtros,
    changes: Partial<Filtros>,
    callbacks?: { onStart?: () => void; onFinish?: () => void },
) {
    const resetPage = !('pagina' in changes);
    const next: Partial<Filtros> = {
        ...filtros,
        ...(resetPage ? { pagina: 1 } : {}),
        ...changes,
    };

    const params: Record<string, string | number | boolean> = {};

    if (next.q && next.q.trim() !== '') params.q = next.q.trim();
    if (next.sem_lugar) {
        params.sem_lugar = 'true';
    } else if (next.lugar_id) {
        params.lugar_id = next.lugar_id;
    }
    if (next.organizador_id) params.organizador_id = next.organizador_id;
    if (next.sem_categoria) {
        params.sem_categoria = 'true';
    } else if (next.categoria_id) {
        params.categoria_id = next.categoria_id;
    }
    if (next.estado) params.estado = next.estado;
    if (next.bateria) params.bateria = next.bateria;
    if (next.ordenar && next.ordenar !== 'recentes') params.ordenar = next.ordenar;
    if (next.limite && next.limite !== 48) params.limite = next.limite;
    if (next.pagina && next.pagina > 1) params.pagina = next.pagina;

    router.get(`/app/ambientes/${ambienteId}/itens`, params, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: [
            'itens',
            'total',
            'restantes',
            'pagina',
            'ultima_pagina',
            'lixeira_count',
            'alertas_bateria_count',
            'filtros',
        ],
        onStart: callbacks?.onStart,
        onFinish: callbacks?.onFinish,
    });
}

export function hasActiveFilters(filtros: Filtros): boolean {
    return Boolean(
        filtros.q ||
        filtros.lugar_id ||
        filtros.organizador_id ||
        filtros.categoria_id ||
        filtros.estado ||
        filtros.sem_lugar ||
        filtros.sem_categoria ||
        filtros.bateria,
    );
}

export function emptyFilters(): Partial<Filtros> {
    return {
        q: '',
        lugar_id: null,
        organizador_id: null,
        categoria_id: null,
        estado: null,
        sem_lugar: false,
        sem_categoria: false,
        bateria: null,
        pagina: 1,
    };
}

interface Props {
    ambienteId: number;
    filtros: Filtros;
    lugares: LugarView[];
    categorias: CategoriaView[];
    total: number;
    alertasBateriaCount: number;
    viewMode: ViewMode;
    onViewModeChange: (mode: ViewMode) => void;
    searchInputRef?: RefObject<HTMLInputElement | null>;
}

export default function InventoryFilters({
    ambienteId,
    filtros,
    lugares,
    categorias,
    total,
    alertasBateriaCount,
    viewMode,
    onViewModeChange,
    searchInputRef,
}: Props) {
    const { ambientes_resumo: ambientesResumo = [] } = usePage<SharedProps>().props;
    const canGlobalSearch = ambientesResumo.length >= 2;

    const [q, setQ] = useState(filtros.q);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);

    const lugar = lugares.find((candidate) => candidate.id === filtros.lugar_id);
    const organizador = lugar?.organizadores.find((candidate) => candidate.id === filtros.organizador_id);
    const categoria = categorias.find((candidate) => candidate.id === filtros.categoria_id);
    const estado = ESTADOS.find((candidate) => candidate.value === filtros.estado);

    const activeChips: { key: string; label: string; cor?: string | null; remove: Partial<Filtros> }[] = [];

    if (filtros.sem_lugar) {
        activeChips.push({ key: 'sem_lugar', label: 'Sem lugar', remove: { sem_lugar: false } });
    } else if (lugar) {
        activeChips.push({
            key: 'lugar',
            label: lugar.nome,
            cor: lugar.cor,
            remove: { lugar_id: null, organizador_id: null },
        });
    }

    if (organizador) {
        activeChips.push({
            key: 'organizador',
            label: organizador.nome,
            cor: organizador.cor,
            remove: { organizador_id: null },
        });
    }

    if (filtros.sem_categoria) {
        activeChips.push({ key: 'sem_categoria', label: 'Sem categoria', remove: { sem_categoria: false } });
    } else if (categoria) {
        activeChips.push({
            key: 'categoria',
            label: categoria.nome,
            cor: categoria.cor,
            remove: { categoria_id: null },
        });
    }

    if (estado) {
        activeChips.push({ key: 'estado', label: estado.label, remove: { estado: null } });
    }

    if (filtros.bateria === 'precisa_carregar') {
        activeChips.push({ key: 'bateria', label: 'Precisa carregar', remove: { bateria: null } });
    } else if (filtros.bateria === 'todas') {
        activeChips.push({ key: 'bateria', label: 'Com bateria', remove: { bateria: null } });
    }

    const sent = useRef(filtros.q);

    useEffect(() => {
        if (filtros.q !== sent.current) {
            sent.current = filtros.q;
            setQ(filtros.q);
        }
    }, [filtros.q]);

    useEffect(() => {
        const trimmed = q.trim();
        if (trimmed === sent.current) {
            return;
        }

        const timer = window.setTimeout(() => {
            sent.current = trimmed;
            visitInventory(
                ambienteId,
                filtros,
                { q: trimmed },
                {
                    onStart: () => setLoading(true),
                    onFinish: () => setLoading(false),
                },
            );
        }, 280);

        return () => window.clearTimeout(timer);
    }, [q, filtros, ambienteId]);

    function clear() {
        sent.current = '';
        setQ('');
        visitInventory(ambienteId, filtros, emptyFilters());
    }

    return (
        <>
            <div className="bg-background/95 sticky top-14 z-20 -mx-4 flex flex-col gap-2.5 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        {loading ? (
                            <Loader2
                                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <Search
                                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                                aria-hidden="true"
                            />
                        )}
                        <Input
                            ref={searchInputRef}
                            type="search"
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Buscar por nome, detalhe, lugar ou caixa…"
                            aria-label="Buscar por nome, detalhe, lugar ou caixa"
                            className="pr-9 pl-9"
                        />
                        {q && (
                            <button
                                type="button"
                                aria-label="Limpar busca"
                                onClick={() => {
                                    sent.current = '';
                                    setQ('');
                                    visitInventory(ambienteId, filtros, { q: '' });
                                }}
                                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <div
                        className="hidden items-center gap-1 rounded-lg border p-0.5 sm:flex"
                        role="group"
                        aria-label="Modo de visualização"
                    >
                        <button
                            type="button"
                            aria-label="Visualização em lista"
                            aria-pressed={viewMode === 'list'}
                            onClick={() => onViewModeChange('list')}
                            className={cn(
                                'flex size-8 items-center justify-center rounded-md transition-colors',
                                viewMode === 'list'
                                    ? 'bg-muted text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <List className="size-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            aria-label="Visualização em grade"
                            aria-pressed={viewMode === 'grid'}
                            onClick={() => onViewModeChange('grid')}
                            className={cn(
                                'flex size-8 items-center justify-center rounded-md transition-colors',
                                viewMode === 'grid'
                                    ? 'bg-muted text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <LayoutGrid className="size-4" aria-hidden="true" />
                        </button>
                    </div>

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => onViewModeChange(viewMode === 'list' ? 'grid' : 'list')}
                        aria-label={viewMode === 'list' ? 'Mudar para grade visual' : 'Mudar para lista'}
                        className="sm:hidden"
                    >
                        {viewMode === 'list' ? <LayoutGrid aria-hidden="true" /> : <List aria-hidden="true" />}
                    </Button>

                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setOpen(true)}
                        aria-label={`Filtros${activeChips.length ? `, ${activeChips.length} ativos` : ''}`}
                        className="relative"
                    >
                        <SlidersHorizontal aria-hidden="true" />
                        {activeChips.length > 0 && (
                            <span
                                aria-hidden="true"
                                className="bg-brand text-brand-foreground absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full text-xs font-semibold"
                            >
                                {activeChips.length}
                            </span>
                        )}
                    </Button>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {alertasBateriaCount > 0 && (
                        <Button
                            type="button"
                            size="sm"
                            variant={filtros.bateria === 'precisa_carregar' ? 'default' : 'outline'}
                            aria-pressed={filtros.bateria === 'precisa_carregar'}
                            onClick={() =>
                                visitInventory(ambienteId, filtros, {
                                    bateria: filtros.bateria === 'precisa_carregar' ? null : 'precisa_carregar',
                                })
                            }
                            className="shrink-0"
                        >
                            <BatteryWarning className="text-alert size-3.5" aria-hidden="true" />
                            Precisa carregar ({alertasBateriaCount})
                        </Button>
                    )}

                    <Button
                        type="button"
                        size="sm"
                        variant={filtros.bateria === 'todas' ? 'default' : 'outline'}
                        aria-pressed={filtros.bateria === 'todas'}
                        onClick={() =>
                            visitInventory(ambienteId, filtros, {
                                bateria: filtros.bateria === 'todas' ? null : 'todas',
                            })
                        }
                        className="shrink-0"
                    >
                        <BatteryCharging className="size-3.5" aria-hidden="true" />
                        Com bateria
                    </Button>

                    <Button
                        type="button"
                        size="sm"
                        variant={filtros.sem_lugar ? 'default' : 'outline'}
                        aria-pressed={filtros.sem_lugar}
                        onClick={() =>
                            visitInventory(ambienteId, filtros, {
                                sem_lugar: !filtros.sem_lugar,
                                lugar_id: null,
                                organizador_id: null,
                            })
                        }
                        className="shrink-0"
                    >
                        Sem lugar
                    </Button>

                    <div className="relative ml-auto flex shrink-0 items-center">
                        <ArrowUpDown
                            className="text-muted-foreground pointer-events-none absolute left-2.5 size-3.5"
                            aria-hidden="true"
                        />
                        <select
                            aria-label="Ordenar itens"
                            value={filtros.ordenar}
                            onChange={(event) =>
                                visitInventory(ambienteId, filtros, {
                                    ordenar: event.target.value as OrdenacaoItem,
                                })
                            }
                            className="border-input bg-background text-foreground focus-visible:ring-ring/50 h-8 cursor-pointer rounded-lg border pr-2.5 pl-7 text-xs font-medium outline-none focus-visible:ring-3"
                        >
                            {ORDENACOES.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {canGlobalSearch && q.trim().length > 0 && (
                    <div className="flex">
                        <Link
                            href={`/app/busca?q=${encodeURIComponent(q.trim())}`}
                            className="bg-muted hover:bg-muted/80 text-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors"
                        >
                            <Globe className="size-3.5" aria-hidden="true" />
                            Buscar &ldquo;{q.trim()}&rdquo; em todos os Ambientes
                        </Link>
                    </div>
                )}

                {activeChips.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label="Filtros ativos">
                        {activeChips.map((chip) => (
                            <li key={chip.key}>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => visitInventory(ambienteId, filtros, chip.remove)}
                                    aria-label={`Remover filtro ${chip.label}`}
                                >
                                    <ColorDot cor={chip.cor} />
                                    {chip.label}
                                    <X aria-hidden="true" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Filtros</SheetTitle>
                        <SheetDescription>A lista muda enquanto você escolhe.</SheetDescription>
                    </SheetHeader>
                    <SheetBody className="flex flex-col gap-5">
                        <SelectField
                            label="Lugar"
                            name="filtro_lugar"
                            value={filtros.sem_lugar ? '__sem_lugar__' : String(filtros.lugar_id ?? '')}
                            onChange={(event) => {
                                const val = event.target.value;
                                if (val === '__sem_lugar__') {
                                    visitInventory(ambienteId, filtros, {
                                        sem_lugar: true,
                                        lugar_id: null,
                                        organizador_id: null,
                                    });
                                } else {
                                    visitInventory(ambienteId, filtros, {
                                        sem_lugar: false,
                                        lugar_id: val ? Number(val) : null,
                                        organizador_id: null,
                                    });
                                }
                            }}
                            options={[
                                { value: '', label: 'Todos os lugares' },
                                { value: '__sem_lugar__', label: 'Sem lugar definido' },
                                ...lugares.map((item) => ({ value: item.id, label: item.nome })),
                            ]}
                            cor={lugar?.cor}
                        />

                        {lugar && lugar.organizadores.length > 0 && (
                            <SelectField
                                label="Organizador"
                                name="filtro_organizador"
                                value={String(filtros.organizador_id ?? '')}
                                onChange={(event) =>
                                    visitInventory(ambienteId, filtros, {
                                        organizador_id: event.target.value ? Number(event.target.value) : null,
                                    })
                                }
                                options={[
                                    { value: '', label: 'Todos os organizadores' },
                                    ...lugar.organizadores.map((item) => ({ value: item.id, label: item.nome })),
                                ]}
                                cor={organizador?.cor}
                            />
                        )}

                        <SelectField
                            label="Estado"
                            name="filtro_estado"
                            value={filtros.estado ?? ''}
                            onChange={(event) =>
                                visitInventory(ambienteId, filtros, {
                                    estado: (event.target.value || null) as Filtros['estado'],
                                })
                            }
                            options={[{ value: '', label: 'Qualquer estado' }, ...ESTADOS]}
                        />

                        {categorias.length > 0 && (
                            <div role="group" aria-labelledby="filtro-categoria" className="flex flex-col gap-2">
                                <span id="filtro-categoria" className="text-sm leading-none font-medium">
                                    Categoria
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        size="sm"
                                        variant={
                                            filtros.categoria_id === null && !filtros.sem_categoria
                                                ? 'default'
                                                : 'outline'
                                        }
                                        aria-pressed={filtros.categoria_id === null && !filtros.sem_categoria}
                                        onClick={() =>
                                            visitInventory(ambienteId, filtros, {
                                                categoria_id: null,
                                                sem_categoria: false,
                                            })
                                        }
                                    >
                                        Todas
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant={filtros.sem_categoria ? 'default' : 'outline'}
                                        aria-pressed={filtros.sem_categoria}
                                        onClick={() =>
                                            visitInventory(ambienteId, filtros, {
                                                categoria_id: null,
                                                sem_categoria: true,
                                            })
                                        }
                                    >
                                        Sem categoria
                                    </Button>
                                    {categorias.map((item) => (
                                        <Button
                                            key={item.id}
                                            size="sm"
                                            variant={filtros.categoria_id === item.id ? 'default' : 'outline'}
                                            aria-pressed={filtros.categoria_id === item.id}
                                            onClick={() =>
                                                visitInventory(ambienteId, filtros, {
                                                    categoria_id: item.id,
                                                    sem_categoria: false,
                                                })
                                            }
                                        >
                                            <ColorDot cor={item.cor} />
                                            {item.nome}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex gap-2 pt-1">
                            <Button variant="outline" size="lg" onClick={clear} disabled={!hasActiveFilters(filtros)}>
                                Limpar
                            </Button>
                            <Button size="lg" className="flex-1" onClick={() => setOpen(false)}>
                                {total === 1 ? 'Ver 1 item' : `Ver ${total} itens`}
                            </Button>
                        </div>
                    </SheetBody>
                </SheetContent>
            </Sheet>
        </>
    );
}
