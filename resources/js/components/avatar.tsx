import { cn } from 'cn';

const SIZES = {
    sm: 'size-8 text-xs',
    md: 'size-10 text-sm',
    lg: 'size-16 text-xl',
} as const;

interface Props {
    name: string;
    src?: string | null;
    size?: keyof typeof SIZES;
    className?: string;
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);

    if (words.length === 0) {
        return '?';
    }

    if (words.length === 1) {
        return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
    }

    return `${Array.from(words[0])[0]}${Array.from(words[words.length - 1])[0]}`.toUpperCase();
}

export default function Avatar({ name, src, size = 'md', className }: Props) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'bg-brand text-brand-foreground inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-wide select-none',
                SIZES[size],
                className,
            )}
        >
            {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(name)}
        </span>
    );
}
