import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Bundle, Patient, QuestionnaireResponse } from 'fhir/r4b';
import { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WithId } from '@beda.software/fhir-react';
import { success } from '@beda.software/remote-data';

// Undoes the global react-router-dom mock from src/setupTests.ts
vi.mock('react-router-dom', async () => vi.importActual('react-router-dom'));

vi.mock('src/services/fhir', () => ({
    getFHIRResources: vi.fn(),
    patchFHIRResource: vi.fn(),
}));

vi.mock('src/services/document', () => ({
    deleteDocument: vi.fn(),
}));

vi.mock('src/containers/PatientDetails/PatientDocument', () => ({
    PatientDocument: (props: { onSuccess?: () => void; onCancel?: () => void }) => (
        <div>
            <span>edit form</span>
            <button onClick={() => props.onSuccess?.()}>save edit</button>
            <button onClick={() => props.onCancel?.()}>cancel edit</button>
        </div>
    ),
}));

vi.mock('src/containers/PatientDetails/PatientDocument/ProvenanceClinicalContext', () => ({
    ProvenanceClinicalContext: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('src/containers/PatientDetails/PatientDocument/usePatientDocument', () => ({
    usePatientDocument: ({ questionnaireResponse }: { questionnaireResponse: QuestionnaireResponse }) => ({
        response: success({
            document: {
                formData: {
                    context: {
                        questionnaire: { resourceType: 'Questionnaire', status: 'active', title: 'Vitals' },
                        questionnaireResponse,
                        launchContextParameters: [],
                    },
                    formValues: {},
                },
            },
        }),
    }),
}));

vi.mock('src/components/QuestionnaireResponseForm', () => ({
    ReadonlyQuestionnaireResponseForm: () => <span>document view</span>,
}));

vi.mock('src/containers/PatientDetails/DocumentHistory', () => ({
    DocumentHistory: () => <span>history</span>,
}));

import {
    PatientDocumentDetails,
    PatientDocumentDetailsProps,
} from 'src/containers/PatientDetails/PatientDocumentDetails';
import { deleteDocument } from 'src/services/document';
import { getFHIRResources } from 'src/services/fhir';

const patient: WithId<Patient> = { resourceType: 'Patient', id: 'p1' };
const listPath = '/patients/p1/documents';
const documentPath = `${listPath}/qr1`;
const editPath = `${documentPath}/edit`;
const outsidePath = '/outside';

function mockDocument(status: QuestionnaireResponse['status']) {
    const bundle: Bundle<WithId<QuestionnaireResponse>> = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: { resourceType: 'QuestionnaireResponse', id: 'qr1', status, questionnaire: 'vitals' } }],
    };
    vi.mocked(getFHIRResources).mockResolvedValue(success(bundle));
}

function CurrentLocation() {
    return <span data-testid="location">{useLocation().pathname}</span>;
}

function BackButton() {
    const navigate = useNavigate();

    return <button onClick={() => navigate(-1)}>browser back</button>;
}

function NavigatingOnEditSuccess() {
    const navigate = useNavigate();

    return <PatientDocumentDetails patient={patient} onEditSuccess={() => navigate(outsidePath)} />;
}

interface RenderOptions {
    history: string[];
    props?: Partial<PatientDocumentDetailsProps>;
    element?: ReactNode;
    relativeSplatPath?: boolean;
}

function renderDocument({ history, props = {}, element, relativeSplatPath = false }: RenderOptions) {
    render(
        <I18nProvider i18n={i18n}>
            <MemoryRouter
                initialEntries={history}
                initialIndex={history.length - 1}
                future={{ v7_relativeSplatPath: relativeSplatPath }}
            >
                <Routes>
                    <Route
                        path="/patients/:id/documents/:qrId/*"
                        element={element ?? <PatientDocumentDetails patient={patient} {...props} />}
                    />
                    <Route path="*" element={<span>outside the document</span>} />
                </Routes>
                <CurrentLocation />
                <BackButton />
            </MemoryRouter>
        </I18nProvider>,
    );
}

function expectLocation(path: string) {
    expect(screen.getByTestId('location').textContent).toBe(path);
}

describe('PatientDocumentDetails', () => {
    beforeEach(() => {
        i18n.activate('en');
        vi.mocked(getFHIRResources).mockReset();
        vi.mocked(deleteDocument).mockResolvedValue(success(null));
    });

    describe.each([false, true])('with v7_relativeSplatPath %s', (relativeSplatPath) => {
        describe.each(['save edit', 'cancel edit'])('on %s', (action) => {
            it('goes back to the document when the edit was opened from it', async () => {
                mockDocument('in-progress');
                renderDocument({ history: [listPath, documentPath], relativeSplatPath });

                fireEvent.click(await screen.findByText('Edit'));
                fireEvent.click(await screen.findByText(action));

                expect(await screen.findByText('document view')).toBeInTheDocument();
                expectLocation(documentPath);

                fireEvent.click(screen.getByText('browser back'));

                await waitFor(() => expectLocation(listPath));
            });

            it('replaces the edit with the document when the edit was opened directly', async () => {
                mockDocument('in-progress');
                renderDocument({ history: [outsidePath, editPath], relativeSplatPath });

                fireEvent.click(await screen.findByText(action));

                expect(await screen.findByText('document view')).toBeInTheDocument();
                expectLocation(documentPath);

                fireEvent.click(screen.getByText('browser back'));

                await waitFor(() => expectLocation(outsidePath));
            });
        });
    });

    it('reloads the document and calls onEditSuccess after an edit is saved', async () => {
        mockDocument('in-progress');
        const onEditSuccess = vi.fn();
        renderDocument({ history: [listPath, documentPath, editPath], props: { onEditSuccess } });

        fireEvent.click(await screen.findByText('save edit'));

        expect(await screen.findByText('document view')).toBeInTheDocument();
        expect(getFHIRResources).toHaveBeenCalledTimes(2);
        expect(onEditSuccess).toHaveBeenCalledTimes(1);
    });

    it('keeps the navigation done by onEditSuccess', async () => {
        mockDocument('in-progress');
        renderDocument({ history: [listPath, editPath], element: <NavigatingOnEditSuccess /> });

        fireEvent.click(await screen.findByText('save edit'));

        await waitFor(() => expectLocation(outsidePath));
    });

    it('calls onDelete after a draft is deleted', async () => {
        mockDocument('in-progress');
        const onDelete = vi.fn();
        renderDocument({ history: [listPath, documentPath], props: { onDelete } });

        fireEvent.click(await screen.findByText('Delete'));
        fireEvent.click(await screen.findByText('Yes'));

        await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
        expect(deleteDocument).toHaveBeenCalledWith('qr1');
        expectLocation(documentPath);
    });

    it('goes back after a draft is deleted without onDelete', async () => {
        mockDocument('in-progress');
        renderDocument({ history: [listPath, documentPath] });

        fireEvent.click(await screen.findByText('Delete'));
        fireEvent.click(await screen.findByText('Yes'));

        await waitFor(() => expectLocation(listPath));
    });

    it('redirects the edit of an entered-in-error document to the document', async () => {
        mockDocument('entered-in-error');
        renderDocument({ history: [listPath, documentPath, editPath] });

        expect(await screen.findByText('document view')).toBeInTheDocument();
        expect(screen.queryByText('edit form')).not.toBeInTheDocument();
        expectLocation(documentPath);
    });
});
