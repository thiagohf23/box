import { Form, usePage } from '@inertiajs/react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SharedProps } from '@/types';

export interface TwoFactorState {
    enabled: boolean;
    setup: { qr: string; secret: string } | null;
}

interface Props {
    twoFactor: TwoFactorState;
    recoveryCodes: string[] | null;
}

function PasswordForm({ method, label }: { method: 'post' | 'delete'; label: string }) {
    const { user } = usePage<SharedProps>().props;

    return (
        <Form
            action="/app/perfil/2fa"
            method={method}
            resetOnSuccess
            resetOnError
            options={{ preserveScroll: true }}
            className="flex flex-col gap-4"
        >
            {({ errors, processing }) => (
                <>
                    <input type="email" autoComplete="username" value={user?.email} readOnly hidden />
                    <Field
                        label="Sua senha"
                        name="current_password"
                        id="two_factor_password"
                        type="password"
                        autoComplete="current-password"
                        required
                        error={errors.current_password}
                    />
                    <Button type="submit" variant={method === 'delete' ? 'outline' : 'default'} disabled={processing}>
                        {label}
                    </Button>
                </>
            )}
        </Form>
    );
}

export default function TwoFactorSettings({ twoFactor, recoveryCodes }: Props) {
    const { enabled, setup } = twoFactor;

    return (
        <Card>
            <CardHeader>
                <CardTitle>Verificação em duas etapas</CardTitle>
                <CardDescription>
                    {enabled
                        ? 'Ativada. O login com senha pede um código do aplicativo.'
                        : 'Use um aplicativo autenticador além da senha. Ativar encerra suas outras sessões.'}
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                {recoveryCodes && (
                    <div role="status" className="flex flex-col gap-2 rounded-md border p-3">
                        <p className="text-sm font-medium">
                            Guarde estes códigos de recuperação. Eles não serão mostrados de novo.
                        </p>
                        <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
                            {recoveryCodes.map((code) => (
                                <li key={code}>{code}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {setup && (
                    <Form
                        action="/app/perfil/2fa"
                        method="put"
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <img
                                    src={`data:image/png;base64,${setup.qr}`}
                                    alt="QR code para o aplicativo autenticador"
                                    className="mx-auto size-48 rounded-md bg-white p-2"
                                />
                                <p className="text-muted-foreground text-center text-sm break-all">
                                    Ou digite a chave: <span className="font-mono">{setup.secret}</span>
                                </p>
                                <Field
                                    label="Código de 6 dígitos"
                                    name="code"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    required
                                    error={errors.code}
                                />
                                <Button type="submit" disabled={processing}>
                                    Confirmar e ativar
                                </Button>
                            </>
                        )}
                    </Form>
                )}

                {enabled && <PasswordForm method="delete" label="Desativar" />}
                {!enabled && !setup && <PasswordForm method="post" label="Ativar" />}
            </CardContent>
        </Card>
    );
}
