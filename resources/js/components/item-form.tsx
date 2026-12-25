import { Form } from '@inertiajs/react';
import { Camera, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import ColorField from '@/components/color-field';
import Field from '@/components/field';
import PhotoCapture, { type PhotoCaptureHandle } from '@/components/photo-capture';
import QuantityStepper from '@/components/quantity-stepper';
import SelectField from '@/components/select-field';
import TextareaField from '@/components/textarea-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { postJson } from '@/lib/http';
import { ESTADOS, type CategoriaView, type Item, type LugarView, type OrganizadorView } from '@/types';

interface Props {
    ambienteId: number;
    action: string;
    method: 'post' | 'put';
    item?: Item;
    defaultNome?: string;
    retornarPara?: string | null;
    lugares: LugarView[];
    categorias: CategoriaView[];
    submitLabel: string;
    fotoInicial?: File | null;
    fotoUrl?: string | null;
    allowSaveAndAddAnother?: boolean;
    onSuccess?: () => void;
}

type InlineKind = 'lugar' | 'organizador' | 'categoria';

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

function mergeById<T extends { id: number; nome: string }>(base: T[], added: T[]): T[] {
    const map = new Map<number, T>();
    for (const entry of base) {
        map.set(entry.id, entry);
    }
    for (const entry of added) {
        if (!map.has(entry.id)) {
            map.set(entry.id, entry);
        }
    }
    return [...map.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export default function ItemForm({
    ambienteId,
    action,
    method,
    item,
    defaultNome = '',
    retornarPara,
    lugares: propLugares,
    categorias: propCategorias,
    submitLabel,
    fotoInicial,
    fotoUrl,
    allowSaveAndAddAnother = false,
    onSuccess,
}: Props) {
    const initialLugar = String(item?.lugar_id ?? '');
    const initialOrganizador = String(item?.organizador_id ?? '');
    const initialCategoria = String(item?.categoria_id ?? '');

    const [addedLugares, setAddedLugares] = useState<LugarView[]>([]);
    const [addedOrganizadores, setAddedOrganizadores] = useState<Record<number, OrganizadorView[]>>({});
    const [addedCategorias, setAddedCategorias] = useState<CategoriaView[]>([]);

    const lugares = mergeById(propLugares, addedLugares).map((lugar) => ({
        ...lugar,
        organizadores: mergeById(lugar.organizadores, addedOrganizadores[lugar.id] ?? []),
    }));
    const categorias = mergeById(propCategorias, addedCategorias);

    const [usaBateria, setUsaBateria] = useState(item?.usa_bateria ?? false);
    const [lugarId, setLugarId] = useState(initialLugar);
    const [organizadorId, setOrganizadorId] = useState(initialOrganizador);
    const [categoriaId, setCategoriaId] = useState(initialCategoria);
    const [quantidade, setQuantidade] = useState(item?.quantidade ?? 1);
    const [fotoPreview, setFotoPreview] = useState<string | null>(null);
    const [removerFoto, setRemoverFoto] = useState(false);
    const [formEpoch, setFormEpoch] = useState(0);

    const [inlineKind, setInlineKind] = useState<InlineKind | null>(null);
    const [inlineNome, setInlineNome] = useState('');
    const [inlineCor, setInlineCor] = useState<string | null>(null);
    const [inlineError, setInlineError] = useState<string | null>(null);
    const [inlinePending, setInlinePending] = useState(false);

    const keepOpenRef = useRef(false);
    const nomeInputRef = useRef<HTMLInputElement>(null);
    const photoCapture = useRef<PhotoCaptureHandle>(null);
    const fotoInputRef = useRef<HTMLInputElement>(null);
    const cameraButtonRef = useRef<HTMLButtonElement>(null);
    const galleryButtonRef = useRef<HTMLButtonElement>(null);

    const lugarSelecionado = lugares.find((lugar) => String(lugar.id) === lugarId);
    const organizadores = lugarSelecionado?.organizadores ?? [];
    const organizadorSelecionado = organizadores.find((organizador) => String(organizador.id) === organizadorId);
    const categoriaSelecionada = categorias.find((categoria) => String(categoria.id) === categoriaId);
    const preview = fotoPreview ?? (removerFoto ? null : (fotoUrl ?? null));

    useEffect(() => {
        if (item) {
            setQuantidade(item.quantidade);
        }
    }, [item?.id, item?.quantidade]);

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

    function openInline(kind: InlineKind) {
        setInlineKind(kind);
        setInlineNome('');
        setInlineCor(null);
        setInlineError(null);
    }

    async function saveInline() {
        if (!inlineKind || inlinePending) {
            return;
        }

        const nome = inlineNome.trim();
        if (!nome) {
            setInlineError('Informe um nome.');
            return;
        }

        setInlinePending(true);
        setInlineError(null);

        try {
            if (inlineKind === 'lugar') {
                const res = await postJson<LugarView>(`/app/ambientes/${ambienteId}/lugares`, {
                    nome,
                    cor: inlineCor,
                });
                if (!res.ok) {
                    setInlineError(res.errors.nome ?? res.errors.cor ?? res.message);
                    return;
                }
                setAddedLugares((prev) => [...prev, res.data]);
                setLugarId(String(res.data.id));
                setOrganizadorId('');
                setInlineKind(null);
            } else if (inlineKind === 'organizador' && lugarId) {
                const numericLugarId = Number(lugarId);
                const res = await postJson<OrganizadorView>(`/app/lugares/${numericLugarId}/organizadores`, {
                    nome,
                    cor: inlineCor,
                });
                if (!res.ok) {
                    setInlineError(res.errors.nome ?? res.errors.cor ?? res.message);
                    return;
                }
                setAddedOrganizadores((prev) => ({
                    ...prev,
                    [numericLugarId]: [...(prev[numericLugarId] ?? []), res.data],
                }));
                setOrganizadorId(String(res.data.id));
                setInlineKind(null);
            } else if (inlineKind === 'categoria') {
                const res = await postJson<CategoriaView>(`/app/ambientes/${ambienteId}/categorias`, {
                    nome,
                    cor: inlineCor,
                });
                if (!res.ok) {
                    setInlineError(res.errors.nome ?? res.errors.cor ?? res.message);
                    return;
                }
                setAddedCategorias((prev) => [...prev, res.data]);
                setCategoriaId(String(res.data.id));
                setInlineKind(null);
            }
        } finally {
            setInlinePending(false);
        }
    }

    return (
        <>
            <Form
                key={formEpoch}
                action={action}
                method={method}
                resetOnSuccess
                onSuccess={() => {
                    const keepOpen = keepOpenRef.current;
                    keepOpenRef.current = false;

                    putFileInInput(fotoInputRef.current, null);
                    setFotoPreview(null);
                    setRemoverFoto(false);

                    if (keepOpen) {
                        setUsaBateria(false);
                        setQuantidade(1);
                        setFormEpoch((value) => value + 1);
                        window.setTimeout(() => nomeInputRef.current?.focus(), 20);
                        return;
                    }

                    setUsaBateria(item?.usa_bateria ?? false);
                    setLugarId(initialLugar);
                    setOrganizadorId(initialOrganizador);
                    setCategoriaId(initialCategoria);
                    setQuantidade(item?.quantidade ?? 1);
                    onSuccess?.();
                }}
                className="flex flex-col gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        {item && <input type="hidden" name="quantidade_original" value={item.quantidade} />}
                        {retornarPara && <input type="hidden" name="retornar_para" value={retornarPara} />}

                        <Field
                            ref={nomeInputRef}
                            label="Nome"
                            name="nome"
                            defaultValue={item?.nome ?? (formEpoch === 0 ? defaultNome : '')}
                            error={errors.nome}
                            maxLength={120}
                            autoFocus={!item}
                            placeholder="Ex.: Parafusadeira, Cabo USB-C…"
                            required
                        />

                        <div className="flex flex-col gap-2" role="group" aria-labelledby="item-foto-label">
                            <span id="item-foto-label" className="text-sm font-medium">
                                Foto <span className="text-muted-foreground font-normal">(opcional)</span>
                            </span>
                            {preview && (
                                <img
                                    src={preview}
                                    alt="Foto do item"
                                    className="bg-muted aspect-[4/3] w-full rounded-xl object-cover"
                                />
                            )}
                            <div className={preview ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'}>
                                <Button
                                    ref={cameraButtonRef}
                                    type="button"
                                    variant="outline"
                                    className="px-2"
                                    aria-label={preview ? 'Trocar foto pela câmera' : undefined}
                                    onClick={() => photoCapture.current?.openCamera(() => cameraButtonRef.current)}
                                >
                                    <Camera aria-hidden="true" /> {preview ? 'Câmera' : 'Tirar foto'}
                                </Button>
                                <Button
                                    ref={galleryButtonRef}
                                    type="button"
                                    variant="outline"
                                    className="px-2"
                                    aria-label={preview ? 'Trocar foto pela galeria' : undefined}
                                    onClick={() =>
                                        photoCapture.current?.chooseFromGallery(() => galleryButtonRef.current)
                                    }
                                >
                                    <ImagePlus aria-hidden="true" /> Galeria
                                </Button>
                                {preview && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="px-2"
                                        aria-label="Remover foto"
                                        onClick={removePhoto}
                                    >
                                        <Trash2 aria-hidden="true" /> Remover
                                    </Button>
                                )}
                            </div>
                            {errors.foto && (
                                <p role="alert" className="text-destructive text-xs font-medium">
                                    {errors.foto}
                                </p>
                            )}
                            <input ref={fotoInputRef} type="file" name="foto" accept="image/*" hidden />
                            {removerFoto && <input type="hidden" name="remover_foto" value="true" />}
                        </div>

                        <div className="flex flex-col gap-1">
                            <div className="flex items-end gap-2">
                                <div className="min-w-0 flex-1">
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
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Criar novo lugar"
                                    title="Criar novo lugar"
                                    onClick={() => openInline('lugar')}
                                >
                                    <Plus aria-hidden="true" />
                                </Button>
                            </div>
                        </div>

                        {lugarId && (
                            <div className="flex items-end gap-2">
                                <div className="min-w-0 flex-1">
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
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Criar novo organizador"
                                    title="Criar novo organizador"
                                    onClick={() => openInline('organizador')}
                                >
                                    <Plus aria-hidden="true" />
                                </Button>
                            </div>
                        )}

                        <div className="flex items-end gap-2">
                            <div className="min-w-0 flex-1">
                                <SelectField
                                    label="Categoria"
                                    name="categoria_id"
                                    value={categoriaId}
                                    onChange={(event) => setCategoriaId(event.target.value)}
                                    options={[
                                        { value: '', label: 'Sem categoria' },
                                        ...categorias.map((categoria) => ({
                                            value: categoria.id,
                                            label: categoria.nome,
                                        })),
                                    ]}
                                    error={errors.categoria_id}
                                    cor={categoriaSelecionada?.cor}
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Criar nova categoria"
                                title="Criar nova categoria"
                                onClick={() => openInline('categoria')}
                            >
                                <Plus aria-hidden="true" />
                            </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <QuantityStepper
                                label="Quantidade"
                                name="quantidade"
                                value={quantidade}
                                onChange={setQuantidade}
                                disabled={processing}
                                error={errors.quantidade}
                            />
                            <SelectField
                                label="Estado"
                                name="estado"
                                defaultValue={item?.estado ?? 'bom'}
                                options={ESTADOS}
                                error={errors.estado}
                            />
                        </div>

                        <TextareaField
                            label="Observações"
                            name="observacoes"
                            defaultValue={item?.observacoes ?? ''}
                            error={errors.observacoes}
                            maxLength={1000}
                            placeholder="Marca, voltagem, detalhes úteis para buscar depois…"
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
                                inputMode="numeric"
                                min={1}
                                max={365}
                                defaultValue={item?.intervalo_carga_dias ?? 30}
                                error={errors.intervalo_carga_dias}
                                required
                            />
                        )}

                        <div className="flex flex-col gap-2 pt-1">
                            <Button
                                type="submit"
                                size="lg"
                                variant="brand"
                                disabled={processing}
                                className="w-full"
                                onClick={() => {
                                    keepOpenRef.current = false;
                                }}
                            >
                                {processing && !keepOpenRef.current ? 'Salvando…' : submitLabel}
                            </Button>
                            {allowSaveAndAddAnother && (
                                <Button
                                    type="submit"
                                    size="lg"
                                    variant="outline"
                                    disabled={processing}
                                    className="w-full"
                                    onClick={() => {
                                        keepOpenRef.current = true;
                                    }}
                                >
                                    {processing && keepOpenRef.current ? 'Salvando…' : 'Salvar e adicionar outro'}
                                </Button>
                            )}
                        </div>
                    </>
                )}
            </Form>

            <PhotoCapture ref={photoCapture} onSave={applyPhoto} />

            <Sheet open={inlineKind !== null} onOpenChange={(open) => !inlinePending && !open && setInlineKind(null)}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            {inlineKind === 'lugar'
                                ? 'Novo lugar'
                                : inlineKind === 'organizador'
                                  ? `Novo organizador em ${lugarSelecionado?.nome ?? 'lugar'}`
                                  : 'Nova categoria'}
                        </SheetTitle>
                        <SheetDescription>Crie agora sem perder o que você já preencheu.</SheetDescription>
                    </SheetHeader>
                    <SheetBody className="flex flex-col gap-4">
                        <Field
                            label="Nome"
                            name="inline_nome"
                            value={inlineNome}
                            onChange={(event) => setInlineNome(event.target.value)}
                            error={inlineError ?? undefined}
                            maxLength={60}
                            autoFocus
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    void saveInline();
                                }
                            }}
                        />
                        <ColorField name="inline_cor" defaultValue={inlineCor} onChange={setInlineCor} />
                        <div className="flex flex-col gap-2 pt-1">
                            <Button type="button" size="lg" disabled={inlinePending} onClick={() => void saveInline()}>
                                {inlinePending ? 'Criando…' : 'Criar e selecionar'}
                            </Button>
                            <Button
                                type="button"
                                size="lg"
                                variant="outline"
                                disabled={inlinePending}
                                onClick={() => setInlineKind(null)}
                            >
                                Cancelar
                            </Button>
                        </div>
                    </SheetBody>
                </SheetContent>
            </Sheet>
        </>
    );
}
