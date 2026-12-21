import { Meta, StoryObj } from '@storybook/react';
import { Patient } from 'fhir/r4b';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { withColorSchemeDecorator } from 'src/storybook/decorators';

import { RouteTab, RouteTabBar, RouteTabs } from './index';

const tabs: Array<RouteTab<Patient>> = [
    { label: 'Overview', path: '', component: () => <></> },
    { label: 'Encounters', path: 'encounters', count: 3, component: () => <></> },
    { label: 'Allergies', path: 'allergies', closable: true, component: () => <></> },
    {
        label: 'Encounter',
        getLabel: ({ encounterId }) => `Encounter ${encounterId}`,
        path: 'encounters/:encounterId',
        closable: true,
        component: () => <></>,
    },
];

function Page() {
    const { pathname } = useLocation();

    return (
        <RouteTabs tabs={tabs}>
            <RouteTabBar />
            <p data-testid="pathname">{pathname}</p>
            <p>
                <Link to="allergies">Open allergies</Link> | <Link to="encounters/1">Open encounter 1</Link> |{' '}
                <Link to="encounters/2">Open encounter 2</Link> |{' '}
                <Link to="encounters/2/documents/5">Open a document in encounter 2</Link>
            </p>
        </RouteTabs>
    );
}

const meta: Meta<typeof RouteTabBar> = {
    title: 'uberComponents / RouteTabBar',
    component: RouteTabBar,
    decorators: [withColorSchemeDecorator],
};

export default meta;

export const ClosableTabs: StoryObj<typeof RouteTabBar> = {
    render: () => (
        <MemoryRouter initialEntries={['/patients/1']}>
            <Routes>
                <Route path="/patients/:id/*" element={<Page />} />
            </Routes>
        </MemoryRouter>
    ),
};
