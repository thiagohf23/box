import { isHex } from '@/lib/color';
import { cn } from 'cn';

interface Props {
    cor?: string | null;
    className?: string;
}

export default function ColorDot({ cor, className }: Props) {
    if (!isHex(cor)) {
        return null;
    }

    return (
        <span
            aria-hidden="true"
            className={cn(
                'inline-block size-2.5 shrink-0 rounded-full border border-black/10 dark:border-white/15',
                className,
            )}
            style={{ backgroundColor: cor }}
        />
    );
}
