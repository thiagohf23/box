import { Camera, CameraOff, Check, Crop, ImagePlus, RefreshCw } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
    type ChangeEvent,
    type PointerEvent as ReactPointerEvent,
    type Ref,
} from 'react';

import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

type FocusTarget = () => HTMLButtonElement | null;

export interface PhotoCaptureHandle {
    openCamera: (focusTarget: FocusTarget) => void;
    chooseFromGallery: (focusTarget: FocusTarget) => void;
}

interface Props {
    ref: Ref<PhotoCaptureHandle>;
    onSave: (file: File) => void;
    onSkip?: () => void;
    restoreFocusOnSave?: boolean;
}

interface CropRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

interface Photo {
    url: string;
}

type CameraState = 'starting' | 'ready' | 'error';
type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';
type Corner = Exclude<DragMode, 'move'>;

const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1 };
const MIN_CROP = 0.08;
const MAX_SIDE = 1600;

const CORNERS: { mode: Corner; className: string }[] = [
    { mode: 'nw', className: 'cursor-nwse-resize items-start justify-start' },
    { mode: 'ne', className: 'cursor-nesw-resize items-start justify-end' },
    { mode: 'sw', className: 'cursor-nesw-resize items-end justify-start' },
    { mode: 'se', className: 'cursor-nwse-resize items-end justify-end' },
];

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

function cameraErrorMessage(error: unknown): string {
    if (error instanceof DOMException) {
        if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
            return 'Permissão da câmera negada. Escolha uma foto ou use a câmera do aparelho.';
        }
        if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
            return 'Nenhuma câmera encontrada neste dispositivo.';
        }
        if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
            return 'A câmera está em uso por outro aplicativo.';
        }
    }

    return 'Não foi possível abrir a câmera.';
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('image'));
        image.src = url;
    });
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

function cornerStyle(mode: Corner, crop: CropRect): React.CSSProperties {
    const right = (1 - crop.x - crop.w) * 100;
    const bottom = (1 - crop.y - crop.h) * 100;
    const left = crop.x * 100;
    const top = crop.y * 100;

    switch (mode) {
        case 'nw':
            return { left: `${left}%`, top: `${top}%` };
        case 'ne':
            return { right: `${right}%`, top: `${top}%` };
        case 'sw':
            return { left: `${left}%`, bottom: `${bottom}%` };
        case 'se':
            return { right: `${right}%`, bottom: `${bottom}%` };
    }
}

export default function PhotoCapture({ ref, onSave, onSkip, restoreFocusOnSave = true }: Props) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const overlayRef = useRef<HTMLDivElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const dragRef = useRef<{
        mode: DragMode;
        startX: number;
        startY: number;
        bounds: DOMRect;
        crop: CropRect;
    } | null>(null);
    const sessionRef = useRef(0);
    const galleryInputRef = useRef<HTMLInputElement>(null);
    const deviceCameraInputRef = useRef<HTMLInputElement>(null);
    const focusTargetRef = useRef<FocusTarget | null>(null);

    const [mode, setMode] = useState<'camera' | 'gallery' | null>(null);
    const [cameraState, setCameraState] = useState<CameraState>('starting');
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [photo, setPhoto] = useState<Photo | null>(null);
    const [crop, setCrop] = useState<CropRect>(FULL_CROP);
    const [cropping, setCropping] = useState(false);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const [readingGallery, setReadingGallery] = useState(false);
    const [saving, setSaving] = useState(false);
    const fromGallery = mode === 'gallery';
    const showCamera = mode === 'camera' && !photo;

    const chooseFromGallery = useCallback(() => {
        galleryInputRef.current?.click();
    }, []);

    useImperativeHandle(
        ref,
        () => ({
            openCamera(focusTarget) {
                focusTargetRef.current = focusTarget;
                setMode('camera');
            },
            chooseFromGallery(focusTarget) {
                focusTargetRef.current = focusTarget;
                chooseFromGallery();
            },
        }),
        [chooseFromGallery],
    );

    const stopStream = useCallback(() => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
    }, []);

    function close() {
        sessionRef.current += 1;
        stopStream();
        imageRef.current = null;
        dragRef.current = null;
        setMode(null);
        setPhoto(null);
        setCrop(FULL_CROP);
        setPhotoError(null);
        setCameraError(null);
        setCameraState('starting');
        setReadingGallery(false);
    }

    useEffect(() => {
        return () => {
            sessionRef.current += 1;
        };
    }, []);

    useEffect(() => {
        return () => {
            if (photo) {
                URL.revokeObjectURL(photo.url);
            }
        };
    }, [photo]);

    useEffect(() => {
        if (!showCamera) {
            return;
        }

        let cancelled = false;

        async function start() {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCameraState('error');
                setCameraError('Este navegador não permite abrir a câmera aqui. Escolha uma foto.');
                return;
            }

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: 'environment' } },
                    audio: false,
                });

                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                streamRef.current = stream;
                const video = videoRef.current;
                if (video) {
                    video.srcObject = stream;
                    try {
                        await video.play();
                    } catch {
                        // O vídeo começa a tocar quando os metadados chegam.
                    }
                }
                if (!cancelled) {
                    setCameraState('ready');
                }
            } catch (error) {
                if (cancelled) {
                    return;
                }
                setCameraState('error');
                setCameraError(cameraErrorMessage(error));
            }
        }

        void start();

        return () => {
            cancelled = true;
            stopStream();
        };
    }, [showCamera, attempt, stopStream]);

    async function loadFile(file: File, fromGallery = false) {
        const session = ++sessionRef.current;
        const url = URL.createObjectURL(file);

        try {
            const image = await loadImage(url);
            if (session !== sessionRef.current) {
                URL.revokeObjectURL(url);
                return;
            }
            imageRef.current = image;
            setPhoto({ url });
            setCrop(FULL_CROP);
            setPhotoError(null);
        } catch {
            URL.revokeObjectURL(url);
            if (session === sessionRef.current) {
                setPhotoError(
                    fromGallery
                        ? 'Não foi possível abrir esta imagem. Escolha outra foto, por exemplo, em JPG ou PNG.'
                        : 'Não foi possível ler essa imagem. Tente outra foto.',
                );
            }
        } finally {
            if (fromGallery && session === sessionRef.current) {
                setReadingGallery(false);
            }
        }
    }

    async function capture() {
        const video = videoRef.current;
        if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
            return;
        }

        const session = sessionRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        if (!context) {
            setPhotoError('Não foi possível tirar a foto. Tente novamente.');
            return;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await canvasBlob(canvas, 0.92);
        if (session !== sessionRef.current) {
            return;
        }
        if (!blob) {
            setPhotoError('Não foi possível tirar a foto. Tente novamente.');
            return;
        }

        await loadFile(new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    }

    function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }
        const directGallery = mode !== 'camera';
        if (directGallery) {
            setMode('gallery');
            setPhotoError(null);
            setReadingGallery(true);
        }
        void loadFile(file, directGallery);
    }

    function retake() {
        sessionRef.current += 1;
        imageRef.current = null;
        dragRef.current = null;
        setPhoto(null);
        setCrop(FULL_CROP);
        setPhotoError(null);
        setCameraError(null);
        setCameraState('starting');
    }

    async function savePhoto() {
        const image = imageRef.current;
        if (!image || readingGallery || saving) {
            return;
        }

        const session = sessionRef.current;
        setSaving(true);

        try {
            const naturalWidth = image.naturalWidth;
            const naturalHeight = image.naturalHeight;
            const sourceX = Math.min(Math.max(Math.round(crop.x * naturalWidth), 0), naturalWidth - 1);
            const sourceY = Math.min(Math.max(Math.round(crop.y * naturalHeight), 0), naturalHeight - 1);
            const sourceW = Math.max(1, Math.min(Math.round(crop.w * naturalWidth), naturalWidth - sourceX));
            const sourceH = Math.max(1, Math.min(Math.round(crop.h * naturalHeight), naturalHeight - sourceY));
            const scale = Math.min(1, MAX_SIDE / Math.max(sourceW, sourceH));
            const targetW = Math.max(1, Math.round(sourceW * scale));
            const targetH = Math.max(1, Math.round(sourceH * scale));

            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const context = canvas.getContext('2d');
            if (!context) {
                throw new Error('canvas');
            }

            // JPEG has no transparency, and an empty canvas would turn it black.
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, targetW, targetH);
            context.drawImage(image, sourceX, sourceY, sourceW, sourceH, 0, 0, targetW, targetH);
            const blob = await canvasBlob(canvas, 0.9);
            if (session !== sessionRef.current) {
                return;
            }
            if (!blob) {
                throw new Error('blob');
            }

            const file = new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' });
            setSaving(false);
            onSave(file);
            if (!restoreFocusOnSave) {
                focusTargetRef.current = null;
            }
            close();
        } catch {
            setSaving(false);
            setPhotoError('Não foi possível salvar a foto. Tente novamente.');
        }
    }

    function beginDrag(event: ReactPointerEvent<HTMLElement>, mode: DragMode) {
        const overlay = overlayRef.current;
        if (!overlay) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        overlay.setPointerCapture(event.pointerId);
        dragRef.current = {
            mode,
            startX: event.clientX,
            startY: event.clientY,
            bounds: overlay.getBoundingClientRect(),
            crop,
        };
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const drag = dragRef.current;
        if (!drag || drag.bounds.width === 0 || drag.bounds.height === 0) {
            return;
        }

        const dx = (event.clientX - drag.startX) / drag.bounds.width;
        const dy = (event.clientY - drag.startY) / drag.bounds.height;
        const { x, y, w, h } = drag.crop;

        if (drag.mode === 'move') {
            setCrop({ x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h });
            return;
        }

        let left = x;
        let top = y;
        let right = x + w;
        let bottom = y + h;

        if (drag.mode === 'nw' || drag.mode === 'sw') {
            left = clamp(x + dx, 0, right - MIN_CROP);
        }
        if (drag.mode === 'ne' || drag.mode === 'se') {
            right = clamp(x + w + dx, left + MIN_CROP, 1);
        }
        if (drag.mode === 'nw' || drag.mode === 'ne') {
            top = clamp(y + dy, 0, bottom - MIN_CROP);
        }
        if (drag.mode === 'sw' || drag.mode === 'se') {
            bottom = clamp(y + h + dy, top + MIN_CROP, 1);
        }

        setCrop({ x: left, y: top, w: right - left, h: bottom - top });
    }

    function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
        if (!dragRef.current) {
            return;
        }
        dragRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    useEffect(() => {
        setCropping(false);
    }, [photo]);

    return (
        <Sheet
            open={mode !== null}
            onOpenChange={(next) => {
                if (!next && !saving) {
                    close();
                }
            }}
        >
            <input ref={galleryInputRef} type="file" accept="image/*" hidden onChange={handleFileInput} />
            <SheetContent
                className={cn('data-[state=closed]:animate-none', showCamera && 'h-[92svh]')}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    const target = focusTargetRef.current?.();
                    focusTargetRef.current = null;
                    target?.focus();
                }}
            >
                <SheetHeader>
                    <SheetTitle>{showCamera ? 'Tirar foto' : cropping ? 'Recortar foto' : 'Usar foto'}</SheetTitle>
                    <SheetDescription>
                        {showCamera
                            ? 'Enquadre o item e toque para tirar a foto.'
                            : photo
                              ? cropping
                                  ? 'Arraste a área ou os cantos para cortar.'
                                  : 'Confirme em 1 toque ou ajuste o recorte se precisar.'
                              : 'Selecione uma imagem para continuar.'}
                    </SheetDescription>
                </SheetHeader>
                <SheetBody className="flex min-h-0 flex-1 flex-col gap-3">
                    {showCamera && (
                        <>
                            <div className="relative min-h-64 flex-1 overflow-hidden rounded-2xl bg-black">
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="absolute inset-0 h-full w-full object-contain"
                                />
                                {cameraState === 'starting' && (
                                    <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white/80">
                                        Abrindo câmera…
                                    </p>
                                )}
                                {cameraState === 'error' && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white">
                                        <CameraOff className="size-8" aria-hidden="true" />
                                        <p className="text-sm">{cameraError}</p>
                                    </div>
                                )}
                            </div>
                            {photoError && (
                                <p role="alert" className="text-destructive text-sm font-medium">
                                    {photoError}
                                </p>
                            )}
                            <div className="flex flex-col gap-2">
                                {cameraState === 'ready' && (
                                    <Button
                                        type="button"
                                        size="lg"
                                        className="h-14 w-full rounded-full"
                                        onClick={() => void capture()}
                                    >
                                        <Camera aria-hidden="true" /> Tirar foto
                                    </Button>
                                )}
                                {cameraState === 'error' && (
                                    <>
                                        <Button
                                            type="button"
                                            variant="brand"
                                            size="lg"
                                            onClick={() => deviceCameraInputRef.current?.click()}
                                        >
                                            <Camera aria-hidden="true" /> Abrir câmera do aparelho
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="lg"
                                            onClick={() => {
                                                setCameraError(null);
                                                setCameraState('starting');
                                                setAttempt((value) => value + 1);
                                            }}
                                        >
                                            <RefreshCw aria-hidden="true" /> Tentar novamente
                                        </Button>
                                    </>
                                )}
                                <Button type="button" variant="outline" size="lg" onClick={chooseFromGallery}>
                                    <ImagePlus aria-hidden="true" /> Escolher da galeria
                                </Button>
                                {onSkip && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="lg"
                                        onClick={() => {
                                            focusTargetRef.current = null;
                                            close();
                                            onSkip();
                                        }}
                                    >
                                        Continuar sem foto
                                    </Button>
                                )}
                            </div>
                            <input
                                ref={deviceCameraInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                hidden
                                onChange={handleFileInput}
                            />
                        </>
                    )}

                    {fromGallery && !photo && (
                        <>
                            {readingGallery ? (
                                <p role="status" className="text-muted-foreground text-sm">
                                    Lendo imagem…
                                </p>
                            ) : (
                                <>
                                    <p role="alert" className="text-destructive text-sm font-medium">
                                        {photoError}
                                    </p>
                                    <Button type="button" variant="outline" size="lg" onClick={chooseFromGallery}>
                                        <ImagePlus aria-hidden="true" /> Escolher outra
                                    </Button>
                                </>
                            )}
                        </>
                    )}

                    {photo && (
                        <>
                            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
                                <div className="relative inline-flex max-w-full overflow-hidden rounded-xl">
                                    <img
                                        src={photo.url}
                                        alt="Prévia da foto"
                                        className="block max-h-[46svh] max-w-full touch-none select-none"
                                        draggable={false}
                                    />
                                    {cropping && (
                                        <div
                                            ref={overlayRef}
                                            className="absolute inset-0 touch-none"
                                            onPointerMove={handlePointerMove}
                                            onPointerUp={endDrag}
                                            onPointerCancel={endDrag}
                                        >
                                            <div
                                                className="absolute cursor-move border-2 border-white"
                                                style={{
                                                    left: `${crop.x * 100}%`,
                                                    top: `${crop.y * 100}%`,
                                                    width: `${crop.w * 100}%`,
                                                    height: `${crop.h * 100}%`,
                                                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
                                                }}
                                                onPointerDown={(event) => beginDrag(event, 'move')}
                                            />
                                            {CORNERS.map(({ mode, className }) => (
                                                <div
                                                    key={mode}
                                                    aria-hidden="true"
                                                    className={cn('absolute flex size-11 touch-none', className)}
                                                    style={cornerStyle(mode, crop)}
                                                    onPointerDown={(event) => beginDrag(event, mode)}
                                                >
                                                    <span className="size-7 rounded-full border-2 border-white bg-white/30" />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {cropping && (
                                    <p className="text-muted-foreground text-center text-xs">
                                        Arraste a área ou os cantos para cortar.
                                    </p>
                                )}
                            </div>
                            {photoError && (
                                <p role="alert" className="text-destructive text-sm font-medium">
                                    {photoError}
                                </p>
                            )}
                            <div className="flex flex-col gap-2">
                                <Button
                                    type="button"
                                    size="lg"
                                    variant="brand"
                                    disabled={saving || readingGallery}
                                    onClick={() => void savePhoto()}
                                >
                                    <Check aria-hidden="true" />{' '}
                                    {saving ? 'Salvando…' : cropping ? 'Aplicar e usar foto' : 'Usar foto'}
                                </Button>
                                <div className="grid grid-cols-2 gap-2">
                                    {cropping ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => {
                                                setCrop(FULL_CROP);
                                                setCropping(false);
                                            }}
                                        >
                                            Foto inteira
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={saving || readingGallery}
                                            onClick={() => setCropping(true)}
                                        >
                                            <Crop aria-hidden="true" /> Recortar
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={saving || readingGallery}
                                        onClick={fromGallery ? chooseFromGallery : retake}
                                    >
                                        <RefreshCw aria-hidden="true" />{' '}
                                        {fromGallery ? 'Escolher outra' : 'Tirar outra'}
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
