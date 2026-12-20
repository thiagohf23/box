import { Form, Head } from '@inertiajs/react';

import Field from '@/components/field';
import PasskeyLogin from '@/components/passkey-login';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

export default function Login() {
    return (
        <>
            <Head title="Entrar" />
            <div className="bg-background text-foreground flex min-h-svh items-center justify-center p-4">
                <Card className="w-full max-w-sm">
                    <CardHeader>
                        <CardTitle>Entrar no box</CardTitle>
                        <CardDescription>O acesso é por convite.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Form action="/login" method="post" resetOnError={['password']} className="flex flex-col gap-4">
                            {({ errors, processing }) => (
                                <>
                                    <Field
                                        label="E-mail"
                                        name="email"
                                        type="email"
                                        autoComplete="username"
                                        required
                                        autoFocus
                                        error={errors.email}
                                    />
                                    <Field
                                        label="Senha"
                                        name="password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                        error={errors.password}
                                    />
                                    <div className="flex items-center gap-2">
                                        <Checkbox id="remember" name="remember" value="true" />
                                        <Label htmlFor="remember">Continuar conectado</Label>
                                    </div>
                                    <Button type="submit" disabled={processing}>
                                        Entrar
                                    </Button>
                                </>
                            )}
                        </Form>
                        <PasskeyLogin />
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
