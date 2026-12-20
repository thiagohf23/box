import { Link, router, usePage } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { createPasskey, passkeyMessage, passkeysSupported } from '@/lib/passkey';
import type { SharedProps } from '@/types';

export interface Passkey {
    id: number;
    name: string;
    last_used_at: string | null;
}

export default function PasskeySettings({ passkeys }: { passkeys: Passkey[] }) {
    const { errors, user } = usePage<SharedProps>().props;
    const [failure, setFailure] = useState<string>();
    const [busy, setBusy] = useState(false);

    const register = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const form = event.currentTarget;
        const data = new FormData(form);

        setBusy(true);
        setFailure(undefined);

        try {
            const credential = await createPasskey(data.get('current_password') as string);

            router.post(
                '/app/perfil/passkeys',
                { name: data.get('name') as string, credential },
                { preserveScroll: true, onSuccess: () => form.reset(), onFinish: () => setBusy(false) },
            );
        } catch (error) {
            setFailure(passkeyMessage(error));
            setBusy(false);
        }
    };

    const message = failure ?? errors?.credential;

    return (
        <Card>
            <CardHeader>
                <CardTitle>Login com digital ou Face ID</CardTitle>
                <CardDescription>Passkeys permitem entrar sem digitar a senha.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                {passkeys.map((passkey) => (
                    <div key={passkey.id} className="flex items-center justify-between gap-2">
                        <div className="text-sm">
                            <p className="font-medium">{passkey.name}</p>
                            <p className="text-muted-foreground">
                                {passkey.last_used_at
                                    ? `Usada em ${new Date(passkey.last_used_at).toLocaleDateString('pt-BR')}`
                                    : 'Ainda não usada'}
                            </p>
                        </div>
                        <Button asChild variant="ghost">
                            <Link
                                href={`/app/perfil/passkeys/${passkey.id}`}
                                method="delete"
                                as="button"
                                preserveScroll
                            >
                                Remover
                            </Link>
                        </Button>
                    </div>
                ))}

                {passkeysSupported() ? (
                    <form onSubmit={(event) => void register(event)} className="flex flex-col gap-4">
                        <input type="email" autoComplete="username" value={user?.email} readOnly hidden />
                        <Field
                            label="Nome da passkey"
                            name="name"
                            autoComplete="off"
                            placeholder="Meu celular"
                            maxLength={60}
                            required
                            error={errors?.name}
                        />
                        <Field
                            label="Sua senha"
                            name="current_password"
                            id="passkey_password"
                            type="password"
                            autoComplete="current-password"
                            required
                        />
                        {message && <p className="text-destructive text-sm">{message}</p>}
                        <Button type="submit" disabled={busy}>
                            Ativar neste aparelho
                        </Button>
                    </form>
                ) : (
                    <p className="text-muted-foreground text-sm">
                        Este navegador não permite passkeys aqui. Use localhost ou HTTPS.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
