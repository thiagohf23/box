import { Form, Head, Link } from '@inertiajs/react';

import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TwoFactor() {
    return (
        <>
            <Head title="Verificação em duas etapas" />
            <div className="bg-background text-foreground flex min-h-svh items-center justify-center p-4">
                <Card className="w-full max-w-sm">
                    <CardHeader>
                        <CardTitle>Verificação em duas etapas</CardTitle>
                        <CardDescription>Digite o código do aplicativo ou um código de recuperação.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Form action="/login/2fa" method="post" resetOnError className="flex flex-col gap-4">
                            {({ errors, processing }) => (
                                <>
                                    <Field
                                        label="Código"
                                        name="code"
                                        autoComplete="one-time-code"
                                        required
                                        autoFocus
                                        error={errors.code}
                                    />
                                    <Button type="submit" disabled={processing}>
                                        Confirmar
                                    </Button>
                                    <Button asChild variant="ghost">
                                        <Link href="/login">Voltar</Link>
                                    </Button>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
