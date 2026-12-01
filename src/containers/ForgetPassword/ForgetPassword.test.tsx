import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import config from '@beda.software/emr-config';

import { App } from 'src/containers/App';

import { getNativePasswordResetUrl } from './utils';

vi.unmock('react-router-dom');
vi.mock('src/containers/SetPassword', () => ({ SetPassword: () => <p>Existing password route</p> }));
vi.mock('src/services/auth', async () => ({
    ...(await vi.importActual<typeof import('src/services/auth')>('src/services/auth')),
    getToken: () => undefined,
}));

const fetchMock = vi.fn();

beforeEach(() => {
    i18n.loadAndActivate({ locale: 'en', messages: {} });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() })),
    );
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    window.history.replaceState(null, '', '/');
});

function renderApp(path: string) {
    window.history.replaceState(null, '', path);
    return render(
        <I18nProvider i18n={i18n}>
            <App />
        </I18nProvider>,
    );
}

test.each([
    { query: '', clientId: undefined },
    { query: '?client_id=emr-web', clientId: 'emr-web' },
])('requests a password reset for client $clientId', async ({ query, clientId }) => {
    fetchMock.mockResolvedValue(new Response(null, { status: 202 }));
    renderApp(`/forgot-password${query}`);

    fireEvent.change(await screen.findByRole('textbox', { name: 'Email' }), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText(/If an account exists/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
        new URL('/emr-auth/request-password-reset', config.baseURL),
        expect.objectContaining({
            method: 'POST',
            credentials: 'omit',
            body: JSON.stringify({ email: 'user@example.com', client_id: clientId }),
        }),
    );
});

test('confirms the fragment token only when Continue is clicked and offers a new link after rejection', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 400 }));
    renderApp('/forgot-password?client_id=emr-web#token=signed%2Btoken');

    const continueButton = await screen.findByRole('button', { name: 'Continue' });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(continueButton);

    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
        new URL('/emr-auth/confirm-password-reset', config.baseURL),
        expect.objectContaining({
            method: 'POST',
            credentials: 'omit',
            body: JSON.stringify({ token: 'signed+token' }),
        }),
    );

    fireEvent.click(screen.getByRole('link', { name: 'Request a new link' }));
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeTruthy();
    expect(window.location.search).toBe('?client_id=emr-web');
    expect(window.location.hash).toBe('');
});

test('preserves the existing anonymous password route', async () => {
    renderApp('/reset-password/legacy-token');
    expect(await screen.findByText('Existing password route')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
});

test('accepts native password URLs and rejects other destinations', () => {
    const resetPath = '/auth/reset-password?token=native-token';
    const nativeUrl = new URL(resetPath, config.baseURL).href;

    expect(getNativePasswordResetUrl(nativeUrl)).toBe(nativeUrl);
    expect(getNativePasswordResetUrl(resetPath)).toBe(nativeUrl);
    expect(() => getNativePasswordResetUrl('/auth/authorize')).toThrow();
    expect(() => getNativePasswordResetUrl(`https://unrelated.example${resetPath}`)).toThrow();
});
