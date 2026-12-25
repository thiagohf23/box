function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export type JsonResult<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string>; message: string };

async function parseJsonResponse<T>(response: Response): Promise<JsonResult<T>> {
    const payload = await response.json().catch(() => ({}));

    if (response.ok) {
        return { ok: true, data: payload as T };
    }

    const rawErrors = (payload as { errors?: Record<string, string | string[]> }).errors ?? {};
    const errors: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawErrors)) {
        errors[key] = Array.isArray(val) ? (val[0] ?? '') : String(val);
    }

    const message =
        typeof (payload as { message?: unknown }).message === 'string'
            ? (payload as { message: string }).message
            : 'Não foi possível concluir agora.';

    return { ok: false, errors, message };
}

export async function postJson<T>(url: string, body: Record<string, unknown> = {}): Promise<JsonResult<T>> {
    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        body: JSON.stringify(body),
    });

    return parseJsonResponse<T>(response);
}

export async function postFormData<T>(url: string, body: FormData): Promise<JsonResult<T>> {
    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        body,
    });

    return parseJsonResponse<T>(response);
}

export async function deleteJson<T>(url: string): Promise<JsonResult<T>> {
    const response = await fetch(url, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-XSRF-TOKEN': xsrfToken(),
        },
    });

    return parseJsonResponse<T>(response);
}

export async function getJson<T>(url: string): Promise<T> {
    const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Erro ${response.status}`);
    }

    return (await response.json()) as T;
}
