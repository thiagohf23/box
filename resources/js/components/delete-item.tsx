import { Form } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Sheet,
    SheetBody,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { MOTIVOS, type Item, type MotivoExclusao } from '@/types';

export default function DeleteItem({ item, onDeleted }: { item: Item; onDeleted?: () => void }) {
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [quantityInput, setQuantityInput] = useState('1');
    const [reason, setReason] = useState<MotivoExclusao | null>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const quantityId = useId();
    const quantityErrorId = `${quantityId}-erro`;
    const reasonErrorId = `${quantityId}-motivo-erro`;
    const single = item.quantidade === 1;
    const quantity = Number(quantityInput);
    const validQuantity = Number.isInteger(quantity) && quantity >= 1 && quantity <= item.quantidade;

    function changeOpen(nextOpen: boolean) {
        if (pending) return;
        if (nextOpen) {
            setQuantityInput('1');
            setReason(null);
        }
        setOpen(nextOpen);
    }

    function stepQuantity(step: number) {
        setQuantityInput(String(Math.min(item.quantidade, Math.max(1, Math.trunc(quantity) + step))));
    }

    return (
        <Sheet open={open} onOpenChange={changeOpen}>
            <SheetTrigger asChild>
                <Button type="button" variant="destructive" size="lg" className="w-full">
                    Excluir item
                </Button>
            </SheetTrigger>
            <SheetContent
                className={pending ? '[&>[data-slot=sheet-close]]:hidden' : undefined}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    titleRef.current?.focus();
                }}
            >
                <SheetHeader>
                    <SheetTitle ref={titleRef} tabIndex={-1} className="wrap-anywhere outline-none">
                        {single ? `O que aconteceu com ${item.nome}?` : `Excluir ${item.nome}`}
                    </SheetTitle>
                    <SheetDescription className={single ? 'sr-only' : undefined}>
                        {single
                            ? 'Escolher um motivo envia o item para a lixeira.'
                            : `Tem ${item.quantidade} no inventário.`}
                    </SheetDescription>
                </SheetHeader>
                <SheetBody>
                    <Form
                        action={`/app/itens/${item.id}`}
                        method="delete"
                        transform={(data) => ({ ...data, quantidade: Number(data.quantidade) })}
                        onBefore={() => !pending && (single || (validQuantity && reason !== null))}
                        onStart={() => setPending(true)}
                        onFinish={() => setPending(false)}
                        onSuccess={() => {
                            setOpen(false);
                            onDeleted?.();
                        }}
                        options={{ preserveScroll: 'errors' }}
                        aria-busy={pending}
                        className="flex flex-col gap-4"
                    >
                        {({ errors }) => (
                            <>
                                <input type="hidden" name="quantidade_original" value={item.quantidade} />
                                {single ? (
                                    <input type="hidden" name="quantidade" value="1" />
                                ) : (
                                    <div className="flex flex-col gap-2">
                                        <Label htmlFor={quantityId}>Quantidade</Label>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                aria-label="Diminuir quantidade"
                                                disabled={pending || quantity <= 1}
                                                onClick={() => stepQuantity(-1)}
                                            >
                                                <Minus aria-hidden="true" />
                                            </Button>
                                            <Input
                                                id={quantityId}
                                                name="quantidade"
                                                type="number"
                                                inputMode="numeric"
                                                min={1}
                                                max={item.quantidade}
                                                required
                                                value={quantityInput}
                                                disabled={pending}
                                                onChange={(event) => setQuantityInput(event.target.value)}
                                                aria-invalid={errors.quantidade ? true : undefined}
                                                aria-describedby={errors.quantidade ? quantityErrorId : undefined}
                                                className="max-w-24 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                aria-label="Aumentar quantidade"
                                                disabled={pending || quantity >= item.quantidade}
                                                onClick={() => stepQuantity(1)}
                                            >
                                                <Plus aria-hidden="true" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={pending}
                                                onClick={() => setQuantityInput(String(item.quantidade))}
                                            >
                                                Todos
                                            </Button>
                                        </div>
                                    </div>
                                )}
                                {errors.quantidade && (
                                    <p id={quantityErrorId} role="alert" className="text-destructive text-sm">
                                        {errors.quantidade}
                                    </p>
                                )}
                                <fieldset
                                    disabled={pending}
                                    aria-describedby={errors.motivo ? reasonErrorId : undefined}
                                    className="min-w-0"
                                >
                                    <legend className={single ? 'sr-only' : 'mb-2 text-sm font-medium'}>Motivo</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        {MOTIVOS.map(({ value, label }) =>
                                            single ? (
                                                <Button
                                                    key={value}
                                                    type="submit"
                                                    variant="outline"
                                                    name="motivo"
                                                    value={value}
                                                    disabled={pending}
                                                    className="h-auto min-h-11 min-w-0 px-2 py-2 text-center whitespace-normal"
                                                >
                                                    {label}
                                                </Button>
                                            ) : (
                                                <label
                                                    key={value}
                                                    className="border-border hover:bg-muted has-checked:border-ring has-checked:bg-muted has-focus-visible:ring-ring/50 flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-2 py-2 text-sm has-focus-visible:ring-3 has-disabled:opacity-50"
                                                >
                                                    <input
                                                        type="radio"
                                                        name="motivo"
                                                        value={value}
                                                        checked={reason === value}
                                                        required
                                                        onChange={() => setReason(value)}
                                                        className="accent-primary size-4 shrink-0"
                                                    />
                                                    {label}
                                                </label>
                                            ),
                                        )}
                                    </div>
                                </fieldset>
                                {errors.motivo && (
                                    <p id={reasonErrorId} role="alert" className="text-destructive text-sm">
                                        {errors.motivo}
                                    </p>
                                )}
                                {!single && (
                                    <Button
                                        type="submit"
                                        size="lg"
                                        variant="destructive"
                                        disabled={pending || !validQuantity || reason === null}
                                    >
                                        {validQuantity ? `Excluir ${quantity}` : 'Excluir'}
                                    </Button>
                                )}
                            </>
                        )}
                    </Form>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
