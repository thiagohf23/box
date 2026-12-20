import { Form, Head, usePage } from '@inertiajs/react';

import Field from '@/components/field';
import PasskeySettings, { type Passkey } from '@/components/passkey-settings';
import TwoFactorSettings, { type TwoFactorState } from '@/components/two-factor-settings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    passkeys: Passkey[];
    two_factor: TwoFactorState;
    recovery_codes: string[] | null;
}

export default function Profile({ passkeys, two_factor, recovery_codes }: Props) {
    const { user, status } = usePage<SharedProps>().props;

    return (
        <AppLayout title="Perfil">
            <Head title="Perfil" />
            <p className="text-muted-foreground text-sm">{user?.email}</p>
            {status && (
                <p role="status" className="text-sm font-medium">
                    {status}
                </p>
            )}

            <PasskeySettings passkeys={passkeys} />

            <TwoFactorSettings twoFactor={two_factor} recoveryCodes={recovery_codes} />

            <Card>
                <CardHeader>
                    <CardTitle>Trocar senha</CardTitle>
                </CardHeader>
                <CardContent>
                    <Form
                        action="/app/perfil/senha"
                        method="put"
                        resetOnSuccess
                        resetOnError
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <input type="email" autoComplete="username" value={user?.email} readOnly hidden />
                                <Field
                                    label="Senha atual"
                                    name="current_password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    error={errors.current_password}
                                />
                                <Field
                                    label="Nova senha"
                                    name="password"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    error={errors.password}
                                />
                                <Field
                                    label="Confirmar nova senha"
                                    name="password_confirmation"
                                    type="password"
                                    autoComplete="new-password"
                                    required
                                    error={errors.password_confirmation}
                                />
                                <Button type="submit" disabled={processing}>
                                    Salvar senha
                                </Button>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Outros dispositivos</CardTitle>
                    <CardDescription>Encerra as sessões abertas em outros aparelhos.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Form
                        action="/app/perfil/sessoes"
                        method="delete"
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
                                    name="password"
                                    id="sessions_password"
                                    type="password"
                                    autoComplete="current-password"
                                    required
                                    error={errors.password}
                                />
                                <Button type="submit" variant="outline" disabled={processing}>
                                    Sair dos outros dispositivos
                                </Button>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
