import type { AxiosRequestConfig } from 'axios';

import config from '@beda.software/emr-config';

import { aidboxService, axiosInstance } from 'src/services/fhir';

function aidboxUrl(path: string) {
    return new URL(path, new URL(config.baseURL, window.location.origin));
}

function passwordResetConfig(operation: 'request-password-reset' | 'confirm-password-reset') {
    return {
        method: 'POST',
        url: aidboxUrl(`/emr-auth/${operation}`).href,
        headers: { Authorization: false, 'Cache-Control': false },
        withCredentials: false,
        withXSRFToken: false,
        // The browser's XHR adapter sends same-origin cookies and follows redirects.
        adapter: 'fetch',
        fetchOptions: { redirect: 'error' },
    } satisfies AxiosRequestConfig;
}

export function postPasswordResetRequest(email: string, clientId?: string) {
    return aidboxService<unknown, unknown>({
        ...passwordResetConfig('request-password-reset'),
        data: { email, client_id: clientId },
    });
}

type PasswordResetError = { status?: number } | string;

export function postPasswordResetConfirmation(token: string) {
    return aidboxService<string | undefined, PasswordResetError>({
        ...passwordResetConfig('confirm-password-reset'),
        data: { token },
        // Aidbox service exposes the response body, so preserve the status on failures here.
        transformResponse: [
            ...[axiosInstance.defaults.transformResponse ?? []].flat(),
            (data: { resetUrl?: unknown } | undefined, _headers, status = 0) => {
                if (status < 200 || status >= 300) {
                    return { status };
                }

                return getNativePasswordResetUrl(data?.resetUrl);
            },
        ],
    });
}

function getNativePasswordResetUrl(resetUrl: unknown) {
    if (typeof resetUrl !== 'string') {
        return undefined;
    }

    const nativeUrl = aidboxUrl('/auth/reset-password');
    const destination = new URL(resetUrl, nativeUrl.origin);

    if (destination.origin === nativeUrl.origin && destination.pathname === nativeUrl.pathname) {
        return destination.href;
    }

    return undefined;
}
