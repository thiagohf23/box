import { Form } from '@inertiajs/react';
import { useState } from 'react';

import Field from '@/components/field';
import SelectField from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ESTADOS, type CategoriaView, type Item, type LugarView } from '@/types';

interface Props {
    action: string;
    method: 'post' | 'put';
    item?: Item;
    lugares: LugarView[];
    categorias: CategoriaView[];
    submitLabel: string;
    onSuccess?: () => void;
}

export default function ItemForm({ action, method, item, lugares, categorias, submitLabel, onSuccess }: Props) {
    const initialLugar = String(item?.lugar_id ?? '');
    const initialOrganizador = String(item?.organizador_id ?? '');
    const [usaBateria, setUsaBateria] = useState(item?.usa_bateria ?? false);
    const [lugarId, setLugarId] = useState(initialLugar);
    const [organizadorId, setOrganizadorId] = useState(initialOrganizador);
    const organizadores = lugares.find((lugar) => String(lugar.id) === lugarId)?.organizadores ?? [];

    return (
        <Form
            action={action}
            method={method}
            resetOnSuccess
            onSuccess={() => {
                setUsaBateria(item?.usa_bateria ?? false);
                setLugarId(initialLugar);
                setOrganizadorId(initialOrganizador);
                onSuccess?.();
            }}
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
                    <SelectField
                        label="Lugar"
                        name="lugar_id"
                        value={lugarId}
                        onChange={(event) => {
                            setLugarId(event.target.value);
                            setOrganizadorId('');
                        }}
                        options={[
                            { value: '', label: 'Sem lugar' },
                            ...lugares.map((lugar) => ({ value: lugar.id, label: lugar.nome })),
                        ]}
                        error={errors.lugar_id}
                    />
                    {organizadores.length > 0 && (
                        <SelectField
                            label="Organizador"
                            name="organizador_id"
                            value={organizadorId}
                            onChange={(event) => setOrganizadorId(event.target.value)}
                            options={[
                                { value: '', label: 'Sem organizador' },
                                ...organizadores.map((organizador) => ({
                                    value: organizador.id,
                                    label: organizador.nome,
                                })),
                            ]}
                            error={errors.organizador_id}
                        />
                    )}
                    <SelectField
                        label="Categoria"
                        name="categoria_id"
                        defaultValue={String(item?.categoria_id ?? '')}
                        options={[
                            { value: '', label: 'Sem categoria' },
                            ...categorias.map((categoria) => ({ value: categoria.id, label: categoria.nome })),
                        ]}
                        error={errors.categoria_id}
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <Field
                            label="Quantidade"
                            name="quantidade"
                            type="number"
                            min={1}
                            defaultValue={item?.quantidade ?? 1}
                            error={errors.quantidade}
                            required
                        />
                        <SelectField
                            label="Estado"
                            name="estado"
                            defaultValue={item?.estado ?? 'bom'}
                            options={ESTADOS}
                            error={errors.estado}
                        />
                    </div>
                    <Field
                        label="Observações"
                        name="observacoes"
                        defaultValue={item?.observacoes ?? ''}
                        error={errors.observacoes}
                    />
                    <div className="flex min-h-11 items-center gap-3">
                        <Checkbox
                            id="usa_bateria"
                            name="usa_bateria"
                            value="true"
                            checked={usaBateria}
                            onCheckedChange={(checked) => setUsaBateria(checked === true)}
                        />
                        <Label htmlFor="usa_bateria" className="flex-1 py-2.5 text-base font-normal md:text-sm">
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
                            defaultValue={item?.intervalo_carga_dias ?? 30}
                            error={errors.intervalo_carga_dias}
                            required
                        />
                    )}
                    <Button type="submit" size="lg" disabled={processing} className="w-full">
                        {submitLabel}
                    </Button>
                </>
            )}
        </Form>
    );
}
