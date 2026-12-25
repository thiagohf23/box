import {
    Camera,
    ChevronLeft,
    ChevronRight,
    Download,
    ExternalLink,
    FileText,
    ImagePlus,
    Maximize2,
    Package,
    Plus,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from 'cn';

import ConfirmSheet from '@/components/confirm-sheet';
import Field from '@/components/field';
import PhotoCapture, { type PhotoCaptureHandle } from '@/components/photo-capture';
import { Button } from '@/components/ui/button';
import { deleteJson, getJson, postFormData, postJson } from '@/lib/http';
import type { Item, ItemAnexoView } from '@/types';

const MAX_FOTOS = 8;
const MAX_DOCS = 10;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

interface Props {
    item: Item;
    initialAnexos?: ItemAnexoView[];
    onVaultChanged?: () => void;
}

function formatBytes(bytes: number): string {
    if (bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ItemVault({ item, initialAnexos, onVaultChanged }: Props) {
    const [anexos, setAnexos] = useState<ItemAnexoView[]>(initialAnexos ?? []);
    const [loading, setLoading] = useState(initialAnexos === undefined);
    const [selectedFotoId, setSelectedFotoId] = useState<number | null>(null);
    const [lightbox, setLightbox] = useState(false);

    const [uploadingFoto, setUploadingFoto] = useState(false);
    const [addingPdf, setAddingPdf] = useState(false);
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [pdfTitulo, setPdfTitulo] = useState('');
    const [uploadingPdf, setUploadingPdf] = useState(false);
    const [vaultError, setVaultError] = useState<string | null>(null);
    const [vaultMessage, setVaultMessage] = useState<string | null>(null);

    const [busyAnexoId, setBusyAnexoId] = useState<number | null>(null);
    const [toDelete, setToDelete] = useState<ItemAnexoView | null>(null);

    const photoCapture = useRef<PhotoCaptureHandle>(null);
    const cameraBtnRef = useRef<HTMLButtonElement>(null);
    const galleryBtnRef = useRef<HTMLButtonElement>(null);
    const pdfInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (initialAnexos !== undefined) {
            setAnexos(initialAnexos);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setVaultError(null);
        setVaultMessage(null);

        getJson<ItemAnexoView[]>(`/app/itens/${item.id}/anexos`)
            .then((data) => {
                if (!cancelled) {
                    setAnexos(data);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setAnexos([]);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [item.id, initialAnexos]);

    const fotos = anexos.filter((anexo) => anexo.tipo === 'foto');
    const documentos = anexos.filter((anexo) => anexo.tipo === 'documento');

    const activeFoto =
        fotos.find((foto) => foto.id === selectedFotoId) ?? fotos.find((foto) => foto.eh_capa) ?? fotos[0] ?? null;
    const activeFotoIndex = activeFoto ? fotos.findIndex((f) => f.id === activeFoto.id) : -1;

    useEffect(() => {
        if (!lightbox) return;

        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setLightbox(false);
            } else if (event.key === 'ArrowRight' && fotos.length > 1) {
                const next = fotos[(activeFotoIndex + 1) % fotos.length];
                if (next) setSelectedFotoId(next.id);
            } else if (event.key === 'ArrowLeft' && fotos.length > 1) {
                const prev = fotos[(activeFotoIndex - 1 + fotos.length) % fotos.length];
                if (prev) setSelectedFotoId(prev.id);
            }
        }

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [lightbox, fotos, activeFotoIndex]);

    async function handleAddPhoto(file: File) {
        setUploadingFoto(true);
        setVaultError(null);
        setVaultMessage(null);

        try {
            const form = new FormData();
            form.append('arquivo', file);
            const res = await postFormData<{ anexo: ItemAnexoView; message: string }>(
                `/app/itens/${item.id}/anexos`,
                form,
            );

            if (!res.ok) {
                setVaultError(res.errors.arquivo ?? res.message);
                return;
            }

            setAnexos((prev) => [...prev, res.data.anexo]);
            setSelectedFotoId(res.data.anexo.id);
            setVaultMessage(res.data.message);
            onVaultChanged?.();
        } finally {
            setUploadingFoto(false);
        }
    }

    async function handleAddPdf() {
        if (!pdfFile || uploadingPdf) return;
        if (pdfFile.size > MAX_PDF_BYTES) {
            setVaultError('Use um PDF de até 10 MB.');
            return;
        }

        setUploadingPdf(true);
        setVaultError(null);
        setVaultMessage(null);

        try {
            const form = new FormData();
            form.append('arquivo', pdfFile);
            if (pdfTitulo.trim()) {
                form.append('titulo', pdfTitulo.trim());
            }

            const res = await postFormData<{ anexo: ItemAnexoView; message: string }>(
                `/app/itens/${item.id}/anexos`,
                form,
            );

            if (!res.ok) {
                setVaultError(res.errors.arquivo ?? res.errors.titulo ?? res.message);
                return;
            }

            setAnexos((prev) => [...prev, res.data.anexo]);
            setPdfFile(null);
            setPdfTitulo('');
            setAddingPdf(false);
            if (pdfInputRef.current) pdfInputRef.current.value = '';
            setVaultMessage(res.data.message);
            onVaultChanged?.();
        } finally {
            setUploadingPdf(false);
        }
    }

    async function handleSetCover(foto: ItemAnexoView) {
        if (busyAnexoId !== null) return;
        setBusyAnexoId(foto.id);
        setVaultError(null);
        setVaultMessage(null);

        try {
            const res = await postJson<{ anexos: ItemAnexoView[]; message: string }>(`/app/anexos/${foto.id}/capa`);
            if (!res.ok) {
                setVaultError(res.message);
                return;
            }
            setAnexos(res.data.anexos);
            setSelectedFotoId(foto.id);
            setVaultMessage(res.data.message);
            onVaultChanged?.();
        } finally {
            setBusyAnexoId(null);
        }
    }

    async function handleConfirmDelete() {
        if (!toDelete || busyAnexoId !== null) return;
        const target = toDelete;
        setBusyAnexoId(target.id);
        setVaultError(null);
        setVaultMessage(null);

        try {
            const res = await deleteJson<{ anexos: ItemAnexoView[]; message: string }>(`/app/anexos/${target.id}`);
            if (!res.ok) {
                setVaultError(res.message);
                return;
            }
            setAnexos(res.data.anexos);
            if (selectedFotoId === target.id) {
                setSelectedFotoId(null);
            }
            setToDelete(null);
            setVaultMessage(res.data.message);
            onVaultChanged?.();
        } finally {
            setBusyAnexoId(null);
        }
    }

    const previewUrl = activeFoto?.url ?? item.foto;

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2.5">
                {previewUrl ? (
                    <div className="relative overflow-hidden rounded-xl border">
                        <button
                            type="button"
                            onClick={() => setLightbox(true)}
                            aria-label="Ampliar foto do item"
                            className="group focus-visible:ring-ring/50 block w-full outline-none focus-visible:ring-3"
                        >
                            <img
                                src={previewUrl}
                                alt={item.nome}
                                className="bg-muted aspect-[4/3] w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                            <span className="bg-foreground/75 text-background absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium backdrop-blur">
                                <Maximize2 className="size-3" aria-hidden="true" />
                                {fotos.length > 1 ? `${activeFotoIndex + 1}/${fotos.length}` : 'Ampliar'}
                            </span>
                        </button>
                        {activeFoto?.eh_capa && fotos.length > 1 && (
                            <span className="bg-brand text-brand-foreground absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold shadow-xs">
                                <Star className="size-3 fill-current" aria-hidden="true" /> Capa
                            </span>
                        )}
                    </div>
                ) : (
                    <div className="bg-muted text-muted-foreground flex aspect-[16/7] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed">
                        <Package className="size-7 opacity-60" aria-hidden="true" />
                        <span className="text-xs">Sem fotos ainda</span>
                    </div>
                )}

                {fotos.length > 1 && (
                    <div
                        className="flex items-center gap-2 overflow-x-auto pb-1"
                        role="list"
                        aria-label="Galeria de fotos do item"
                    >
                        {fotos.map((foto, idx) => {
                            const selected = activeFoto?.id === foto.id;
                            return (
                                <button
                                    key={foto.id}
                                    type="button"
                                    role="listitem"
                                    aria-label={`Ver foto ${idx + 1}${foto.eh_capa ? ' (capa)' : ''}`}
                                    aria-pressed={selected}
                                    onClick={() => setSelectedFotoId(foto.id)}
                                    className={cn(
                                        'focus-visible:ring-ring/50 relative size-14 shrink-0 overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-3',
                                        selected ? 'border-ring' : 'border-transparent opacity-80 hover:opacity-100',
                                    )}
                                >
                                    <img
                                        src={foto.miniatura_url ?? foto.url}
                                        alt=""
                                        className="h-full w-full object-cover"
                                        loading="lazy"
                                    />
                                    {foto.eh_capa && (
                                        <span
                                            aria-hidden="true"
                                            className="bg-brand text-brand-foreground absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full"
                                        >
                                            <Star className="size-2.5 fill-current" />
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    {fotos.length < MAX_FOTOS && (
                        <>
                            <Button
                                ref={cameraBtnRef}
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={uploadingFoto}
                                onClick={() => photoCapture.current?.openCamera(() => cameraBtnRef.current)}
                            >
                                <Camera className="size-3.5" aria-hidden="true" />
                                {uploadingFoto ? 'Enviando…' : 'Nova foto'}
                            </Button>
                            <Button
                                ref={galleryBtnRef}
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={uploadingFoto}
                                onClick={() => photoCapture.current?.chooseFromGallery(() => galleryBtnRef.current)}
                            >
                                <ImagePlus className="size-3.5" aria-hidden="true" /> Galeria
                            </Button>
                        </>
                    )}
                    {activeFoto && !activeFoto.eh_capa && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyAnexoId !== null}
                            onClick={() => void handleSetCover(activeFoto)}
                        >
                            <Star className="size-3.5" aria-hidden="true" /> Definir como capa
                        </Button>
                    )}
                    {activeFoto && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyAnexoId !== null}
                            onClick={() => setToDelete(activeFoto)}
                            className="text-muted-foreground hover:text-destructive ml-auto"
                        >
                            <Trash2 className="size-3.5" aria-hidden="true" /> Remover foto
                        </Button>
                    )}
                </div>
            </div>

            {vaultError && (
                <p role="alert" className="text-destructive text-xs font-medium">
                    {vaultError}
                </p>
            )}
            {vaultMessage && !vaultError && (
                <p role="status" className="bg-ok/10 text-foreground rounded-lg px-3 py-1.5 text-xs font-medium">
                    {vaultMessage}
                </p>
            )}

            <section aria-label="Documentos PDF do item" className="flex flex-col gap-2.5 rounded-xl border p-3.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                        <span className="text-sm font-medium">
                            Documentos PDF{documentos.length > 0 ? ` (${documentos.length})` : ''}
                        </span>
                    </div>
                    {documentos.length < MAX_DOCS && (
                        <Button
                            type="button"
                            size="sm"
                            variant={addingPdf ? 'secondary' : 'outline'}
                            onClick={() => {
                                setAddingPdf((value) => !value);
                                setVaultError(null);
                            }}
                        >
                            <Plus className="size-3.5" aria-hidden="true" /> Anexar PDF
                        </Button>
                    )}
                </div>

                {addingPdf && (
                    <div className="bg-muted/40 flex flex-col gap-3 rounded-lg border p-3">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`pdf-input-${item.id}`} className="text-xs font-medium">
                                Arquivo PDF (máx. 10 MB)
                            </label>
                            <input
                                ref={pdfInputRef}
                                id={`pdf-input-${item.id}`}
                                type="file"
                                accept="application/pdf,.pdf"
                                onChange={(event) => {
                                    const file = event.target.files?.[0] ?? null;
                                    setPdfFile(file);
                                    setVaultError(null);
                                }}
                                className="file:bg-background file:border-input hover:file:bg-muted text-muted-foreground block w-full text-xs file:mr-3 file:rounded-md file:border file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-foreground"
                            />
                        </div>
                        <Field
                            label="Título (opcional)"
                            name="titulo_pdf"
                            value={pdfTitulo}
                            onChange={(event) => setPdfTitulo(event.target.value)}
                            maxLength={120}
                            placeholder="Ex.: Nota Fiscal, Manual, Certificado de Garantia"
                        />
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="brand"
                                disabled={!pdfFile || uploadingPdf}
                                onClick={() => void handleAddPdf()}
                            >
                                {uploadingPdf ? 'Enviando…' : 'Salvar documento'}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={uploadingPdf}
                                onClick={() => {
                                    setAddingPdf(false);
                                    setPdfFile(null);
                                    setPdfTitulo('');
                                }}
                            >
                                Cancelar
                            </Button>
                        </div>
                    </div>
                )}

                {loading ? (
                    <p className="text-muted-foreground text-xs">Carregando anexos…</p>
                ) : documentos.length === 0 ? (
                    <p className="text-muted-foreground text-xs">
                        Guarde notas fiscais, manuais e garantias colados neste item.
                    </p>
                ) : (
                    <ul className="divide-y rounded-lg border">
                        {documentos.map((doc) => (
                            <li key={doc.id} className="flex items-center justify-between gap-2 px-3 py-2">
                                <div className="flex min-w-0 flex-col">
                                    <span className="truncate text-sm font-medium">
                                        {doc.titulo || doc.nome_original}
                                    </span>
                                    <span className="text-muted-foreground truncate text-xs">
                                        {doc.titulo ? `${doc.nome_original}` : 'PDF'}
                                        {doc.tamanho_bytes > 0 && ` · ${formatBytes(doc.tamanho_bytes)}`}
                                    </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                    <Button asChild type="button" variant="ghost" size="icon-sm">
                                        <a
                                            href={doc.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`Abrir ${doc.titulo || doc.nome_original}`}
                                            title="Abrir PDF"
                                        >
                                            <ExternalLink className="size-3.5" aria-hidden="true" />
                                        </a>
                                    </Button>
                                    <Button asChild type="button" variant="ghost" size="icon-sm">
                                        <a
                                            href={doc.download_url}
                                            aria-label={`Baixar ${doc.titulo || doc.nome_original}`}
                                            title="Baixar PDF"
                                        >
                                            <Download className="size-3.5" aria-hidden="true" />
                                        </a>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        disabled={busyAnexoId !== null}
                                        aria-label={`Remover ${doc.titulo || doc.nome_original}`}
                                        className="text-muted-foreground hover:text-destructive"
                                        onClick={() => setToDelete(doc)}
                                    >
                                        <Trash2 className="size-3.5" aria-hidden="true" />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <PhotoCapture ref={photoCapture} onSave={(file) => void handleAddPhoto(file)} />

            <ConfirmSheet
                open={toDelete !== null}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={
                    toDelete?.tipo === 'documento'
                        ? `Remover "${toDelete.titulo || toDelete.nome_original}"?`
                        : 'Remover esta foto?'
                }
                description="O arquivo será apagado permanentemente deste item."
                confirmLabel="Remover"
                pending={busyAnexoId !== null}
                onConfirm={() => void handleConfirmDelete()}
            />

            {lightbox && previewUrl && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Foto ampliada de ${item.nome}`}
                    onClick={() => setLightbox(false)}
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
                >
                    <button
                        type="button"
                        aria-label="Fechar foto ampliada"
                        onClick={() => setLightbox(false)}
                        className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                    >
                        <X className="size-5" aria-hidden="true" />
                    </button>

                    {fotos.length > 1 && (
                        <>
                            <button
                                type="button"
                                aria-label="Foto anterior"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    const prev = fotos[(activeFotoIndex - 1 + fotos.length) % fotos.length];
                                    if (prev) setSelectedFotoId(prev.id);
                                }}
                                className="absolute left-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                            >
                                <ChevronLeft className="size-6" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                aria-label="Próxima foto"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    const next = fotos[(activeFotoIndex + 1) % fotos.length];
                                    if (next) setSelectedFotoId(next.id);
                                }}
                                className="absolute right-4 flex size-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                            >
                                <ChevronRight className="size-6" aria-hidden="true" />
                            </button>
                        </>
                    )}

                    <img
                        src={previewUrl}
                        alt={item.nome}
                        onClick={(event) => event.stopPropagation()}
                        className="max-h-[88svh] max-w-full rounded-xl object-contain"
                    />
                </div>
            )}
        </div>
    );
}
