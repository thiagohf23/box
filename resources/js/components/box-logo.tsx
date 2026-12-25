import { cn } from 'cn';
import { useId } from 'react';

export type BoxLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type BoxLogoAnimation = 'loop' | 'hover' | 'none';
export type BoxLogoTheme = 'auto' | 'light' | 'dark';

const MARK_SIZES: Record<BoxLogoSize, string> = {
    xs: 'size-6',
    sm: 'size-8',
    md: 'size-10',
    lg: 'size-14',
    xl: 'size-[72px]',
};

const WORDMARK_SIZES: Record<BoxLogoSize, string> = {
    xs: 'text-[17px]',
    sm: 'text-[22px]',
    md: 'text-[27px]',
    lg: 'text-[34px]',
    xl: 'text-[42px]',
};

const LAYOUT_GAPS: Record<BoxLogoSize, string> = {
    xs: 'gap-1.5',
    sm: 'gap-2',
    md: 'gap-2.5',
    lg: 'gap-3',
    xl: 'gap-3.5',
};

const THEME_CLASSES: Record<BoxLogoTheme, string> = {
    auto: '',
    light: 'box-logo-theme-light',
    dark: 'box-logo-theme-dark',
};

const WORDMARK_COLORS: Record<BoxLogoTheme, string> = {
    auto: 'text-foreground',
    light: 'text-[#18181b]',
    dark: 'text-[#faf7f0]',
};

const BOX_FRONT_PATH =
    'M 17 28.5 H 47 A 2 2 0 0 1 49 30.5 V 47 A 5 5 0 0 1 44 52 H 20 A 5 5 0 0 1 15 47 V 30.5 A 2 2 0 0 1 17 28.5 Z';

export interface BoxLogoMarkProps {
    size?: BoxLogoSize;
    animation?: BoxLogoAnimation;
    theme?: BoxLogoTheme;
    className?: string;
}

export function BoxLogoMark({ size = 'sm', animation = 'loop', theme = 'auto', className }: BoxLogoMarkProps) {
    const uid = useId();
    const bgGradId = `${uid}-bg`;
    const boxGradId = `${uid}-box`;
    const cavityGradId = `${uid}-cavity`;
    const skyGradId = `${uid}-sky`;
    const laserGradId = `${uid}-laser`;
    const photoPocketClipId = `${uid}-pocket`;
    const photoInnerClipId = `${uid}-photo-inner`;
    const boxFrontClipId = `${uid}-box-front`;

    const isLoop = animation === 'loop';
    const isHover = animation === 'hover';

    return (
        <svg
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className={cn(
                'shrink-0 select-none transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.04] group-active:scale-95',
                MARK_SIZES[size],
                THEME_CLASSES[theme],
                isLoop && 'box-logo-animated',
                isHover && 'box-logo-hover',
                className,
            )}
        >
            <defs>
                <linearGradient id={bgGradId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" style={{ stopColor: 'var(--logo-bg-start)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--logo-bg-end)' }} />
                </linearGradient>

                <linearGradient id={boxGradId} x1="32" y1="28.5" x2="32" y2="52" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" style={{ stopColor: 'var(--logo-box-start)' }} />
                    <stop offset="32%" style={{ stopColor: 'var(--logo-box-mid)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--logo-box-end)' }} />
                </linearGradient>

                <linearGradient id={cavityGradId} x1="32" y1="22" x2="32" y2="30" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" style={{ stopColor: 'var(--logo-cavity-start)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--logo-cavity-end)' }} />
                </linearGradient>

                <linearGradient id={skyGradId} x1="32" y1="10" x2="32" y2="26" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fffbeb" />
                    <stop offset="100%" stopColor="#fde68a" />
                </linearGradient>

                <linearGradient id={laserGradId} x1="32" y1="25" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" style={{ stopColor: 'var(--logo-laser-trail)' }} stopOpacity="0" />
                    <stop offset="55%" style={{ stopColor: 'var(--logo-laser-trail)' }} stopOpacity="0.65" />
                    <stop offset="100%" style={{ stopColor: 'var(--logo-laser-core)' }} stopOpacity="0.98" />
                </linearGradient>

                {/* Masks the bottom of the peeking photo card so it emerges authentically from inside the box */}
                <clipPath id={photoPocketClipId}>
                    <rect x="6" y="3" width="52" height="26.5" />
                </clipPath>

                {/* Clips the mountain landscape cleanly inside the photo canvas rounded corners */}
                <clipPath id={photoInnerClipId}>
                    <rect x="22.2" y="11.2" width="19.6" height="14.2" rx="1.6" />
                </clipPath>

                {/* Clips the QR scanner laser sweep cleanly to the box front face */}
                <clipPath id={boxFrontClipId}>
                    <path d={BOX_FRONT_PATH} />
                </clipPath>
            </defs>

            {/* Tactile adaptive squircle container */}
            <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgGradId})`} />
            <rect
                x="2.6"
                y="2.6"
                width="58.8"
                height="58.8"
                rx="14.4"
                style={{ stroke: 'var(--logo-rim)', strokeOpacity: 'var(--logo-rim-opacity)' }}
                strokeWidth="1.2"
            />

            {/* Viewfinder / QR scanner corner brackets */}
            <g
                className="box-logo-corners"
                style={{ stroke: 'var(--logo-corner)' }}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.42"
            >
                <path d="M 7.5 14 V 10.5 A 3 3 0 0 1 10.5 7.5 H 14" />
                <path d="M 50 7.5 H 53.5 A 3 3 0 0 1 56.5 10.5 V 14" />
                <path d="M 7.5 50 V 53.5 A 3 3 0 0 0 10.5 56.5 H 14" />
                <path d="M 50 56.5 H 53.5 A 3 3 0 0 0 56.5 53.5 V 50" />
            </g>

            {/* Box assembly with floor-anchored anticipation bounce */}
            <g className="box-logo-body">
                {/* Back lid rim and inner cavity */}
                <path d="M 19.5 22.5 L 21.2 19.5 H 42.8 L 44.5 22.5 Z" style={{ fill: 'var(--logo-back-rim)' }} />
                <path d="M 15.2 29.5 L 19.5 22.5 H 44.5 L 48.8 29.5 Z" fill={`url(#${cavityGradId})`} />

                {/* Gallery / Photo card emerging from inside the box */}
                <g clipPath={`url(#${photoPocketClipId})`}>
                    <g className="box-logo-photo" transform={isLoop ? undefined : 'translate(0 -0.5) rotate(-4 32 26)'}>
                        {/* Warm ivory polaroid/gallery frame */}
                        <rect
                            x="20"
                            y="9"
                            width="24"
                            height="21.5"
                            rx="3"
                            fill="#faf7f0"
                            stroke="#141418"
                            strokeOpacity="0.18"
                            strokeWidth="0.7"
                        />

                        {/* Inner photo canvas: sky, sun, layered mountain peaks */}
                        <g clipPath={`url(#${photoInnerClipId})`}>
                            <rect x="22.2" y="11.2" width="19.6" height="14.2" fill={`url(#${skyGradId})`} />
                            <circle cx="37.4" cy="14.8" r="2.15" fill="#f59e0b" />
                            <path d="M 30.8 25.4 L 36.2 19.2 L 42.2 25.4 Z" fill="#52525b" />
                            <path d="M 21.8 25.4 L 28.5 16.8 L 35.4 25.4 Z" fill="#18181b" />

                            {/* Subtle diagonal camera shutter gleam */}
                            <rect
                                className="box-logo-shutter"
                                x="24"
                                y="10"
                                width="5.5"
                                height="17"
                                fill="#ffffff"
                                opacity="0"
                            />
                        </g>
                    </g>
                </g>

                {/* Shutter sparkle popping cleanly between photo corner and top-right bracket */}
                <path
                    className="box-logo-sparkle"
                    d="M 46.2 10.9 L 47.1 12.9 L 49.1 13.8 L 47.1 14.7 L 46.2 16.7 L 45.3 14.7 L 43.3 13.8 L 45.3 12.9 Z"
                    style={{ fill: 'var(--logo-sparkle)' }}
                    opacity="0"
                />

                {/* Open left and right flaps tucked behind front wall for seamless hinging */}
                <path
                    className="box-logo-flap-left"
                    d="M 16.8 30.8 L 9.2 26.6 L 11.6 20.6 L 19.5 22.5 L 15.2 29.2 Z"
                    style={{ fill: 'var(--logo-flap-left)' }}
                />
                <path
                    className="box-logo-flap-right"
                    d="M 47.2 30.8 L 54.8 26.6 L 52.4 20.6 L 44.5 22.5 L 48.8 29.2 Z"
                    style={{ fill: 'var(--logo-flap-right)' }}
                />

                {/* Box front body */}
                <path d={BOX_FRONT_PATH} fill={`url(#${boxGradId})`} />

                {/* Crisp upper lip highlight for dimensional fold edge */}
                <line
                    x1="17"
                    y1="29.4"
                    x2="47"
                    y2="29.4"
                    style={{ stroke: 'var(--logo-lip)', strokeOpacity: 'var(--logo-lip-opacity)' }}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                />

                {/* Geometric QR code printed cleanly on the box front */}
                <g style={{ fill: 'var(--logo-qr)' }}>
                    {/* Top-left QR finder pattern */}
                    <path
                        fillRule="evenodd"
                        d="M 23.9 31 H 28.9 A 1.2 1.2 0 0 1 30.1 32.2 V 37.2 A 1.2 1.2 0 0 1 28.9 38.4 H 23.9 A 1.2 1.2 0 0 1 22.7 37.2 V 32.2 A 1.2 1.2 0 0 1 23.9 31 Z M 24.4 32.7 V 36.7 H 28.4 V 32.7 Z"
                    />
                    <rect x="25.3" y="33.6" width="2.2" height="2.2" rx="0.45" />

                    {/* Top-right QR finder pattern */}
                    <path
                        fillRule="evenodd"
                        d="M 35.1 31 H 40.1 A 1.2 1.2 0 0 1 41.3 32.2 V 37.2 A 1.2 1.2 0 0 1 40.1 38.4 H 35.1 A 1.2 1.2 0 0 1 33.9 37.2 V 32.2 A 1.2 1.2 0 0 1 35.1 31 Z M 35.6 32.7 V 36.7 H 39.6 V 32.7 Z"
                    />
                    <rect x="36.5" y="33.6" width="2.2" height="2.2" rx="0.45" />

                    {/* Bottom-left QR finder pattern */}
                    <path
                        fillRule="evenodd"
                        d="M 23.9 42.2 H 28.9 A 1.2 1.2 0 0 1 30.1 43.4 V 48.4 A 1.2 1.2 0 0 1 28.9 49.6 H 23.9 A 1.2 1.2 0 0 1 22.7 48.4 V 43.4 A 1.2 1.2 0 0 1 23.9 42.2 Z M 24.4 43.9 V 47.9 H 28.4 V 43.9 Z"
                    />
                    <rect x="25.3" y="44.8" width="2.2" height="2.2" rx="0.45" />

                    {/* Timing & data modules */}
                    <rect x="31" y="32.2" width="2" height="2" rx="0.45" />
                    <rect x="31" y="35.8" width="2" height="2" rx="0.45" />
                    <rect x="25.3" y="39.3" width="2.2" height="2" rx="0.45" />
                    <rect x="31" y="39.3" width="2.2" height="2.2" rx="0.5" />
                    <rect x="34.4" y="39.3" width="2.2" height="2.2" rx="0.5" />
                    <rect x="39" y="39.3" width="2.3" height="2.2" rx="0.5" />
                    <rect x="31" y="43.1" width="2" height="2.2" rx="0.45" />
                    <rect x="34.4" y="42.8" width="2.3" height="2.3" rx="0.5" />
                    <rect x="39" y="42.8" width="2.3" height="2.3" rx="0.5" />
                    <rect x="36.7" y="45.1" width="2.3" height="2.3" rx="0.5" />
                    <rect x="31" y="47.3" width="2.1" height="2.3" rx="0.5" />
                    <rect x="34.4" y="47.3" width="2.2" height="2.3" rx="0.5" />
                    <rect x="39" y="47.3" width="2.3" height="2.3" rx="0.5" />
                </g>

                {/* QR Scanner laser sweep & scan-lock flash */}
                <g clipPath={`url(#${boxFrontClipId})`}>
                    <path
                        className="box-logo-qr-lock"
                        d={BOX_FRONT_PATH}
                        style={{ fill: 'var(--logo-lock-flash)' }}
                        opacity="0"
                    />
                    <g className="box-logo-laser" opacity="0">
                        <rect x="18" y="24.8" width="28" height="7" fill={`url(#${laserGradId})`} />
                        <rect
                            x="18.5"
                            y="31.5"
                            width="27"
                            height="0.9"
                            rx="0.45"
                            style={{
                                fill: 'var(--logo-laser-shadow)',
                                opacity: 'var(--logo-laser-shadow-opacity)',
                            }}
                        />
                        <rect
                            x="18.5"
                            y="30.4"
                            width="27"
                            height="1.5"
                            rx="0.75"
                            style={{ fill: 'var(--logo-laser-core)' }}
                        />
                    </g>
                </g>
            </g>
        </svg>
    );
}

export interface BoxLogoProps {
    size?: BoxLogoSize;
    layout?: 'horizontal' | 'stacked';
    animation?: BoxLogoAnimation;
    theme?: BoxLogoTheme;
    showTagline?: boolean;
    className?: string;
}

export default function BoxLogo({
    size = 'sm',
    layout = 'horizontal',
    animation = 'loop',
    theme = 'auto',
    showTagline = false,
    className,
}: BoxLogoProps) {
    return (
        <span
            className={cn(
                'group inline-flex items-center select-none',
                layout === 'stacked' ? 'flex-col text-center' : 'flex-row',
                LAYOUT_GAPS[size],
                className,
            )}
        >
            <BoxLogoMark size={size} animation={animation} theme={theme} />
            <span className={cn('flex flex-col', layout === 'stacked' && 'items-center')}>
                <span
                    className={cn(
                        'font-brand -translate-y-[0.04em] leading-none font-extrabold tracking-[-0.04em]',
                        WORDMARK_COLORS[theme],
                        WORDMARK_SIZES[size],
                    )}
                >
                    box
                </span>
                {showTagline && (
                    <span className="text-muted-foreground mt-1 text-xs font-normal tracking-normal">
                        Inventário visual
                    </span>
                )}
            </span>
        </span>
    );
}
