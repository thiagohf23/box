import { ChevronRight } from 'lucide-react';
import { m, useInView, useReducedMotion } from 'motion/react';
import { Fragment, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

interface StoredItem {
    name: string;
    path: string[];
    /** Box position in caixas-qr.webp, in percent of the photo. x and y use container units to move by transform. */
    area: { x: string; y: string; width: string; height: string };
}

const ITEMS: StoredItem[] = [
    {
        name: 'Furadeira',
        path: ['Casa', 'Estante', 'Caixa de ferramentas'],
        area: { x: '48.2cqw', y: '29.8cqh', width: '20.7%', height: '31.8%' },
    },
    {
        name: 'Enfeites de Natal',
        path: ['Casa', 'Estante', 'Caixa branca'],
        area: { x: '26cqw', y: '59.8cqh', width: '17.4%', height: '20.7%' },
    },
    {
        name: 'Carregador',
        path: ['Casa', 'Estante', 'Caixa de eletrônicos'],
        area: { x: '26.4cqw', y: '5.6cqh', width: '17.1%', height: '16.9%' },
    },
    {
        name: 'Documentos',
        path: ['Casa', 'Estante', 'Caixa pequena'],
        area: { x: '46.1cqw', y: '64.5cqh', width: '16.8%', height: '18.6%' },
    },
];

const WHOLE_PHOTO = { x: '0cqw', y: '0cqh', width: '100%', height: '100%' };

const CORNERS = [
    '-top-1 -left-1 rounded-tl-lg border-t-3 border-l-3',
    '-top-1 -right-1 rounded-tr-lg border-t-3 border-r-3',
    '-bottom-1 -left-1 rounded-bl-lg border-b-3 border-l-3',
    '-right-1 -bottom-1 rounded-br-lg border-r-3 border-b-3',
];

export default function ItemFinderDemo() {
    const reduced = useReducedMotion() ?? false;
    const photoRef = useRef<HTMLDivElement>(null);
    const inView = useInView(photoRef, { once: true, amount: 0.6 });
    const [selected, setSelected] = useState(ITEMS[0]);
    const [photoLoaded, setPhotoLoaded] = useState(false);
    const highlighted = inView && photoLoaded;

    return (
        <div className="flex flex-col gap-4">
            <div role="group" aria-label="Itens de exemplo" className="flex flex-wrap gap-2">
                {ITEMS.map((item) => (
                    <Button
                        key={item.name}
                        type="button"
                        variant={item === selected ? 'brand' : 'outline'}
                        aria-pressed={item === selected}
                        onClick={() => setSelected(item)}
                    >
                        {item.name}
                    </Button>
                ))}
            </div>
            <figure className="bg-card ring-foreground/10 flex flex-col overflow-hidden rounded-2xl ring-1">
                <div ref={photoRef} className="bg-muted relative aspect-[4/3] w-full overflow-hidden sm:aspect-video">
                    {/* Keeps the photo's own ratio, so the highlight stays on the box however the frame crops it. */}
                    <div className="[container-type:size] absolute right-0 aspect-[3/2] h-full sm:-top-[3%] sm:h-auto sm:w-full">
                        <img
                            src="/landing/caixas-qr.webp"
                            alt="Pessoa de costas diante de uma estante com caixas etiquetadas, segurando um celular que mostra a lista de itens com fotos."
                            width={1536}
                            height={1024}
                            loading="lazy"
                            decoding="async"
                            onLoad={() => setPhotoLoaded(true)}
                            className="h-full w-full"
                        />
                        <m.div
                            aria-hidden="true"
                            initial={{ ...WHOLE_PHOTO, opacity: 0 }}
                            animate={highlighted ? { ...selected.area, opacity: 1 } : { ...WHOLE_PHOTO, opacity: 0 }}
                            transition={
                                reduced ? { duration: 0 } : { type: 'spring', stiffness: 130, damping: 20, mass: 0.9 }
                            }
                            className="pointer-events-none absolute top-0 left-0 rounded-lg shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]"
                        >
                            <m.div
                                key={selected.name}
                                initial={reduced ? false : { scale: 1.25 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.12 }}
                                className="absolute inset-0"
                            >
                                {CORNERS.map((corner) => (
                                    <span key={corner} className={`border-brand absolute size-4 sm:size-6 ${corner}`} />
                                ))}
                            </m.div>
                        </m.div>
                    </div>
                </div>
                <figcaption aria-live="polite" className="flex min-h-19 flex-col justify-center gap-1 px-4 py-3">
                    <span className="text-sm font-medium sm:text-base">{selected.name}</span>
                    <span className="text-muted-foreground flex flex-wrap items-center gap-1 text-sm">
                        {selected.path.map((place, index) => (
                            <Fragment key={place}>
                                {index > 0 && <ChevronRight className="size-3.5" aria-hidden="true" />}
                                {place}
                            </Fragment>
                        ))}
                    </span>
                </figcaption>
            </figure>
        </div>
    );
}
