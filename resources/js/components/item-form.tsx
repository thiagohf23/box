import { Form } from '@inertiajs/react';
import { Camera, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import Field from '@/components/field';
import PhotoCapture from '@/components/photo-capture';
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
    fotoInicial?: File | null;
    fotoUrl?: string | null;
    onSuccess?: () => void;
}

function putFileInInput(input: HTMLInputElement | null, file: File | null) {
    if (!input) {
        return;
    }

    const transfer = new DataTransfer();
    if (file) {
        transfer.items.add(file);
    }
    input.files = transfer.files;
}

export default function ItemForm({
    action,
    method,
    item,
    lugares,
    categorias,
    submitLabel,
    fotoInicial,
    fotoUrl,
    onSuccess,
}: Props) {
    const initialLugar = String(item?.lugar_id ?? '');
    const initialOrganizador = String(item?.organizador_id ?? '');
    const initialCategoria = String(item?.categoria_id ?? '');
    const [usaBateria, setUsaBateria] = useState(item?.usa_bateria ?? false);
    const [lugarId, setLugarId] = useState(initialLugar);
    const [organizadorId, setOrganizadorId] = useState(initialOrganizador);
    const [categoriaId, setCategoriaId] = useState(initialCategoria);
    const [fotoPreview, setFotoPreview] = useState<string | null>(null);
    const [removerFoto, setRemoverFoto] = useState(false);
    const [capturing, setCapturing] = useState(false);
    const fotoInputRef = useRef<HTMLInputElement>(null);
    const lugarSelecionado = lugares.find((lugar) => String(lugar.id) === lugarId);
    const organizadores = lugarSelecionado?.organizadores ?? [];
    const organizadorSelecionado = organizadores.find((organizador) => String(organizador.id) === organizadorId);
    const categoriaSelecionada = categorias.find((categoria) => String(categoria.id) === categoriaId);
    const preview = fotoPreview ?? (removerFoto ? null : (fotoUrl ?? null));

    useEffect(() => {
        if (!fotoInicial) {
            return;
        }

        putFileInInput(fotoInputRef.current, fotoInicial);
        setFotoPreview(URL.createObjectURL(fotoInicial));
    }, [fotoInicial]);

    useEffect(() => {
        return () => {
            if (fotoPreview) {
                URL.revokeObjectURL(fotoPreview);
            }
        };
    }, [fotoPreview]);

    function applyPhoto(file: File) {
        putFileInInput(fotoInputRef.current, file);
        setFotoPreview(URL.createObjectURL(file));
        setRemoverFoto(false);
    }

    function removePhoto() {
        putFileInInput(fotoInputRef.current, null);
        setFotoPreview(null);
        setRemoverFoto(Boolean(fotoUrl));
    }

    return (
        <>
            <Form
                action={action}
                method={method}
                resetOnSuccess
                onSuccess={() => {
                    setUsaBateria(item?.usa_bateria ?? false);
                    setLugarId(initialLugar);
                    setOrganizadorId(initialOrganizador);
                    setCategoriaId(initialCategoria);
                    putFileInInput(fotoInputRef.current, null);
                    setFotoPreview(null);
                    setRemoverFoto(false);
                    onSuccess?.();
                }}
                className="flex flex-col gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        {item && <input type="hidden" name="quantidade_original" value={item.quantidade} />}
                        <div className="flex flex-col gap-2" role="group" aria-labelledby="item-foto-label">
                            <span id="item-foto-label" className="text-sm font-medium">
                                Foto
                            </span>
                            {preview ? (
                                <>
                                    <img
                                        src={preview}
                                        alt="Foto do item"
                                        className="bg-muted aspect-[4/3] w-full rounded-xl object-cover"
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button type="button" variant="outline" onClick={() => setCapturing(true)}>
                                            <Camera aria-hidden="true" /> Trocar foto
                                        </Button>
                                        <Button type="button" variant="outline" onClick={removePhoto}>
                                            <Trash2 aria-hidden="true" /> Remover foto
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <Button type="button" variant="outline" size="lg" onClick={() => setCapturing(true)}>
                                    <Camera aria-hidden="true" /> Adicionar foto
                                </Button>
                            )}
                            {errors.foto && (
                                <p role="alert" className="text-destructive text-xs font-medium">
                                    {errors.foto}
                                </p>
                            )}
                            <input
                                ref={fotoInputRef}
                                type="file"
                                name="foto"
                                accept="image/*"
                                className="sr-only"
                                tabIndex={-1}
                            />
                            {removerFoto && <input type="hidden" name="remover_foto" value="true" />}
                        </div>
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
                                    ...organizadores.map((organizador) => ({
                                        value: organizador.id,
                                        label: organizador.nome,
                                    })),
                                ]}
                                error={errors.organizador_id}
                                cor={organizadorSelecionado?.cor}
                            />
                        )}
                        <SelectField
                            label="Categoria"
                            name="categoria_id"
                            value={categoriaId}
                            onChange={(event) => setCategoriaId(event.target.value)}
                            options={[
                                { value: '', label: 'Sem categoria' },
                                ...categorias.map((categoria) => ({ value: categoria.id, label: categoria.nome })),
                            ]}
                            error={errors.categoria_id}
                            cor={categoriaSelecionada?.cor}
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
            <PhotoCapture open={capturing} onOpenChange={setCapturing} onSave={applyPhoto} />
        </>
    );
}
