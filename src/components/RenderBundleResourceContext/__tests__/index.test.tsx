import { act, fireEvent, render, screen } from '@testing-library/react';
import { notification } from 'antd';
import { Bundle, Patient } from 'fhir/r4b';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useClinicalContext } from '@beda.software/fhir-questionnaire';
import { WithId } from '@beda.software/fhir-react';
import { failure, RemoteDataResult, success } from '@beda.software/remote-data';

vi.mock('src/services/fhir', () => ({
    getFHIRResources: vi.fn(),
}));

import { BundleRecordContext, RenderBundleResourceContext } from 'src/components/RenderBundleResourceContext';
import { getFHIRResources } from 'src/services/fhir';

type PatientBundleResult = RemoteDataResult<Bundle<WithId<Patient>>>;

function patientBundle(id: string, family: string): Bundle<WithId<Patient>> {
    return {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [{ resource: { resourceType: 'Patient', id, name: [{ family }] } }],
    };
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => {
        resolve = r;
    });

    return { promise, resolve };
}

const onMount = vi.fn();
const onClinicalContext = vi.fn();

function PatientProbe({ context }: { context: BundleRecordContext<Patient> }) {
    const { parameters } = useClinicalContext();

    useEffect(() => {
        onMount();
    }, []);

    useEffect(() => {
        onClinicalContext(parameters);
    }, [parameters]);

    return (
        <div>
            <span>{context.resource.name?.[0]?.family}</span>
            <button onClick={context.reload}>reload</button>
        </div>
    );
}

function PatientPage() {
    return (
        <RenderBundleResourceContext<Patient>
            resourceType="Patient"
            getSearchParams={({ id }) => ({ _id: id as string })}
        >
            {(context) => <PatientProbe context={context} />}
        </RenderBundleResourceContext>
    );
}

function mockResponse(result: PatientBundleResult) {
    vi.mocked(getFHIRResources).mockResolvedValueOnce(result);
}

describe('RenderBundleResourceContext', () => {
    beforeEach(() => {
        vi.mocked(getFHIRResources).mockReset();
        vi.mocked(useParams).mockReturnValue({ id: 'p1' });
    });

    it('keeps the content mounted while reloading and shows the new data', async () => {
        mockResponse(success(patientBundle('p1', 'Smith')));
        render(<PatientPage />);
        await screen.findByText('Smith');

        const reloadResponse = deferred<PatientBundleResult>();
        vi.mocked(getFHIRResources).mockReturnValueOnce(reloadResponse.promise);
        fireEvent.click(screen.getByText('reload'));

        expect(screen.getByText('Smith')).toBeInTheDocument();

        await act(async () => reloadResponse.resolve(success(patientBundle('p1', 'Smythe'))));

        expect(screen.getByText('Smythe')).toBeInTheDocument();
        expect(onMount).toHaveBeenCalledTimes(1);
    });

    it('keeps the old data and notifies when the reload fails', async () => {
        const notify = vi.spyOn(notification, 'error');
        mockResponse(success(patientBundle('p1', 'Smith')));
        render(<PatientPage />);
        await screen.findByText('Smith');

        mockResponse(
            failure({
                resourceType: 'OperationOutcome',
                issue: [{ severity: 'error', code: 'exception', diagnostics: 'Server error' }],
            }),
        );
        await act(async () => fireEvent.click(screen.getByText('reload')));

        expect(screen.getByText('Smith')).toBeInTheDocument();
        expect(notify).toHaveBeenCalledTimes(1);
        expect(onMount).toHaveBeenCalledTimes(1);
    });

    it('loads the other resource from scratch when the route params change', async () => {
        mockResponse(success(patientBundle('p1', 'Smith')));
        const { rerender } = render(<PatientPage />);
        await screen.findByText('Smith');

        const otherResponse = deferred<PatientBundleResult>();
        vi.mocked(getFHIRResources).mockReturnValueOnce(otherResponse.promise);
        vi.mocked(useParams).mockReturnValue({ id: 'p2' });
        rerender(<PatientPage />);

        expect(screen.queryByText('Smith')).not.toBeInTheDocument();

        await act(async () => otherResponse.resolve(success(patientBundle('p2', 'Jones'))));

        expect(screen.getByText('Jones')).toBeInTheDocument();
        expect(getFHIRResources).toHaveBeenLastCalledWith('Patient', { _id: 'p2' });
        expect(onMount).toHaveBeenCalledTimes(2);
    });

    it('keeps the same clinical context when a reload returns the same content', async () => {
        mockResponse(success(patientBundle('p1', 'Smith')));
        render(<PatientPage />);
        await screen.findByText('Smith');

        mockResponse(success(patientBundle('p1', 'Smith')));
        await act(async () => fireEvent.click(screen.getByText('reload')));

        expect(getFHIRResources).toHaveBeenCalledTimes(2);
        expect(onClinicalContext).toHaveBeenCalledTimes(1);
    });

    it('applies only the latest reload when an older one resolves last', async () => {
        mockResponse(success(patientBundle('p1', 'Smith')));
        render(<PatientPage />);
        await screen.findByText('Smith');

        const olderResponse = deferred<PatientBundleResult>();
        const newerResponse = deferred<PatientBundleResult>();
        vi.mocked(getFHIRResources)
            .mockReturnValueOnce(olderResponse.promise)
            .mockReturnValueOnce(newerResponse.promise);
        fireEvent.click(screen.getByText('reload'));
        fireEvent.click(screen.getByText('reload'));

        await act(async () => newerResponse.resolve(success(patientBundle('p1', 'Newer'))));
        await act(async () => olderResponse.resolve(success(patientBundle('p1', 'Older'))));

        expect(screen.getByText('Newer')).toBeInTheDocument();
        expect(screen.queryByText('Older')).not.toBeInTheDocument();
    });
});
