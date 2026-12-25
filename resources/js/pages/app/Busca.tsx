import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, MapPin, Package, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import ColorDot from '@/components/color-dot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/AppLayout';
import type { Item } from '@/types';

interface ItemBusca extends Item {
    lugar_nome: string | null;
    organizador_nome: string | null;
    categoria_nome: string | null;
    categoria_cor: string | null;
}

interface GrupoBusca {
    ambiente_id: number;
    ambiente_nome: string;
    ambiente_tipo: string;
    ambiente_cor: string | null;
    itens: ItemBusca[];
}

interface Props {
    q: string;
    grupos: GrupoBusca[];
    total: number;
}

export default function Busca({ q: initialQ, grupos, total }: Props) {
    const [q, setQ] = useState(initialQ);
    const [searching, setSearching] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const sent = useRef(initialQ);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (initialQ !== sent.current) {
            sent.current = initialQ;
            setQ(initialQ);
        }
    }, [initialQ]);

    useEffect(() => {
        const trimmed = q.trim();
        if (trimmed === sent.current) {
            return;
        }

        const timer = window.setTimeout(() => {
            sent.current = trimmed;
            router.get('/app/busca', trimmed ? { q: trimmed } : {}, {
                preserveState: true,
                replace: true,
                onStart: () => setSearching(true),
                onFinish: () => setSearching(false),
            });
        }, 280);

        return () => window.clearTimeout(timer);
    }, [q]);

    return (
        <AppLayout title="Buscar em todos os Ambientes" description="Pesquise por nome, observação, lugar ou caixa.">
            <Head title={initialQ ? `Busca: ${initialQ}` : 'Buscar em todos os Ambientes'} />

            <div className="relative">
                <Search
                    className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
                    aria-hidden="true"
                />
                <Input
                    ref={inputRef}
                    type="search"
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    placeholder="O que você está procurando?"
                    aria-label="Buscar em todos os Ambientes"
                    className="h-12 pr-10 pl-10 text-base md:h-11"
                />
                {q && (
                    <button
                        type="button"
                        aria-label="Limpar busca"
                        onClick={() => setQ('')}
                        className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full"
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                )}
            </div>

            {searching && (
                <p role="status" className="text-muted-foreground text-sm">
                    Buscando…
                </p>
            )}

            {!searching && !initialQ && (
                <p className="text-muted-foreground text-sm">
                    Digite pelo menos uma palavra para procurar em todos os seus Ambientes ao mesmo tempo.
                </p>
            )}

            {!searching && initialQ && total === 0 && (
                <div className="flex flex-col items-start gap-2">
                    <p className="text-base font-medium">Nenhum item encontrado para &ldquo;{initialQ}&rdquo;.</p>
                    <p className="text-muted-foreground text-sm">
                        Tente outro termo ou verifique a lixeira do Ambiente.
                    </p>
                </div>
            )}

            {total > 0 && (
                <>
                    <p role="status" className="text-muted-foreground text-sm">
                        {total === 1 ? '1 item encontrado' : `${total} itens encontrados`} em{' '}
                        {grupos.length === 1 ? '1 Ambiente' : `${grupos.length} Ambientes`}
                    </p>
                    <div className="flex flex-col gap-5">
                        {grupos.map((grupo) => (
                            <section key={grupo.ambiente_id} className="flex flex-col gap-2">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">
                                        <ColorDot cor={grupo.ambiente_cor} />
                                        <span className="truncate">{grupo.ambiente_nome}</span>
                                        <span className="text-muted-foreground text-xs font-normal">
                                            ({grupo.itens.length})
                                        </span>
                                    </h2>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link
                                            href={`/app/ambientes/${grupo.ambiente_id}/itens?q=${encodeURIComponent(initialQ)}`}
                                        >
                                            Ver no Ambiente <ArrowRight className="size-3.5" aria-hidden="true" />
                                        </Link>
                                    </Button>
                                </div>
                                <ul className="bg-card divide-y overflow-hidden rounded-2xl border">
                                    {grupo.itens.map((item) => {
                                        const where = [item.lugar_nome, item.organizador_nome]
                                            .filter(Boolean)
                                            .join(' › ');
                                        const thumb = item.foto_miniatura ?? item.foto;

                                        return (
                                            <li key={item.id}>
                                                <Link
                                                    href={`/app/itens/${item.id}/editar`}
                                                    className="hover:bg-muted/60 focus-visible:ring-ring/50 flex items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-inset"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        {thumb ? (
                                                            <img
                                                                src={thumb}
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
                                                        <div className="flex min-w-0 flex-col gap-0.5">
                                                            <span className="truncate font-medium">{item.nome}</span>
                                                            {(where || item.categoria_nome) && (
                                                                <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
                                                                    {where && (
                                                                        <>
                                                                            <MapPin
                                                                                className="size-3.5 shrink-0"
                                                                                aria-hidden="true"
                                                                            />
                                                                            <span className="truncate">{where}</span>
                                                                        </>
                                                                    )}
                                                                    {where && item.categoria_nome && (
                                                                        <span aria-hidden="true">·</span>
                                                                    )}
                                                                    {item.categoria_nome && (
                                                                        <span className="flex min-w-0 items-center gap-1">
                                                                            <ColorDot cor={item.categoria_cor} />
                                                                            <span className="truncate">
                                                                                {item.categoria_nome}
                                                                            </span>
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {item.quantidade > 1 && (
                                                        <span className="text-muted-foreground shrink-0 text-sm">
                                                            ×{item.quantidade}
                                                        </span>
                                                    )}
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        ))}
                    </div>
                </>
            )}
        </AppLayout>
    );
}
