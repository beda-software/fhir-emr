import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Bundle, Patient } from 'fhir/r4b';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { success } from '@beda.software/remote-data';

vi.mock('src/services/fhir', async () => ({
    ...(await vi.importActual<object>('src/services/fhir')),
    service: vi.fn(),
}));

import { service } from 'src/services/fhir';
import { ThemeProvider } from 'src/theme';

import { ResourceListPageContent } from '../../ResourceListPageContent';
import { customAction, WebExtra } from '../actions';
import { ResourceListPage } from '../index';
import { ResourceListProps } from '../types';

const bundle: Bundle<Patient> = {
    resourceType: 'Bundle',
    type: 'searchset',
    total: 1,
    entry: [{ resource: { resourceType: 'Patient', id: 'p1', name: [{ family: 'Smith' }] } }],
};

const listProps: ResourceListProps<Patient, WebExtra> = {
    resourceType: 'Patient',
    getHeaderActions: ({ reload }) => [customAction(<button onClick={reload}>header action</button>)],
    getBatchActions: (_selected, { reload }) => [customAction(<button onClick={reload}>batch action</button>)],
};

const getTableColumns = () => [
    {
        title: 'Name',
        key: 'name',
        render: (_text: unknown, { resource }: { resource: Patient }) => resource.name?.[0]?.family,
    },
];

const lists = {
    ResourceListPage: (
        <ResourceListPage<Patient> {...listProps} headerTitle="Patients" getTableColumns={getTableColumns} />
    ),
    ResourceListPageContent: <ResourceListPageContent<Patient> {...listProps} getTableColumns={getTableColumns} />,
};

describe.each(Object.entries(lists))('%s', (_name, list) => {
    beforeEach(() => {
        i18n.activate('en');
        vi.mocked(service).mockReset();
        vi.mocked(service).mockResolvedValue(success(bundle));
    });

    it.each(['header action', 'batch action'])('a custom %s can reload the list', async (action) => {
        render(
            <ThemeProvider>
                <I18nProvider i18n={i18n}>{list}</I18nProvider>
            </ThemeProvider>,
        );
        await screen.findAllByText('Smith');
        const requestsBefore = vi.mocked(service).mock.calls.length;

        fireEvent.click(screen.getByText(action));

        await waitFor(() => expect(service).toHaveBeenCalledTimes(requestsBefore + 1));
        await screen.findAllByText('Smith');
    });
});
