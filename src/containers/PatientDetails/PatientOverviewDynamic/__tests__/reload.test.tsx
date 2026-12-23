import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Bundle, Patient } from 'fhir/r4b';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WithId } from '@beda.software/fhir-react';
import { success } from '@beda.software/remote-data';

vi.mock('src/services/fhir', async () => ({
    ...(await vi.importActual<object>('src/services/fhir')),
    getFHIRResources: vi.fn(),
}));

vi.mock('src/utils/role', async () => ({
    ...(await vi.importActual<object>('src/utils/role')),
    selectCurrentUserRoleResource: () => ({ resourceType: 'Practitioner', id: 'practitioner-1' }),
}));

vi.mock('src/components/QuestionnaireResponseForm', () => ({
    QuestionnaireResponseForm: ({ onSuccess }: { onSuccess?: (response: object) => void }) => (
        <button onClick={() => onSuccess?.({})}>save form</button>
    ),
}));

import { PatientDashboardProvider } from 'src/components/Dashboard/contexts';
import { WidgetInfo } from 'src/components/Dashboard/types';
import { PatientReloadProvider } from 'src/containers/PatientDetails/Dashboard/contexts';
import { getFHIRResources } from 'src/services/fhir';
import { ThemeProvider } from 'src/theme';
import { questionnaireAction } from 'src/uberComponents/ResourceListPage/actions';

import { GeneralInformationDashboardContainer } from '../containers/GeneralIInformationDashboardContainer';
import { StandardCardContainerFabric } from '../containers/StandardCardContainerFabric';
import { PatientOverview } from '../index';

const patient: WithId<Patient> = { resourceType: 'Patient', id: 'p1' };
const emptyBundle: Bundle = { resourceType: 'Bundle', type: 'searchset', entry: [] };

const AllergyCard = StandardCardContainerFabric(
    () => ({ title: 'Allergies', key: 'allergies', icon: null, data: [], columns: [], getKey: () => '' }),
    { action: questionnaireAction('Add allergy', 'allergies') },
);

function renderOverview(widget: WidgetInfo, options: { reload?: () => void; contextReload?: () => void }) {
    const dashboard = { default: { top: [widget], left: [], right: [], bottom: [] } };

    render(
        <ThemeProvider>
            <I18nProvider i18n={i18n}>
                <PatientReloadProvider reload={options.contextReload ?? vi.fn()}>
                    <PatientDashboardProvider dashboard={dashboard}>
                        <PatientOverview patient={patient} reload={options.reload} />
                    </PatientDashboardProvider>
                </PatientReloadProvider>
            </I18nProvider>
        </ThemeProvider>,
    );
}

describe('PatientOverview reload', () => {
    beforeEach(() => {
        i18n.activate('en');
        vi.mocked(getFHIRResources).mockReset();
        vi.mocked(getFHIRResources).mockResolvedValue(success(emptyBundle as Bundle<any>));
    });

    it('a standard card reloads itself and the page after a save', async () => {
        const reload = vi.fn();
        renderOverview(
            { widget: AllergyCard, query: { resourceType: 'AllergyIntolerance', search: () => ({}) } },
            { reload },
        );

        fireEvent.click(await screen.findByText('Add allergy'));
        fireEvent.click(await screen.findByText('save form'));

        await waitFor(() => expect(getFHIRResources).toHaveBeenCalledTimes(2));
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('editing the patient reloads the page', async () => {
        const reload = vi.fn();
        renderOverview({ widget: GeneralInformationDashboardContainer }, { reload });

        fireEvent.click(await screen.findByText('Edit'));
        fireEvent.click(await screen.findByText('save form'));

        await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    });

    it('editing the patient falls back to PatientReloadProvider', async () => {
        const contextReload = vi.fn();
        renderOverview({ widget: GeneralInformationDashboardContainer }, { contextReload });

        fireEvent.click(await screen.findByText('Edit'));
        fireEvent.click(await screen.findByText('save form'));

        await waitFor(() => expect(contextReload).toHaveBeenCalledTimes(1));
    });
});
