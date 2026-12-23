import { Form } from '@inertiajs/react';
import { useState } from 'react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ESTADOS, type Item } from '@/types';

interface Props {
    action: string;
    method: 'post' | 'put';
    item?: Item;
    submitLabel: string;
}

export default function ItemForm({ action, method, item, submitLabel }: Props) {
    const [usaBateria, setUsaBateria] = useState(item?.usa_bateria ?? false);

    return (
        <Form
            action={action}
            method={method}
            resetOnSuccess
            onSuccess={() => setUsaBateria(item?.usa_bateria ?? false)}
            className="flex flex-col gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <Field
                        label="Nome"
                        name="nome"
                        defaultValue={item?.nome}
                        error={errors.nome}
                        maxLength={120}
                        required
                    />
                    <Field
                        label="Quantidade"
                        name="quantidade"
                        type="number"
                        min={1}
                        defaultValue={item?.quantidade ?? 1}
                        error={errors.quantidade}
                        required
                    />
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="estado">Estado</Label>
                        <select
                            id="estado"
                            name="estado"
                            defaultValue={item?.estado ?? 'bom'}
                            className="border-input bg-background focus-visible:ring-ring/50 h-9 rounded-lg border px-3 text-sm outline-none focus-visible:ring-3"
                        >
                            {ESTADOS.map((estado) => (
                                <option key={estado.value} value={estado.value}>
                                    {estado.label}
                                </option>
                            ))}
                        </select>
                        {errors.estado && <p className="text-destructive text-xs font-medium">{errors.estado}</p>}
                    </div>
                    <Field
                        label="Observações"
                        name="observacoes"
                        defaultValue={item?.observacoes ?? ''}
                        error={errors.observacoes}
                    />
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id="usa_bateria"
                            name="usa_bateria"
                            value="true"
                            checked={usaBateria}
                            onCheckedChange={(checked) => setUsaBateria(checked === true)}
                        />
                        <Label htmlFor="usa_bateria" className="font-normal">
                            Usa bateria (precisa de carga periódica)
                        </Label>
                    </div>
                    {usaBateria && (
                        <Field
                            label="Carregar a cada (dias)"
                            name="intervalo_carga_dias"
                            type="number"
                            min={1}
                            max={365}
                            defaultValue={item?.intervalo_carga_dias ?? ''}
                            error={errors.intervalo_carga_dias}
                            required
                        />
                    )}
                    <Button type="submit" disabled={processing}>
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}
