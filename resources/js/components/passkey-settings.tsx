import { Form, router, usePage } from '@inertiajs/react';
import { Fingerprint, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import Field from '@/components/field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { createPasskey, passkeyMessage, passkeysSupported } from '@/lib/passkey';
import type { SharedProps } from '@/types';

export interface Passkey {
    id: number;
    name: string;
    last_used_at: string | null;
}

function RemovePasskey({ passkey, nameId }: { passkey: Passkey; nameId: string }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive shrink-0"
                aria-describedby={nameId}
                onClick={() => setOpen(true)}
            >
                Remover
            </Button>
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Remover passkey</SheetTitle>
                        <SheetDescription>
                            Digite sua senha para remover &quot;{passkey.name}&quot;. Esse aparelho deixa de entrar sem
                            senha.
                        </SheetDescription>
                    </SheetHeader>
                    <SheetBody>
                        <Form
                            action={`/app/perfil/passkeys/${passkey.id}`}
                            method="delete"
                            options={{ preserveScroll: true }}
                            onSuccess={() => setOpen(false)}
                            className="flex flex-col gap-4"
                        >
                            {({ errors, processing }) => (
                                <>
                                    <Field
                                        label="Senha"
                                        name="password"
                                        type="password"
                                        autoComplete="current-password"
                                        error={errors.password}
                                        required
                                    />
                                    <Button type="submit" variant="destructive" size="lg" disabled={processing}>
                                        Remover passkey
                                    </Button>
                                </>
                            )}
                        </Form>
                    </SheetBody>
                </SheetContent>
            </Sheet>
        </>
    );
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
    const countLabel =
        passkeys.length === 0 ? 'Nenhuma' : passkeys.length === 1 ? '1 cadastrada' : `${passkeys.length} cadastradas`;

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Fingerprint className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                    Login com digital ou Face ID
                </CardTitle>
                <CardDescription>Passkeys permitem entrar sem digitar a senha.</CardDescription>
                <CardAction>
                    <Badge variant={passkeys.length > 0 ? 'secondary' : 'outline'}>{countLabel}</Badge>
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                {passkeys.length > 0 && (
                    <ul className="divide-y rounded-lg border" aria-label="Passkeys cadastradas">
                        {passkeys.map((passkey) => {
                            const nameId = `passkey-name-${passkey.id}`;

                            return (
                                <li key={passkey.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <KeyRound
                                            className="text-muted-foreground size-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <div className="min-w-0 text-sm">
                                            <p id={nameId} className="truncate font-medium">
                                                {passkey.name}
                                            </p>
                                            <p className="text-muted-foreground text-xs">
                                                {passkey.last_used_at
                                                    ? `Usada em ${new Date(passkey.last_used_at).toLocaleDateString('pt-BR')}`
                                                    : 'Ainda não usada'}
                                            </p>
                                        </div>
                                    </div>
                                    <RemovePasskey passkey={passkey} nameId={nameId} />
                                </li>
                            );
                        })}
                    </ul>
                )}

                {passkeysSupported() ? (
                    <div className={passkeys.length > 0 ? 'flex flex-col gap-4 border-t pt-4' : 'flex flex-col gap-4'}>
                        {passkeys.length > 0 && (
                            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                                Adicionar neste aparelho
                            </h3>
                        )}
                        <form onSubmit={(event) => void register(event)} className="flex flex-col gap-4">
                            <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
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
                            {message && (
                                <p role="alert" className="text-destructive text-xs font-medium">
                                    {message}
                                </p>
                            )}
                            <Button type="submit" disabled={busy} className="w-full sm:w-auto sm:self-start">
                                Ativar neste aparelho
                            </Button>
                        </form>
                    </div>
                ) : (
                    <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2.5 text-sm">
                        Este navegador não permite passkeys aqui. Use localhost ou HTTPS.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
