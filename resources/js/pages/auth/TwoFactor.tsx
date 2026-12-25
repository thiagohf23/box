import { Form, Head, Link } from '@inertiajs/react';

import BoxLogo from '@/components/box-logo';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TwoFactor() {
    return (
        <>
            <Head title="Verificação em duas etapas" />
            <div className="bg-background text-foreground flex min-h-svh flex-col items-center justify-center px-4 py-8">
                <div className="flex w-full max-w-sm flex-col gap-6">
                    <div className="flex justify-center">
                        <Link
                            href="/"
                            aria-label="box — Página inicial"
                            className="focus-visible:ring-ring/50 inline-flex items-center rounded-xl px-2 py-1 outline-none focus-visible:ring-3"
                        >
                            <BoxLogo size="md" animation="loop" />
                        </Link>
                    </div>

                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Verificação em duas etapas</CardTitle>
                            <CardDescription>
                                Digite o código do aplicativo ou um código de recuperação.
                            </CardDescription>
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
            </div>
        </>
    );
}
