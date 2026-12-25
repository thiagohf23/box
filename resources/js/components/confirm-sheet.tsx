import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    pending?: boolean;
    onConfirm: () => void;
}

export default function ConfirmSheet({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    destructive = true,
    pending = false,
    onConfirm,
}: Props) {
    return (
        <Sheet open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle className="wrap-anywhere">{title}</SheetTitle>
                    {description && <SheetDescription className="wrap-anywhere">{description}</SheetDescription>}
                </SheetHeader>
                <SheetBody className="flex flex-col gap-2 sm:flex-row-reverse">
                    <Button
                        type="button"
                        size="lg"
                        variant={destructive ? 'destructive' : 'default'}
                        disabled={pending}
                        className="w-full sm:flex-1"
                        onClick={onConfirm}
                    >
                        {pending ? 'Aguarde…' : confirmLabel}
                    </Button>
                    <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        disabled={pending}
                        className="w-full sm:w-auto"
                        onClick={() => onOpenChange(false)}
                    >
                        {cancelLabel}
                    </Button>
                </SheetBody>
            </SheetContent>
        </Sheet>
    );
}
