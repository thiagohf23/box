import { Form, Head, Link } from '@inertiajs/react';
import { Box } from 'lucide-react';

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
            <div className="bg-background text-foreground flex min-h-svh flex-col items-center justify-center px-4 py-8">
                <div className="flex w-full max-w-sm flex-col gap-6">
                    <div className="flex justify-center">
                        <Link
                            href="/"
                            className="focus-visible:ring-ring/50 inline-flex items-center gap-2 rounded-lg px-2 py-1 font-semibold tracking-tight outline-none focus-visible:ring-3"
                        >
                            <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg">
                                <Box className="size-4" aria-hidden="true" />
                            </span>
                            <span className="text-base">box</span>
                        </Link>
                    </div>

                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Entrar no box</CardTitle>
                            <CardDescription>O acesso é por convite.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Form
                                action="/login"
                                method="post"
                                resetOnError={['password']}
                                className="flex flex-col gap-4"
                            >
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
                                            <Label htmlFor="remember" className="font-normal">
                                                Continuar conectado
                                            </Label>
                                        </div>
                                        <Button type="submit" disabled={processing} className="w-full">
                                            Entrar
                                        </Button>
                                    </>
                                )}
                            </Form>
                            <PasskeyLogin />
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}
