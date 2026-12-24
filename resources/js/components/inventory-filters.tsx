import { router } from '@inertiajs/react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import ColorDot from '@/components/color-dot';
import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ESTADOS, type CategoriaView, type Filtros, type LugarView } from '@/types';

export function visitInventory(ambienteId: number, filtros: Filtros, changes: Partial<Filtros>) {
    const next = { ...filtros, limite: undefined, ...changes };
    const params: Record<string, string | number> = {};

    for (const [key, value] of Object.entries(next)) {
        if (value !== null && value !== undefined && value !== '') {
            params[key] = value;
        }
    }

    router.get(`/app/ambientes/${ambienteId}/itens`, params, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: ['itens', 'total', 'restantes', 'filtros'],
    });
}

export function hasActiveFilters(filtros: Filtros): boolean {
    return Boolean(filtros.q || filtros.lugar_id || filtros.categoria_id || filtros.estado);
}

interface Props {
    ambienteId: number;
    filtros: Filtros;
    lugares: LugarView[];
    categorias: CategoriaView[];
    total: number;
}

export default function InventoryFilters({ ambienteId, filtros, lugares, categorias, total }: Props) {
    const [q, setQ] = useState(filtros.q);
    const [open, setOpen] = useState(false);
    const lugar = lugares.find((candidate) => candidate.id === filtros.lugar_id);
    const categoria = categorias.find((candidate) => candidate.id === filtros.categoria_id);
    const estado = ESTADOS.find((candidate) => candidate.value === filtros.estado);
    const activeChips: { label: string; cor?: string | null; remove: Partial<Filtros> }[] = [];

    if (lugar) {
        activeChips.push({ label: lugar.nome, cor: lugar.cor, remove: { lugar_id: null } });
    }

    if (categoria) {
        activeChips.push({ label: categoria.nome, cor: categoria.cor, remove: { categoria_id: null } });
    }

    if (estado) {
        activeChips.push({ label: estado.label, remove: { estado: null } });
    }

    const sent = useRef(filtros.q);

    useEffect(() => {
        if (filtros.q !== sent.current) {
            sent.current = filtros.q;
            setQ(filtros.q);
        }
    }, [filtros.q]);

    useEffect(() => {
        if (q.trim() === sent.current) {
            return;
        }

        const timer = setTimeout(() => {
            sent.current = q.trim();
            visitInventory(ambienteId, filtros, { q });
        }, 300);

        return () => clearTimeout(timer);
    }, [q, filtros, ambienteId]);

    function clear() {
        sent.current = '';
        setQ('');
        visitInventory(ambienteId, filtros, { q: '', lugar_id: null, categoria_id: null, estado: null });
    }

    return (
        <>
            <div className="bg-background/95 sticky top-14 z-20 -mx-4 flex flex-col gap-2 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <Search
                            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                            aria-hidden="true"
                        />
                        <Input
                            type="search"
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Buscar pelo nome"
                            aria-label="Buscar pelo nome"
                            className="pl-9"
                        />
                    </div>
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
                {activeChips.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label="Filtros ativos">
                        {activeChips.map((chip) => (
                            <li key={chip.label}>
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
                            value={String(filtros.lugar_id ?? '')}
                            onChange={(event) =>
                                visitInventory(ambienteId, filtros, {
                                    lugar_id: event.target.value ? Number(event.target.value) : null,
                                })
                            }
                            options={[
                                { value: '', label: 'Todos os lugares' },
                                ...lugares.map((item) => ({ value: item.id, label: item.nome })),
                            ]}
                            cor={lugar?.cor}
                        />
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
                                        variant={filtros.categoria_id === null ? 'default' : 'outline'}
                                        aria-pressed={filtros.categoria_id === null}
                                        onClick={() => visitInventory(ambienteId, filtros, { categoria_id: null })}
                                    >
                                        Todas
                                    </Button>
                                    {categorias.map((item) => (
                                        <Button
                                            key={item.id}
                                            variant={filtros.categoria_id === item.id ? 'default' : 'outline'}
                                            aria-pressed={filtros.categoria_id === item.id}
                                            onClick={() =>
                                                visitInventory(ambienteId, filtros, { categoria_id: item.id })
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
