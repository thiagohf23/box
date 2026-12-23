import { router, usePage } from '@inertiajs/react';
import { Fingerprint } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { getPasskey, passkeyMessage, passkeysSupported } from '@/lib/passkey';

export default function PasskeyLogin() {
    const { errors } = usePage().props;
    const [failure, setFailure] = useState<string>();
    const [busy, setBusy] = useState(false);

    if (!passkeysSupported()) {
        return null;
    }

    const enter = async () => {
        setBusy(true);
        setFailure(undefined);

        try {
            router.post('/login/passkey', { credential: await getPasskey() }, { onFinish: () => setBusy(false) });
        } catch (error) {
            setFailure(passkeyMessage(error));
            setBusy(false);
        }
    };

    const message = failure ?? errors?.passkey;

    return (
        <div className="mt-5 flex flex-col gap-3">
            <div className="relative flex items-center" aria-hidden="true">
                <div className="border-border w-full border-t" />
                <span className="bg-card text-muted-foreground shrink-0 px-2.5 text-xs">ou</span>
                <div className="border-border w-full border-t" />
            </div>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void enter()} className="w-full">
                <Fingerprint className="size-4" aria-hidden="true" />
                Entrar com digital ou Face ID
            </Button>
            {message && (
                <p role="alert" className="text-destructive text-xs font-medium">
                    {message}
                </p>
            )}
        </div>
    );
}
