import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
}

export default function InventoryFilters({ ambienteId, filtros, lugares, categorias }: Props) {
    const [q, setQ] = useState(filtros.q);

    useEffect(() => {
        if (q === filtros.q) {
            return;
        }

        const timer = setTimeout(() => visitInventory(ambienteId, filtros, { q }), 300);

        return () => clearTimeout(timer);
    }, [q, filtros, ambienteId]);

    function clear() {
        setQ('');
        visitInventory(ambienteId, filtros, { q: '', lugar_id: null, categoria_id: null, estado: null });
    }

    return (
        <section aria-label="Filtros do inventário" className="flex flex-col gap-3">
            <div className="relative">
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
            <div className="grid grid-cols-2 gap-3">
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
                        { value: '', label: 'Todos' },
                        ...lugares.map((lugar) => ({ value: lugar.id, label: lugar.nome })),
                    ]}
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
                    options={[{ value: '', label: 'Todos' }, ...ESTADOS]}
                />
            </div>
            {categorias.length > 0 && (
                <div role="group" aria-label="Categoria" className="flex flex-wrap gap-2">
                    <Button
                        size="sm"
                        variant={filtros.categoria_id === null ? 'secondary' : 'outline'}
                        aria-pressed={filtros.categoria_id === null}
                        onClick={() => visitInventory(ambienteId, filtros, { categoria_id: null })}
                    >
                        Todas
                    </Button>
                    {categorias.map((categoria) => (
                        <Button
                            key={categoria.id}
                            size="sm"
                            variant={filtros.categoria_id === categoria.id ? 'secondary' : 'outline'}
                            aria-pressed={filtros.categoria_id === categoria.id}
                            onClick={() => visitInventory(ambienteId, filtros, { categoria_id: categoria.id })}
                        >
                            {categoria.nome}
                        </Button>
                    ))}
                </div>
            )}
            {hasActiveFilters(filtros) && (
                <Button size="sm" variant="ghost" onClick={clear} className="self-start">
                    Limpar filtros
                </Button>
            )}
        </section>
    );
}
