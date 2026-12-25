import { router, usePage } from '@inertiajs/react';
import { ArrowRightLeft, Info } from 'lucide-react';
import { useEffect, useState } from 'react';

import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { getJson } from '@/lib/http';
import type { Item, LugarView, SharedProps } from '@/types';

interface Props {
    item: Item;
    lugaresAtuais: LugarView[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onMoved?: () => void;
}

export default function ItemMoveSheet({ item, lugaresAtuais, open, onOpenChange, onMoved }: Props) {
    const { ambientes_resumo: ambientes = [] } = usePage<SharedProps>().props;
    const [destinoAmbienteId, setDestinoAmbienteId] = useState(item.ambiente_id);
    const [lugares, setLugares] = useState<LugarView[]>(lugaresAtuais);
    const [loadingLugares, setLoadingLugares] = useState(false);
    const [lugarId, setLugarId] = useState(String(item.lugar_id ?? ''));
    const [organizadorId, setOrganizadorId] = useState(String(item.organizador_id ?? ''));
    const [pending, setPending] = useState(false);

    useEffect(() => {
        if (!open) {
            return;
        }
        setDestinoAmbienteId(item.ambiente_id);
        setLugares(lugaresAtuais);
        setLugarId(String(item.lugar_id ?? ''));
        setOrganizadorId(String(item.organizador_id ?? ''));
    }, [open, item.id, item.ambiente_id, item.lugar_id, item.organizador_id, lugaresAtuais]);

    useEffect(() => {
        if (!open) {
            return;
        }
        if (destinoAmbienteId === item.ambiente_id) {
            setLugares(lugaresAtuais);
            return;
        }

        let cancelled = false;
        setLoadingLugares(true);
        setLugarId('');
        setOrganizadorId('');

        getJson<LugarView[]>(`/app/ambientes/${destinoAmbienteId}/lugares`)
            .then((data) => {
                if (!cancelled) {
                    setLugares(data);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setLugares([]);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingLugares(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [destinoAmbienteId, item.ambiente_id, lugaresAtuais, open]);

    const trocouAmbiente = destinoAmbienteId !== item.ambiente_id;
    const lugarSelecionado = lugares.find((candidate) => String(candidate.id) === lugarId);
    const organizadores = lugarSelecionado?.organizadores ?? [];
    const organizadorSelecionado = organizadores.find((candidate) => String(candidate.id) === organizadorId);

    function submit() {
        if (pending) {
            return;
        }
        setPending(true);
        router.post(
            `/app/itens/${item.id}/movimentacao`,
            {
                ambiente_destino_id: destinoAmbienteId,
                lugar_id: lugarId ? Number(lugarId) : null,
                organizador_id: organizadorId ? Number(organizadorId) : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    onMoved?.();
                },
                onFinish: () => setPending(false),
            },
        );
    }

    return (
        <Sheet open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle className="flex items-center gap-2">
                        <ArrowRightLeft className="size-4 shrink-0" aria-hidden="true" />
                        Mover item
                    </SheetTitle>
                    <SheetDescription className="wrap-anywhere">{item.nome}</SheetDescription>
                </SheetHeader>
                <SheetBody className="flex flex-col gap-4">
                    {ambientes.length >= 2 && (
                        <SelectField
                            label="Ambiente"
                            name="ambiente_destino_id"
                            value={String(destinoAmbienteId)}
                            onChange={(event) => setDestinoAmbienteId(Number(event.target.value))}
                            options={ambientes.map((ambiente) => ({
                                value: ambiente.id,
                                label: ambiente.nome,
                            }))}
                            cor={ambientes.find((a) => a.id === destinoAmbienteId)?.cor}
                        />
                    )}

                    {trocouAmbiente && item.categoria_id !== null && (
                        <p className="bg-muted text-muted-foreground flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs leading-relaxed">
                            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                            <span>
                                Ao mudar de Ambiente, a categoria será mantida se existir outra com o mesmo nome no
                                destino; caso contrário, o item ficará sem categoria.
                            </span>
                        </p>
                    )}

                    <SelectField
                        label="Lugar"
                        name="lugar_id"
                        value={lugarId}
                        disabled={loadingLugares}
                        onChange={(event) => {
                            setLugarId(event.target.value);
                            setOrganizadorId('');
                        }}
                        options={[
                            { value: '', label: loadingLugares ? 'Carregando lugares…' : 'Sem lugar' },
                            ...lugares.map((lugar) => ({ value: lugar.id, label: lugar.nome })),
                        ]}
                        cor={lugarSelecionado?.cor}
                    />

                    {organizadores.length > 0 && (
                        <SelectField
                            label="Organizador"
                            name="organizador_id"
                            value={organizadorId}
                            onChange={(event) => setOrganizadorId(event.target.value)}
                            options={[
                                { value: '', label: 'Sem organizador' },
                                ...organizadores.map((org) => ({ value: org.id, label: org.nome })),
                            ]}
                            cor={organizadorSelecionado?.cor}
                        />
                    )}

                    <div className="flex flex-col gap-2 pt-2">
                        <Button type="button" size="lg" disabled={pending || loadingLugares} onClick={submit}>
                            {pending ? 'Movendo…' : 'Salvar localização'}
                        </Button>
                        <Button
                            type="button"
                            size="lg"
                            variant="outline"
                            disabled={pending}
                            onClick={() => onOpenChange(false)}
                        >
                            Cancelar
                        </Button>
                    </div>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
