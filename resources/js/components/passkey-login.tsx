import { router, usePage } from '@inertiajs/react';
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
        <div className="mt-4 flex flex-col gap-2 border-t pt-4">
            <Button type="button" variant="outline" disabled={busy} onClick={() => void enter()}>
                Entrar com passkey
            </Button>
            {message && <p className="text-destructive text-sm">{message}</p>}
        </div>
    );
}
