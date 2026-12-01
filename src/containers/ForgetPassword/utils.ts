import config from '@beda.software/emr-config';

function aidboxUrl(path: string) {
    return new URL(path, new URL(config.baseURL, window.location.origin));
}

export function postPasswordReset(
    operation: 'request-password-reset' | 'confirm-password-reset',
    body: Record<string, string | undefined>,
) {
    return fetch(aidboxUrl(`/emr-auth/${operation}`), {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

export function getNativePasswordResetUrl(resetUrl: string) {
    const nativeUrl = aidboxUrl('/auth/reset-password');
    const destination = new URL(resetUrl, nativeUrl.origin);

    if (destination.origin !== nativeUrl.origin || destination.pathname !== nativeUrl.pathname) {
        throw new Error('Unexpected password reset URL');
    }

    return destination.href;
}
