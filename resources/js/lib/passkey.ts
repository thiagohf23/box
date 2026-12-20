/** Passkeys exist only in secure contexts: `localhost` or HTTPS. */
export const passkeysSupported = () =>
    typeof window !== 'undefined' && typeof window.PublicKeyCredential?.parseCreationOptionsFromJSON === 'function';

export class PasskeyError extends Error {}

async function requestOptions<T>(url: string, body: object = {}): Promise<T> {
    const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '';

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(token),
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as { errors?: Record<string, string[]> } | null;
        const message = failure?.errors && Object.values(failure.errors)[0]?.[0];

        throw new PasskeyError(message ?? 'Não foi possível falar com o servidor. Tente de novo em um minuto.');
    }

    return (await response.json()) as T;
}

function serialize(credential: Credential | null): string {
    if (!(credential instanceof PublicKeyCredential)) {
        throw new PasskeyError('Operação cancelada.');
    }

    return JSON.stringify(credential.toJSON());
}

export async function createPasskey(currentPassword: string): Promise<string> {
    const { publicKey } = await requestOptions<{ publicKey: PublicKeyCredentialCreationOptionsJSON }>(
        '/app/perfil/passkeys/opcoes',
        { current_password: currentPassword },
    );

    return serialize(
        await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(publicKey) }),
    );
}

export async function getPasskey(): Promise<string> {
    const { publicKey } = await requestOptions<{ publicKey: PublicKeyCredentialRequestOptionsJSON }>(
        '/login/passkey/opcoes',
    );

    return serialize(
        await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(publicKey) }),
    );
}

export const passkeyMessage = (error: unknown) =>
    error instanceof PasskeyError ? error.message : 'A passkey foi cancelada ou não está disponível neste aparelho.';
