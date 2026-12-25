import * as React from 'react';
import { cn } from 'cn';
import { XIcon } from 'lucide-react';
import { Dialog as SheetPrimitive } from 'radix-ui';

function Sheet(props: React.ComponentProps<typeof SheetPrimitive.Root>) {
    return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger(props: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
    return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: React.ComponentProps<typeof SheetPrimitive.Close>) {
    return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetContent({ className, children, ...props }: React.ComponentProps<typeof SheetPrimitive.Content>) {
    return (
        <SheetPrimitive.Portal>
            <SheetPrimitive.Overlay
                data-slot="sheet-overlay"
                className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none"
            />
            <SheetPrimitive.Content
                data-slot="sheet-content"
                className={cn(
                    'bg-background fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92svh] w-full max-w-xl flex-col rounded-t-2xl shadow-xl outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom motion-reduce:animate-none md:inset-y-0 md:right-0 md:left-auto md:mx-0 md:h-full md:max-h-none md:max-w-md md:rounded-l-2xl md:rounded-tr-none md:border-l md:data-[state=closed]:slide-out-to-right md:data-[state=open]:slide-in-from-right',
                    className,
                )}
                {...props}
            >
                <div aria-hidden="true" className="bg-border mx-auto mt-2 h-1 w-10 shrink-0 rounded-full md:hidden" />
                {children}
                <SheetPrimitive.Close
                    aria-label="Fechar"
                    className="text-muted-foreground hover:bg-muted focus-visible:ring-ring/50 absolute top-2 right-2 flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3"
                >
                    <XIcon className="size-5" aria-hidden="true" />
                </SheetPrimitive.Close>
            </SheetPrimitive.Content>
        </SheetPrimitive.Portal>
    );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-header"
            className={cn('flex flex-col gap-1 px-4 pt-3 pr-14 pb-2 md:pt-5', className)}
            {...props}
        />
    );
}

function SheetBody({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="sheet-body"
            className={cn('flex-1 overflow-y-auto px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]', className)}
            {...props}
        />
    );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
    return (
        <SheetPrimitive.Title
            data-slot="sheet-title"
            className={cn('text-lg font-semibold tracking-tight', className)}
            {...props}
        />
    );
}

function SheetDescription({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Description>) {
    return (
        <SheetPrimitive.Description
            data-slot="sheet-description"
            className={cn('text-muted-foreground text-sm', className)}
            {...props}
        />
    );
}

export { Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger };
