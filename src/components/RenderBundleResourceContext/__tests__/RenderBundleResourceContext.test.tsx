import { act, render, screen, waitFor } from '@testing-library/react';
import { Bundle, ParametersParameter, Patient } from 'fhir/r4b';
import { useEffect } from 'react';
import { MemoryRouter, NavigateFunction, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getFirstParameter, useClinicalContext } from '@beda.software/fhir-questionnaire';
import { WithId } from '@beda.software/fhir-react';
import { RemoteDataResult, success } from '@beda.software/remote-data';

vi.mock('src/services/fhir', () => ({ getFHIRResources: vi.fn() }));

import { getFHIRResources } from 'src/services/fhir';

import { RenderBundleResourceContext } from '..';

type PatientResponse = RemoteDataResult<Bundle<WithId<Patient>>>;

const getPatientResponse = (id: string, gender?: Patient['gender']): PatientResponse =>
    success({
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: { resourceType: 'Patient', id, gender } }],
    });

const mockSearch = (search: (id: string) => Promise<PatientResponse>) =>
    vi
        .mocked(getFHIRResources)
        .mockImplementation(((_resourceType: string, params: { _id: string }) =>
            search(params._id)) as unknown as typeof getFHIRResources);

let navigate: NavigateFunction;
let reload: () => void;
let contexts: ParametersParameter[][];
const onMount = vi.fn();
const onUnmount = vi.fn();

function Navigator() {
    navigate = useNavigate();

    return null;
}

function Content({ patient }: { patient: Patient }) {
    const { parameters } = useClinicalContext();

    useEffect(() => {
        contexts.push(parameters);
    }, [parameters]);

    useEffect(() => {
        onMount();

        return onUnmount;
    }, []);

    return (
        <div data-testid="content">
            {patient.id} {patient.gender}
        </div>
    );
}

function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/patients/p-1']}>
            <Navigator />
            <Routes>
                <Route
                    path="/patients/:id/*"
                    element={
                        <RenderBundleResourceContext<Patient>
                            resourceType="Patient"
                            getSearchParams={({ id }) => ({ _id: id })}
                        >
                            {(context) => {
                                reload = context.reload;

                                return <Content patient={context.resource} />;
                            }}
                        </RenderBundleResourceContext>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

describe('RenderBundleResourceContext', () => {
    beforeEach(() => {
        contexts = [];
        vi.clearAllMocks();
        mockSearch(async (id) => getPatientResponse(id));
    });

    test('keeps the content mounted on reload and renders the new data', async () => {
        renderPage();
        await screen.findByTestId('content');

        mockSearch(async (id) => getPatientResponse(id, 'female'));
        act(() => reload());

        await waitFor(() => expect(screen.getByTestId('content')).toHaveTextContent('p-1 female'));
        expect(onMount).toHaveBeenCalledTimes(1);
        expect(onUnmount).not.toHaveBeenCalled();
        expect(getFirstParameter(contexts[contexts.length - 1]!, 'Patient')?.resource).toMatchObject({
            gender: 'female',
        });
    });

    test('keeps the clinical context when a reload returns the same data', async () => {
        renderPage();
        await screen.findByTestId('content');

        await act(async () => reload());

        expect(getFHIRResources).toHaveBeenCalledTimes(2);
        expect(contexts).toHaveLength(1);
    });

    test('keeps the data and the clinical context when only a nested route changes', async () => {
        renderPage();
        await screen.findByTestId('content');

        await act(async () => navigate('/patients/p-1/encounters'));

        expect(getFHIRResources).toHaveBeenCalledTimes(1);
        expect(onUnmount).not.toHaveBeenCalled();
        expect(contexts).toHaveLength(1);
    });

    test('loads the other resource when the route id changes', async () => {
        renderPage();
        await screen.findByTestId('content');

        act(() => navigate('/patients/p-2'));

        expect(screen.queryByTestId('content')).not.toBeInTheDocument();
        expect(await screen.findByTestId('content')).toHaveTextContent('p-2');
        expect(getFirstParameter(contexts[contexts.length - 1]!, 'Patient')?.resource).toMatchObject({ id: 'p-2' });
    });

    test('ignores a late response for the previous resource', async () => {
        const resolvers: Record<string, () => void> = {};
        mockSearch((id) => new Promise((resolve) => (resolvers[id] = () => resolve(getPatientResponse(id)))));

        renderPage();
        await waitFor(() => expect(resolvers['p-1']).toBeDefined());
        act(() => navigate('/patients/p-2'));
        await waitFor(() => expect(resolvers['p-2']).toBeDefined());

        await act(async () => resolvers['p-2']!());
        await act(async () => resolvers['p-1']!());

        expect(screen.getByTestId('content')).toHaveTextContent('p-2');
    });
});
