import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Bundle, Patient, QuestionnaireResponse } from 'fhir/r4b';
import { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WithId } from '@beda.software/fhir-react';
import { success } from '@beda.software/remote-data';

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

import { PatientDocumentDetails } from 'src/containers/PatientDetails/PatientDocumentDetails';
import { deleteDocument } from 'src/services/document';
import { getFHIRResources } from 'src/services/fhir';

const patient: WithId<Patient> = { resourceType: 'Patient', id: 'p1' };
const documentPath = '/patients/p1/documents/qr1';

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

function renderDocument(path: string, props: Partial<Parameters<typeof PatientDocumentDetails>[0]> = {}) {
    const history = [...new Set(['/patients/p1/documents', documentPath, path])];

    render(
        <I18nProvider i18n={i18n}>
            <MemoryRouter initialEntries={history} initialIndex={history.length - 1}>
                <Routes>
                    <Route
                        path="/patients/:id/documents/:qrId/*"
                        element={<PatientDocumentDetails patient={patient} {...props} />}
                    />
                    <Route path="*" element={<span>outside the document</span>} />
                </Routes>
                <CurrentLocation />
            </MemoryRouter>
        </I18nProvider>,
    );
}

describe('PatientDocumentDetails', () => {
    beforeEach(() => {
        i18n.activate('en');
        vi.mocked(getFHIRResources).mockReset();
        vi.mocked(deleteDocument).mockResolvedValue(success(null));
    });

    it('shows the document again and reloads it after an edit is saved', async () => {
        mockDocument('in-progress');
        const onEditSuccess = vi.fn();
        renderDocument(`${documentPath}/edit`, { onEditSuccess });

        fireEvent.click(await screen.findByText('save edit'));

        expect(await screen.findByText('document view')).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(documentPath);
        expect(getFHIRResources).toHaveBeenCalledTimes(2);
        expect(onEditSuccess).toHaveBeenCalledTimes(1);
    });

    it('shows the document again after an edit is cancelled', async () => {
        mockDocument('in-progress');
        renderDocument(`${documentPath}/edit`);

        fireEvent.click(await screen.findByText('cancel edit'));

        expect(await screen.findByText('document view')).toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(documentPath);
    });

    it('calls onDelete after a draft is deleted', async () => {
        mockDocument('in-progress');
        const onDelete = vi.fn();
        renderDocument(documentPath, { onDelete });

        fireEvent.click(await screen.findByText('Delete'));
        fireEvent.click(await screen.findByText('Yes'));

        await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
        expect(deleteDocument).toHaveBeenCalledWith('qr1');
        expect(screen.getByTestId('location')).toHaveTextContent(documentPath);
    });

    it('goes back after a draft is deleted without onDelete', async () => {
        mockDocument('in-progress');
        renderDocument(documentPath);

        fireEvent.click(await screen.findByText('Delete'));
        fireEvent.click(await screen.findByText('Yes'));

        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/patients\/p1\/documents$/));
    });

    it('redirects the edit of an entered-in-error document to the document', async () => {
        mockDocument('entered-in-error');
        renderDocument(`${documentPath}/edit`);

        expect(await screen.findByText('document view')).toBeInTheDocument();
        expect(screen.queryByText('edit form')).not.toBeInTheDocument();
        expect(screen.getByTestId('location')).toHaveTextContent(documentPath);
    });
});
