import { useState } from 'react';

import { getNativePasswordResetUrl, postPasswordReset } from './utils';

type RequestState = 'ready' | 'submitting' | 'error' | 'sent';
type ConfirmationState = 'ready' | 'submitting' | 'error' | 'invalid';

export function usePasswordResetRequest(clientId?: string) {
    const [state, setState] = useState<RequestState>('ready');

    async function requestPasswordReset({ email }: { email: string }) {
        setState('submitting');

        try {
            const response = await postPasswordReset('request-password-reset', { email, client_id: clientId });
            setState(response.ok ? 'sent' : 'error');
        } catch {
            setState('error');
        }
    }

    return { state, requestPasswordReset };
}

export function usePasswordResetConfirmation(token: string) {
    const [state, setState] = useState<ConfirmationState>('ready');

    async function confirmPasswordReset() {
        setState('submitting');

        try {
            const response = await postPasswordReset('confirm-password-reset', { token });
            if (!response.ok) {
                setState(response.status === 400 ? 'invalid' : 'error');
                return;
            }

            const { resetUrl } = await response.json();
            window.location.replace(getNativePasswordResetUrl(resetUrl));
        } catch {
            setState('error');
        }
    }

    return { state, confirmPasswordReset };
}
