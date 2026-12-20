import { Form, usePage } from '@inertiajs/react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import Field from '@/components/field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
                    <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
                    <Field
                        label="Sua senha"
                        name="current_password"
                        id="two_factor_password"
                        type="password"
                        autoComplete="current-password"
                        required
                        error={errors.current_password}
                    />
                    <Button
                        type="submit"
                        variant={method === 'delete' ? 'outline' : 'default'}
                        disabled={processing}
                        className="w-full sm:w-auto sm:self-start"
                    >
                        {label}
                    </Button>
                </>
            )}
        </Form>
    );
}

function RecoveryCodesBox({ codes }: { codes: string[] }) {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) {
            return;
        }

        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const copyCodes = async () => {
        try {
            await navigator.clipboard.writeText(codes.join('\n'));
            setCopied(true);
        } catch {
            // Clipboard access may be unavailable outside secure contexts.
        }
    };

    return (
        <div role="status" className="border-foreground/20 bg-muted/50 flex flex-col gap-3 rounded-lg border p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium">
                    Guarde estes códigos de recuperação. Eles não serão mostrados de novo.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => void copyCodes()}>
                    {copied ? (
                        <>
                            <Check className="size-3.5" aria-hidden="true" />
                            Copiados
                        </>
                    ) : (
                        <>
                            <Copy className="size-3.5" aria-hidden="true" />
                            Copiar códigos
                        </>
                    )}
                </Button>
            </div>
            <ul className="grid grid-cols-2 gap-1.5 font-mono text-xs sm:text-sm">
                {codes.map((code) => (
                    <li
                        key={code}
                        className="bg-background rounded-md border px-2.5 py-1.5 text-center tracking-wider select-all"
                    >
                        {code}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function TwoFactorSettings({ twoFactor, recoveryCodes }: Props) {
    const { enabled, setup } = twoFactor;
    const statusLabel = enabled ? 'Ativada' : setup ? 'Em configuração' : 'Desativada';
    const statusVariant = enabled ? 'default' : setup ? 'secondary' : 'outline';
    const description = enabled
        ? 'Ativada. O login com senha pede um código do aplicativo.'
        : setup
          ? 'Escaneie o QR code no aplicativo autenticador e digite o código gerado.'
          : 'Use um aplicativo autenticador além da senha. Ativar encerra suas outras sessões.';

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                    Verificação em duas etapas
                </CardTitle>
                <CardDescription>{description}</CardDescription>
                <CardAction>
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                {recoveryCodes && <RecoveryCodesBox codes={recoveryCodes} />}

                {setup && (
                    <Form
                        action="/app/perfil/2fa"
                        method="put"
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="bg-muted/40 flex flex-col items-center gap-3 rounded-lg border p-4">
                                    <img
                                        src={`data:image/png;base64,${setup.qr}`}
                                        alt="QR code para o aplicativo autenticador"
                                        className="size-44 rounded-lg border bg-white p-2 shadow-xs sm:size-48"
                                    />
                                    <div className="flex flex-col items-center gap-1 text-center">
                                        <p className="text-muted-foreground text-xs">Ou digite a chave:</p>
                                        <code className="bg-background rounded-md border px-2.5 py-1 font-mono text-xs break-all select-all">
                                            {setup.secret}
                                        </code>
                                    </div>
                                </div>
                                <Field
                                    label="Código de 6 dígitos"
                                    name="code"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    required
                                    error={errors.code}
                                />
                                <Button type="submit" disabled={processing} className="w-full sm:w-auto sm:self-start">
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
