import { useState } from 'react';

import { isFailure, isSuccess } from '@beda.software/remote-data';

import { postPasswordResetConfirmation, postPasswordResetRequest } from './utils';

type RequestState = 'ready' | 'submitting' | 'error' | 'sent';
type ConfirmationState = 'ready' | 'submitting' | 'error' | 'invalid';

export function usePasswordResetRequest(clientId?: string) {
    const [state, setState] = useState<RequestState>('ready');

    async function requestPasswordReset({ email }: { email: string }) {
        setState('submitting');

        const response = await postPasswordResetRequest(email, clientId);
        setState(isSuccess(response) ? 'sent' : 'error');
    }

    return { state, requestPasswordReset };
}

export function usePasswordResetConfirmation(token: string) {
    const [state, setState] = useState<ConfirmationState>('ready');

    async function confirmPasswordReset() {
        setState('submitting');

        const response = await postPasswordResetConfirmation(token);
        if (isFailure(response)) {
            const invalidLink = typeof response.error !== 'string' && response.error.status === 400;
            setState(invalidLink ? 'invalid' : 'error');
            return;
        }

        if (!response.data) {
            setState('error');
            return;
        }

        window.location.replace(response.data);
    }

    return { state, confirmPasswordReset };
}
