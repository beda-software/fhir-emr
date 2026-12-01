import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';

import config from '@beda.software/emr-config';

import { restoreUserSession } from 'src/containers/App/utils';
import { EMR } from 'src/containers/EMR';
import { getToken } from 'src/services/auth';

import { getNativePasswordResetUrl } from './utils';

vi.unmock('react-router-dom');
vi.mock('src/components/BaseLayout', () => ({}));
vi.mock('src/containers/App/DefaultUserWithNoRoles', () => ({}));
vi.mock('src/containers/App/utils', () => ({ restoreUserSession: vi.fn() }));
vi.mock('src/containers/Appointment/PublicAppointment', () => ({}));
vi.mock('src/containers/PatientDetails/DocumentPrint', () => ({}));
vi.mock('src/services/auth', async () => ({
    ...(await vi.importActual<typeof import('src/services/auth')>('src/services/auth')),
    getToken: vi.fn(),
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

function renderEMR(path: string) {
    window.history.replaceState(null, '', path);
    return render(
        <I18nProvider i18n={i18n}>
            <EMR
                menuLayout={() => []}
                anonymousRoutes={<Route path="/reset-password/:code" element={<p>Existing password route</p>} />}
            />
        </I18nProvider>,
    );
}

test.each([
    { query: '', clientId: undefined },
    { query: '?client_id=emr-web', clientId: 'emr-web' },
])('requests a password reset for client $clientId', async ({ query, clientId }) => {
    fetchMock.mockResolvedValue(new Response(null, { status: 202 }));
    vi.mocked(getToken).mockReturnValue('existing-session');
    renderEMR(`/forgot-password${query}`);

    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText(/If an account exists/)).toBeTruthy();
    expect(restoreUserSession).not.toHaveBeenCalled();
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
    renderEMR('/forgot-password?client_id=emr-web#token=signed%2Btoken');

    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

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
    renderEMR('/reset-password/legacy-token');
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
