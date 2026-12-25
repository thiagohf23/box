import { ArrowUp } from 'lucide-react';
import { AnimatePresence, m, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { useState } from 'react';

interface ScrollToTopProps {
    /** Element that receives focus, so keyboard users also return to the top. */
    focusId: string;
}

export default function ScrollToTop({ focusId }: ScrollToTopProps) {
    const reduced = useReducedMotion() ?? false;
    const { scrollY, scrollYProgress } = useScroll();
    const [visible, setVisible] = useState(false);

    useMotionValueEvent(scrollY, 'change', (latest) => setVisible(latest > window.innerHeight * 0.6));

    const goToTop = () => {
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
        document.getElementById(focusId)?.focus({ preventScroll: true });
    };

    return (
        <AnimatePresence>
            {visible && (
                <m.button
                    type="button"
                    aria-label="Voltar ao topo"
                    onClick={goToTop}
                    initial={reduced ? false : { opacity: 0, scale: 0.6, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 16 }}
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 26 }}
                    className="group bg-card text-foreground focus-visible:ring-ring/50 fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex size-12 items-center justify-center rounded-full shadow-lg outline-none focus-visible:ring-3 sm:right-6"
                >
                    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className="absolute inset-0 -rotate-90">
                        <circle cx="24" cy="24" r="22" strokeWidth="3" className="stroke-border" />
                        <m.circle
                            cx="24"
                            cy="24"
                            r="22"
                            strokeWidth="3"
                            className="stroke-brand"
                            style={{ pathLength: scrollYProgress }}
                        />
                    </svg>
                    <ArrowUp
                        aria-hidden="true"
                        className="size-5 transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none"
                    />
                </m.button>
            )}
        </AnimatePresence>
    );
}
