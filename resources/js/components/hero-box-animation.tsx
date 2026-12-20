import { m, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';

interface BurstItemProps {
    x: number;
    y: number;
    restRotate: number;
    fromX: number;
    fromY: number;
    fromRotate: number;
    delay: number;
    floatAmplitude: number;
    sway: number;
    floatDuration: number;
    reduced: boolean;
    children: ReactNode;
}

function BurstItem({
    x,
    y,
    restRotate,
    fromX,
    fromY,
    fromRotate,
    delay,
    floatAmplitude,
    sway,
    floatDuration,
    reduced,
    children,
}: BurstItemProps) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <m.g
                style={{ transformOrigin: '0px 0px' }}
                initial={reduced ? false : { x: fromX, y: fromY, scale: 0.25, rotate: fromRotate, opacity: 0 }}
                animate={{ x: 0, y: 0, scale: 1, rotate: restRotate, opacity: 1 }}
                transition={
                    reduced
                        ? { duration: 0 }
                        : {
                              type: 'spring',
                              stiffness: 205,
                              damping: 13,
                              mass: 0.85,
                              delay,
                              opacity: { duration: 0.18, delay },
                          }
                }
            >
                <m.g
                    style={{ transformOrigin: '0px 0px' }}
                    animate={
                        reduced
                            ? undefined
                            : {
                                  y: [0, -floatAmplitude, 1.5, 0],
                                  rotate: [0, sway, -sway * 0.65, 0],
                              }
                    }
                    transition={
                        reduced
                            ? undefined
                            : {
                                  duration: floatDuration,
                                  delay: delay + 0.65,
                                  repeat: Infinity,
                                  ease: 'easeInOut',
                              }
                    }
                    whileHover={reduced ? undefined : { scale: 1.12, y: -5 }}
                >
                    {children}
                </m.g>
            </m.g>
        </g>
    );
}

interface SparkProps {
    x: number;
    y: number;
    fromX: number;
    fromY: number;
    delay: number;
    pulseDuration: number;
    reduced: boolean;
    children: ReactNode;
}

function BurstSpark({ x, y, fromX, fromY, delay, pulseDuration, reduced, children }: SparkProps) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <m.g
                style={{ transformOrigin: '0px 0px' }}
                initial={reduced ? false : { x: fromX, y: fromY, scale: 0, rotate: -45, opacity: 0 }}
                animate={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }}
                transition={
                    reduced
                        ? { duration: 0 }
                        : {
                              type: 'spring',
                              stiffness: 260,
                              damping: 14,
                              delay,
                              opacity: { duration: 0.2, delay },
                          }
                }
            >
                <m.g
                    style={{ transformOrigin: '0px 0px' }}
                    animate={reduced ? undefined : { scale: [1, 1.18, 0.92, 1], rotate: [0, 14, -10, 0] }}
                    transition={
                        reduced
                            ? undefined
                            : {
                                  duration: pulseDuration,
                                  delay: delay + 0.8,
                                  repeat: Infinity,
                                  ease: 'easeInOut',
                              }
                    }
                >
                    {children}
                </m.g>
            </m.g>
        </g>
    );
}

export default function HeroBoxAnimation() {
    const reduced = useReducedMotion() ?? false;
    const [cycle, setCycle] = useState(0);

    return (
        <m.button
            type="button"
            onClick={() => {
                if (!reduced) {
                    setCycle((count) => count + 1);
                }
            }}
            whileTap={reduced ? undefined : { scale: 0.985 }}
            aria-label={
                reduced
                    ? 'Ilustração de uma caixa aberta com chave inglesa, caneca, livro, planta e cabo enrolado.'
                    : 'Ilustração animada de uma caixa se abrindo com chave inglesa, caneca, livro, planta e cabo enrolado. Toque para abrir de novo.'
            }
            className="group bg-muted/40 ring-foreground/10 focus-visible:ring-ring/50 relative flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl p-3 ring-1 transition-colors outline-none hover:bg-muted/55 focus-visible:ring-3 sm:p-5"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,oklch(0.92_0.06_75_/_0.38),transparent_68%)] dark:bg-[radial-gradient(circle_at_50%_46%,oklch(0.45_0.08_75_/_0.22),transparent_68%)]"
            />

            <svg
                key={cycle}
                viewBox="0 0 420 330"
                className="relative z-10 h-auto w-full max-w-[400px] select-none"
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id="hero-box-front-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E4AE6E" />
                        <stop offset="100%" stopColor="#CC8D49" />
                    </linearGradient>
                    <linearGradient id="hero-box-flap-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F3CD97" />
                        <stop offset="100%" stopColor="#E3AC6C" />
                    </linearGradient>
                    <clipPath id="hero-box-rim-clip">
                        <rect x="0" y="0" width="420" height="206" />
                    </clipPath>
                </defs>

                {/* Ground shadow pulsing with box squash-and-stretch */}
                <g transform="translate(210 306)">
                    <m.ellipse
                        style={{ transformOrigin: '0px 0px' }}
                        cx="0"
                        cy="0"
                        rx="116"
                        ry="13"
                        fill="currentColor"
                        className="text-foreground"
                        opacity="0.1"
                        initial={reduced ? false : { scaleX: 0.9 }}
                        animate={reduced ? { scaleX: 1 } : { scaleX: [0.9, 1.1, 0.94, 1.03, 1] }}
                        transition={
                            reduced
                                ? { duration: 0 }
                                : { duration: 0.78, times: [0, 0.25, 0.55, 0.8, 1], ease: 'easeOut', delay: 0.05 }
                        }
                    />
                </g>

                {/* Box body anchored at bottom center (210, 298) for floor-glued anticipation bounce */}
                <g transform="translate(210 298)">
                    <m.g
                        style={{ transformOrigin: '0px 0px' }}
                        initial={reduced ? false : { scaleX: 0.96, scaleY: 0.96, opacity: 0.85 }}
                        animate={
                            reduced
                                ? { scaleX: 1, scaleY: 1, opacity: 1 }
                                : {
                                      scaleX: [1, 1.08, 0.94, 1.03, 1],
                                      scaleY: [1, 0.89, 1.08, 0.97, 1],
                                      opacity: 1,
                                  }
                        }
                        transition={
                            reduced
                                ? { duration: 0 }
                                : {
                                      duration: 0.78,
                                      times: [0, 0.24, 0.54, 0.8, 1],
                                      ease: 'easeOut',
                                      delay: 0.05,
                                      opacity: { duration: 0.2 },
                                  }
                        }
                    >
                        <g transform="translate(-210 -298)">
                            {/* Back lid flap swinging open around back rim hinge (210, 176) */}
                            <g transform="translate(210 176)">
                                <m.g
                                    style={{ transformOrigin: '0px 0px' }}
                                    initial={reduced ? false : { scaleY: 0.08 }}
                                    animate={{ scaleY: 1 }}
                                    transition={
                                        reduced
                                            ? { duration: 0 }
                                            : { type: 'spring', stiffness: 250, damping: 14, delay: 0.16 }
                                    }
                                >
                                    <path
                                        d="M -70 0 L -84 -42 L 84 -42 L 70 0 Z"
                                        fill="#E8B87E"
                                        stroke="#18181B"
                                        strokeWidth="3"
                                        strokeLinejoin="round"
                                    />
                                </m.g>
                            </g>

                            {/* Dark interior cavity */}
                            <path
                                d="M 120 196 L 140 176 L 280 176 L 300 196 L 300 242 L 120 242 Z"
                                fill="#8A5423"
                                stroke="#18181B"
                                strokeWidth="3"
                                strokeLinejoin="round"
                            />
                            <line x1="140" y1="176" x2="140" y2="226" stroke="#6B3E16" strokeWidth="2.2" />
                            <line x1="280" y1="176" x2="280" y2="226" stroke="#6B3E16" strokeWidth="2.2" />

                            {/* Household items bursting out from inside the box */}
                            <g clipPath="url(#hero-box-rim-clip)">
                                {/* 1. Tool (wrench) */}
                                <BurstItem
                                    x={64}
                                    y={104}
                                    restRotate={-28}
                                    fromX={138}
                                    fromY={132}
                                    fromRotate={22}
                                    delay={0.44}
                                    floatAmplitude={7.5}
                                    sway={4}
                                    floatDuration={4.2}
                                    reduced={reduced}
                                >
                                    <path
                                        d="M -7 -16 L -7 26 A 12 12 0 1 0 7 26 L 7 -16 A 16 16 0 0 0 15 -30 C 15 -37 11 -43 5 -45 L 5 -33 C 5 -29 2 -27 0 -27 C -2 -27 -5 -29 -5 -33 L -5 -45 C -11 -43 -15 -37 -15 -30 A 16 16 0 0 0 -7 -16 Z"
                                        fill="#CBD5E1"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                        strokeLinejoin="round"
                                    />
                                    <rect x="-2.5" y="-10" width="5" height="28" rx="2.5" fill="#94A3B8" />
                                    <circle cx="0" cy="36" r="5.5" fill="#FAF5EB" stroke="#18181B" strokeWidth="2.4" />
                                </BurstItem>

                                {/* 2. Ceramic mug */}
                                <BurstItem
                                    x={140}
                                    y={94}
                                    restRotate={-11}
                                    fromX={68}
                                    fromY={140}
                                    fromRotate={16}
                                    delay={0.36}
                                    floatAmplitude={6.5}
                                    sway={-3.5}
                                    floatDuration={3.8}
                                    reduced={reduced}
                                >
                                    <path
                                        d="M -20 -8 C -36 -8 -36 16 -20 16"
                                        fill="none"
                                        stroke="#18181B"
                                        strokeWidth="9.5"
                                        strokeLinecap="round"
                                    />
                                    <path
                                        d="M -20 -8 C -36 -8 -36 16 -20 16"
                                        fill="none"
                                        stroke="#E05A47"
                                        strokeWidth="4.2"
                                        strokeLinecap="round"
                                    />
                                    <rect
                                        x="-21"
                                        y="-20"
                                        width="42"
                                        height="48"
                                        rx="9"
                                        fill="#E05A47"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                    />
                                    <rect x="-19.5" y="4" width="39" height="10" fill="#FAF3E8" />
                                    <rect
                                        x="10"
                                        y="-12"
                                        width="4.5"
                                        height="22"
                                        rx="2.25"
                                        fill="#FFFFFF"
                                        opacity="0.5"
                                    />
                                    <ellipse
                                        cx="0"
                                        cy="-20"
                                        rx="21"
                                        ry="6"
                                        fill="#FAF3E8"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                    />
                                    <ellipse cx="0" cy="-20" rx="14.5" ry="3.2" fill="#5C341D" />
                                    {/* Gently rising steam curls */}
                                    <m.path
                                        d="M -6 -31 C -9 -35 -3 -39 -6 -43"
                                        fill="none"
                                        stroke="#18181B"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                        initial={reduced ? { opacity: 0.45 } : { y: 2, opacity: 0 }}
                                        animate={
                                            reduced ? { opacity: 0.45 } : { y: [2, -5, -10], opacity: [0, 0.55, 0] }
                                        }
                                        transition={
                                            reduced
                                                ? { duration: 0 }
                                                : {
                                                      duration: 2.4,
                                                      delay: 0.95,
                                                      repeat: Infinity,
                                                      ease: 'easeOut',
                                                  }
                                        }
                                    />
                                    <m.path
                                        d="M 6 -30 C 3 -34 9 -38 6 -42"
                                        fill="none"
                                        stroke="#18181B"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                        initial={reduced ? { opacity: 0.45 } : { y: 2, opacity: 0 }}
                                        animate={
                                            reduced ? { opacity: 0.45 } : { y: [2, -5, -10], opacity: [0, 0.55, 0] }
                                        }
                                        transition={
                                            reduced
                                                ? { duration: 0 }
                                                : {
                                                      duration: 2.4,
                                                      delay: 1.7,
                                                      repeat: Infinity,
                                                      ease: 'easeOut',
                                                  }
                                        }
                                    />
                                </BurstItem>

                                {/* 3. Hardcover book */}
                                <BurstItem
                                    x={212}
                                    y={66}
                                    restRotate={-3}
                                    fromX={0}
                                    fromY={158}
                                    fromRotate={-20}
                                    delay={0.28}
                                    floatAmplitude={8.5}
                                    sway={3}
                                    floatDuration={4.6}
                                    reduced={reduced}
                                >
                                    <path
                                        d="M 4 22 L 4 42 L 10 36.5 L 16 42 L 16 22 Z"
                                        fill="#F2B830"
                                        stroke="#18181B"
                                        strokeWidth="2.4"
                                        strokeLinejoin="round"
                                    />
                                    <rect
                                        x="-24"
                                        y="-24"
                                        width="50"
                                        height="56"
                                        rx="6"
                                        fill="#254EB8"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                    />
                                    <rect
                                        x="-18"
                                        y="-22"
                                        width="42"
                                        height="51"
                                        rx="3"
                                        fill="#FAF5EB"
                                        stroke="#18181B"
                                        strokeWidth="2.4"
                                    />
                                    <rect
                                        x="-26"
                                        y="-32"
                                        width="48"
                                        height="56"
                                        rx="5"
                                        fill="#3B6CE2"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                    />
                                    <rect x="-18" y="-30.5" width="5.5" height="53" fill="#254EB8" />
                                    <rect
                                        x="-5"
                                        y="-18"
                                        width="20"
                                        height="14"
                                        rx="2.5"
                                        fill="#FAF5EB"
                                        stroke="#18181B"
                                        strokeWidth="2.2"
                                    />
                                    <line
                                        x1="-3"
                                        y1="8"
                                        x2="13"
                                        y2="8"
                                        stroke="#BFDBFE"
                                        strokeWidth="2.6"
                                        strokeLinecap="round"
                                    />
                                </BurstItem>

                                {/* 4. Potted plant */}
                                <BurstItem
                                    x={284}
                                    y={86}
                                    restRotate={9}
                                    fromX={-70}
                                    fromY={144}
                                    fromRotate={-18}
                                    delay={0.39}
                                    floatAmplitude={7}
                                    sway={3.8}
                                    floatDuration={4}
                                    reduced={reduced}
                                >
                                    <path
                                        d="M -3 -4 C -24 -12 -28 -32 -14 -40 C -4 -32 -2 -18 -3 -4 Z"
                                        fill="#278B59"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M 4 -4 C 24 -12 28 -30 15 -39 C 5 -31 3 -18 4 -4 Z"
                                        fill="#4CC38A"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                        strokeLinejoin="round"
                                    />
                                    <path
                                        d="M 0 -4 C -11 -20 -9 -40 0 -50 C 9 -40 11 -20 0 -4 Z"
                                        fill="#2F9E66"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                        strokeLinejoin="round"
                                    />
                                    <line
                                        x1="0"
                                        y1="-10"
                                        x2="0"
                                        y2="-38"
                                        stroke="#A7F3D0"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                    />
                                    <path
                                        d="M -19 0 L 19 0 L 14 29 C 13.5 32 11 34 8 34 L -8 34 C -11 34 -13.5 32 -14 29 Z"
                                        fill="#D97343"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                        strokeLinejoin="round"
                                    />
                                    <rect
                                        x="-22"
                                        y="-6"
                                        width="44"
                                        height="10"
                                        rx="4"
                                        fill="#E88B5D"
                                        stroke="#18181B"
                                        strokeWidth="2.8"
                                    />
                                </BurstItem>

                                {/* 5. Coiled cable with plug */}
                                <BurstItem
                                    x={352}
                                    y={110}
                                    restRotate={18}
                                    fromX={-136}
                                    fromY={126}
                                    fromRotate={-32}
                                    delay={0.48}
                                    floatAmplitude={8}
                                    sway={-4.2}
                                    floatDuration={4.4}
                                    reduced={reduced}
                                >
                                    <line
                                        x1="3"
                                        y1="-40"
                                        x2="3"
                                        y2="-50"
                                        stroke="#18181B"
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                    />
                                    <line
                                        x1="12"
                                        y1="-40"
                                        x2="12"
                                        y2="-50"
                                        stroke="#18181B"
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                    />
                                    <rect
                                        x="-2"
                                        y="-41"
                                        width="19"
                                        height="16"
                                        rx="4"
                                        fill="#F4F4F5"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                    />
                                    <ellipse
                                        cx="0"
                                        cy="4"
                                        rx="20"
                                        ry="26"
                                        fill="none"
                                        stroke="#18181B"
                                        strokeWidth="8.5"
                                    />
                                    <ellipse
                                        cx="0"
                                        cy="4"
                                        rx="20"
                                        ry="26"
                                        fill="none"
                                        stroke="#3F3F46"
                                        strokeWidth="3.5"
                                    />
                                    <ellipse
                                        cx="0"
                                        cy="4"
                                        rx="11.5"
                                        ry="17.5"
                                        fill="none"
                                        stroke="#18181B"
                                        strokeWidth="6.5"
                                    />
                                    <ellipse
                                        cx="0"
                                        cy="4"
                                        rx="11.5"
                                        ry="17.5"
                                        fill="none"
                                        stroke="#52525B"
                                        strokeWidth="2.5"
                                    />
                                    <rect
                                        x="-24"
                                        y="-1"
                                        width="48"
                                        height="11"
                                        rx="4"
                                        fill="#F2B830"
                                        stroke="#18181B"
                                        strokeWidth="2.6"
                                    />
                                </BurstItem>
                            </g>

                            {/* Playful geometric sparkles popping outward */}
                            <BurstSpark
                                x={108}
                                y={52}
                                fromX={70}
                                fromY={110}
                                delay={0.56}
                                pulseDuration={3.4}
                                reduced={reduced}
                            >
                                <path
                                    d="M 0 -10 L 3 -3 L 10 0 L 3 3 L 0 10 L -3 3 L -10 0 L -3 -3 Z"
                                    fill="#F2B830"
                                    stroke="#18181B"
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                />
                            </BurstSpark>
                            <BurstSpark
                                x={316}
                                y={46}
                                fromX={-70}
                                fromY={115}
                                delay={0.62}
                                pulseDuration={3.8}
                                reduced={reduced}
                            >
                                <path
                                    d="M 0 -8.5 L 2.5 -2.5 L 8.5 0 L 2.5 2.5 L 0 8.5 L -2.5 2.5 L -8.5 0 L -2.5 -2.5 Z"
                                    fill="#3B6CE2"
                                    stroke="#18181B"
                                    strokeWidth="2"
                                    strokeLinejoin="round"
                                />
                            </BurstSpark>
                            <BurstSpark
                                x={46}
                                y={150}
                                fromX={105}
                                fromY={45}
                                delay={0.68}
                                pulseDuration={3.2}
                                reduced={reduced}
                            >
                                <circle cx="0" cy="0" r="4.5" fill="#E05A47" stroke="#18181B" strokeWidth="2" />
                            </BurstSpark>
                            <BurstSpark
                                x={380}
                                y={78}
                                fromX={-110}
                                fromY={90}
                                delay={0.72}
                                pulseDuration={3.6}
                                reduced={reduced}
                            >
                                <circle cx="0" cy="0" r="4" fill="#2F9E66" stroke="#18181B" strokeWidth="2" />
                            </BurstSpark>

                            {/* Box front wall */}
                            <rect
                                x="120"
                                y="196"
                                width="180"
                                height="102"
                                rx="8"
                                fill="url(#hero-box-front-grad)"
                                stroke="#18181B"
                                strokeWidth="3"
                            />
                            <rect x="122" y="284" width="176" height="12" rx="4" fill="#B57230" opacity="0.45" />

                            {/* Blank shipping sticker accent (no text) */}
                            <rect
                                x="138"
                                y="252"
                                width="42"
                                height="26"
                                rx="4"
                                fill="#FAF5EB"
                                stroke="#18181B"
                                strokeWidth="2.4"
                            />
                            <line
                                x1="145"
                                y1="261"
                                x2="173"
                                y2="261"
                                stroke="#18181B"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                            />
                            <line
                                x1="145"
                                y1="269"
                                x2="165"
                                y2="269"
                                stroke="#A1A1AA"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                            />

                            {/* Minimalist up-arrows handling mark */}
                            <g
                                stroke="#18181B"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                fill="none"
                            >
                                <path d="M 264 272 L 264 257 M 259 262 L 264 257 L 269 262" />
                                <path d="M 278 272 L 278 257 M 273 262 L 278 257 L 283 262" />
                                <line x1="257" y1="278" x2="285" y2="278" />
                            </g>

                            {/* Left flap swinging open from (120, 196) */}
                            <g transform="translate(120 196)">
                                <m.g
                                    style={{ transformOrigin: '0px 0px' }}
                                    initial={reduced ? false : { rotate: 128, scaleX: 0.82 }}
                                    animate={{ rotate: 0, scaleX: 1 }}
                                    transition={
                                        reduced
                                            ? { duration: 0 }
                                            : { type: 'spring', stiffness: 225, damping: 13, delay: 0.2 }
                                    }
                                >
                                    <path
                                        d="M 0 0 L 20 -20 L -40 -42 L -60 -18 Z"
                                        fill="#E6B274"
                                        stroke="#18181B"
                                        strokeWidth="3"
                                        strokeLinejoin="round"
                                    />
                                </m.g>
                            </g>

                            {/* Right flap swinging open from (300, 196) */}
                            <g transform="translate(300 196)">
                                <m.g
                                    style={{ transformOrigin: '0px 0px' }}
                                    initial={reduced ? false : { rotate: -128, scaleX: 0.82 }}
                                    animate={{ rotate: 0, scaleX: 1 }}
                                    transition={
                                        reduced
                                            ? { duration: 0 }
                                            : { type: 'spring', stiffness: 225, damping: 13, delay: 0.2 }
                                    }
                                >
                                    <path
                                        d="M 0 0 L -20 -20 L 40 -42 L 60 -18 Z"
                                        fill="#D89A56"
                                        stroke="#18181B"
                                        strokeWidth="3"
                                        strokeLinejoin="round"
                                    />
                                </m.g>
                            </g>

                            {/* Front flap swinging down over the front lip (210, 196) */}
                            <g transform="translate(210 196)">
                                <m.g
                                    style={{ transformOrigin: '0px 0px' }}
                                    initial={reduced ? false : { scaleY: -0.62 }}
                                    animate={{ scaleY: 1 }}
                                    transition={
                                        reduced
                                            ? { duration: 0 }
                                            : { type: 'spring', stiffness: 240, damping: 14, delay: 0.24 }
                                    }
                                >
                                    <path
                                        d="M -90 0 L 90 0 L 104 30 L -104 30 Z"
                                        fill="url(#hero-box-flap-grad)"
                                        stroke="#18181B"
                                        strokeWidth="3"
                                        strokeLinejoin="round"
                                    />
                                    <rect
                                        x="-12"
                                        y="0"
                                        width="24"
                                        height="18"
                                        fill="#FAF0E0"
                                        stroke="#18181B"
                                        strokeWidth="2.4"
                                        strokeLinejoin="round"
                                    />
                                </m.g>
                            </g>
                        </g>
                    </m.g>
                </g>
            </svg>

            {!reduced && (
                <m.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.25, duration: 0.4 }}
                    className="text-muted-foreground/80 group-hover:text-foreground relative z-10 text-[11px] transition-colors"
                >
                    Toque para abrir de novo
                </m.span>
            )}
        </m.button>
    );
}
