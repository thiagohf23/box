import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronLeft, KeyRound, Mail, MonitorSmartphone, Shield, User } from 'lucide-react';
import { useEffect, useState } from 'react';

import Avatar from '@/components/avatar';
import Field from '@/components/field';
import PasskeySettings, { type Passkey } from '@/components/passkey-settings';
import SelectField from '@/components/select-field';
import TwoFactorSettings, { type TwoFactorState } from '@/components/two-factor-settings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    passkeys: Passkey[];
    two_factor: TwoFactorState;
    recovery_codes: string[] | null;
}

type ProfileTab = 'conta' | 'seguranca' | 'dispositivos';

function isProfileTab(value: string | null | undefined): value is ProfileTab {
    return value === 'conta' || value === 'seguranca' || value === 'dispositivos';
}

function parseQueryTab(url: string): ProfileTab | null {
    const parsed = new URL(url, 'http://localhost');
    const tab = parsed.searchParams.get('aba');

    return isProfileTab(tab) ? tab : null;
}

function parseHashTab(url: string): ProfileTab | null {
    const parsed = new URL(url, 'http://localhost');
    const tab = parsed.hash.replace(/^#/, '');

    return isProfileTab(tab) ? tab : null;
}

function buildTabUrl(currentUrl: string, tab: ProfileTab): string {
    const parsed = new URL(currentUrl, 'http://localhost');
    parsed.searchParams.set('aba', tab);
    parsed.hash = '';

    return `${parsed.pathname}${parsed.search}`;
}

function inferFallbackTab({
    recoveryCodes,
    twoFactorSetup,
    status,
}: {
    recoveryCodes: string[] | null;
    twoFactorSetup: TwoFactorState['setup'];
    status: string | null;
}): ProfileTab {
    if (recoveryCodes || twoFactorSetup) {
        return 'seguranca';
    }

    if (status) {
        if (status.includes('Passkey') || status.includes('duas etapas')) {
            return 'seguranca';
        }
        if (status.includes('dispositivos')) {
            return 'dispositivos';
        }
    }

    return 'conta';
}

function resolveTab(
    url: string,
    context: {
        recoveryCodes: string[] | null;
        twoFactorSetup: TwoFactorState['setup'];
        status: string | null;
    },
): ProfileTab {
    return parseQueryTab(url) ?? parseHashTab(url) ?? inferFallbackTab(context);
}

const TIMEZONES = [
    { value: 'America/Sao_Paulo', label: 'Brasília (America/Sao_Paulo)' },
    { value: 'America/Manaus', label: 'Manaus (America/Manaus)' },
    { value: 'America/Fortaleza', label: 'Fortaleza (America/Fortaleza)' },
    { value: 'America/Rio_Branco', label: 'Rio Branco (America/Rio_Branco)' },
    { value: 'America/Noronha', label: 'Fernando de Noronha (America/Noronha)' },
    { value: 'Europe/Lisbon', label: 'Lisboa (Europe/Lisbon)' },
    { value: 'UTC', label: 'UTC' },
];

export default function Profile({ passkeys, two_factor, recovery_codes }: Props) {
    const { props, url } = usePage<SharedProps>();
    const { user, status } = props;
    const [pendingTab, setPendingTab] = useState<ProfileTab | null>(null);

    const resolvedTab = resolveTab(url, {
        recoveryCodes: recovery_codes,
        twoFactorSetup: two_factor.setup,
        status,
    });
    const activeTab = pendingTab ?? resolvedTab;

    // Normalize hash links (#seguranca) to ?aba= so Referer preserves the tab across Redirect::back().
    useEffect(() => {
        const hashTab = parseHashTab(window.location.href);

        if (hashTab && !parseQueryTab(url)) {
            router.replace({
                url: buildTabUrl(url, hashTab),
                preserveState: true,
                preserveScroll: true,
                preserveFlash: true,
            });
        }
    }, [url]);

    const handleTabChange = (value: string) => {
        if (!isProfileTab(value) || value === activeTab) {
            return;
        }

        setPendingTab(value);
        router.replace({
            url: buildTabUrl(url, value),
            preserveState: true,
            preserveScroll: true,
            preserveFlash: true,
            ...(status ? { props: (current) => ({ ...current, status: null }) } : {}),
            onFinish: () => {
                setPendingTab((current) => (current === value ? null : current));
            },
        });
    };

    return (
        <AppLayout title="Perfil" description="Gerencie sua conta, segurança e dispositivos.">
            <Head title="Perfil" />

            <Button
                type="button"
                variant="ghost"
                className="-ml-2 self-start"
                onClick={() => {
                    if (window.history.length > 1) {
                        window.history.back();
                    } else {
                        router.get('/app');
                    }
                }}
            >
                <ChevronLeft aria-hidden="true" /> Voltar
            </Button>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="gap-5">
                <TabsList
                    aria-label="Seções do perfil"
                    className="grid w-full grid-cols-3 group-data-horizontal/tabs:h-12 md:group-data-horizontal/tabs:h-10"
                >
                    <TabsTrigger value="conta" className="gap-1.5 text-[13px] sm:text-sm">
                        <User className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Conta</span>
                    </TabsTrigger>
                    <TabsTrigger value="seguranca" className="gap-1.5 text-[13px] sm:text-sm">
                        <Shield className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Segurança</span>
                    </TabsTrigger>
                    <TabsTrigger value="dispositivos" className="gap-1.5 text-[13px] sm:text-sm">
                        <MonitorSmartphone className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Dispositivos</span>
                    </TabsTrigger>
                </TabsList>

                <TabsContent
                    value="conta"
                    className="focus-visible:ring-ring/50 flex flex-col gap-4 focus-visible:rounded-xl focus-visible:ring-2"
                >
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Mail className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                                Dados da conta
                            </CardTitle>
                            <CardDescription>Informações usadas para identificar seu acesso.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-5">
                            <div className="flex items-center gap-3">
                                <Avatar name={user?.name ?? ''} size="lg" />
                                <div className="flex min-w-0 flex-col gap-0.5">
                                    <p className="truncate font-semibold">{user?.name || 'Sem nome'}</p>
                                    <p className="text-muted-foreground truncate text-sm">{user?.email}</p>
                                </div>
                            </div>
                            <Form
                                key={`${user?.name ?? ''}-${user?.timezone ?? ''}`}
                                action="/app/perfil"
                                method="put"
                                options={{ preserveScroll: true }}
                                className="flex flex-col gap-3"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <Field
                                            label="Nome"
                                            name="nome"
                                            defaultValue={user?.name ?? ''}
                                            error={errors.nome}
                                            maxLength={120}
                                            autoComplete="name"
                                            required
                                        />
                                        <SelectField
                                            label="Fuso horário"
                                            name="timezone"
                                            defaultValue={user?.timezone ?? 'America/Sao_Paulo'}
                                            options={TIMEZONES}
                                            error={errors.timezone}
                                        />
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="w-full sm:w-auto sm:self-start"
                                        >
                                            {processing ? 'Salvando…' : 'Salvar dados'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <KeyRound className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
                                Trocar senha
                            </CardTitle>
                            <CardDescription>Use uma senha com pelo menos 8 caracteres.</CardDescription>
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
                                        <input
                                            type="email"
                                            autoComplete="username"
                                            value={user?.email ?? ''}
                                            readOnly
                                            hidden
                                        />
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
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="w-full sm:w-auto sm:self-start"
                                        >
                                            Salvar senha
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent
                    value="seguranca"
                    className="focus-visible:ring-ring/50 flex flex-col gap-4 focus-visible:rounded-xl focus-visible:ring-2"
                >
                    <PasskeySettings passkeys={passkeys} />
                    <TwoFactorSettings twoFactor={two_factor} recoveryCodes={recovery_codes} />
                </TabsContent>

                <TabsContent
                    value="dispositivos"
                    className="focus-visible:ring-ring/50 flex flex-col gap-4 focus-visible:rounded-xl focus-visible:ring-2"
                >
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <MonitorSmartphone
                                    className="text-muted-foreground size-4 shrink-0"
                                    aria-hidden="true"
                                />
                                Outros dispositivos
                            </CardTitle>
                            <CardDescription>
                                Encerra as sessões abertas em outros aparelhos. Este aparelho continua conectado.
                            </CardDescription>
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
                                        <input
                                            type="email"
                                            autoComplete="username"
                                            value={user?.email ?? ''}
                                            readOnly
                                            hidden
                                        />
                                        <Field
                                            label="Sua senha"
                                            name="password"
                                            id="sessions_password"
                                            type="password"
                                            autoComplete="current-password"
                                            required
                                            error={errors.password}
                                        />
                                        <Button
                                            type="submit"
                                            variant="outline"
                                            disabled={processing}
                                            className="w-full sm:w-auto sm:self-start"
                                        >
                                            Sair dos outros dispositivos
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
            <Button asChild variant="outline" size="lg" className="w-full">
                <Link href="/logout" method="post" as="button">
                    Sair da conta
                </Link>
            </Button>
        </AppLayout>
    );
}
