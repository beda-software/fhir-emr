import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Bundle, Patient } from 'fhir/r4b';
import { useState } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { WithId } from '@beda.software/fhir-react';

import { ThemeProvider } from 'src/theme';
import { TabContext } from 'src/uberComponents/ResourceDetailPage/types';
import { RouteTab, RouteTabBar, RouteTabContent, RouteTabs, useCloseTab } from 'src/uberComponents/RouteTabBar';

// Undoes the global react-router-dom mock from src/setupTests.ts
vi.mock('react-router-dom', async () => vi.importActual('react-router-dom'));

const patient: WithId<Patient> = { resourceType: 'Patient', id: 'patient-1' };
const context: TabContext<WithId<Patient>> = {
    resource: patient,
    bundle: { resourceType: 'Bundle', type: 'searchset' } as Bundle,
    reload: vi.fn(),
};

function Counter({ name }: { name: string }) {
    const [count, setCount] = useState(0);

    return <button onClick={() => setCount(count + 1)}>{`${name} clicked ${count}`}</button>;
}

function SelfClosingNote() {
    const closeTab = useCloseTab();

    return <button onClick={closeTab}>delete note</button>;
}

function CloseDocumentButton() {
    const closeTab = useCloseTab();

    return <button onClick={closeTab}>close document</button>;
}

function Document() {
    return (
        <>
            <Counter name="document" />
            <Routes>
                <Route path="edit" element={<CloseDocumentButton />} />
            </Routes>
        </>
    );
}

function makeTabs(counts: { encounters?: number } = {}): Array<RouteTab<WithId<Patient>>> {
    return [
        { label: 'Overview', path: '', component: () => <p>overview content</p> },
        {
            label: 'Encounters',
            path: 'encounters',
            count: counts.encounters,
            component: () => <p>encounters content</p>,
        },
        { label: 'Allergies', path: 'allergies', closable: true, component: () => <p>allergies content</p> },
        { label: 'Notes', path: 'notes', closable: true, component: () => <SelfClosingNote /> },
        {
            label: 'Document',
            getLabel: ({ documentId }) => `Document ${documentId}`,
            path: 'documents/:documentId',
            closable: true,
            component: () => <Document />,
        },
    ];
}

function Page({ tabs }: { tabs: Array<RouteTab<WithId<Patient>>> }) {
    const { pathname } = useLocation();
    const navigate = useNavigate();

    return (
        <RouteTabs tabs={tabs}>
            <RouteTabBar />
            <RouteTabContent context={context} />
            <p data-testid="pathname">{pathname}</p>
            <nav>
                <Link to="/patients/1/allergies">go allergies</Link>
                <Link to="/patients/1/notes">go notes</Link>
                <Link to="/patients/1/encounters">go encounters</Link>
                <Link to="/patients/1/documents/1">go document 1</Link>
                <Link to="/patients/1/documents/2">go document 2</Link>
                <Link to="/patients/1/documents/1/edit">go document 1 edit</Link>
                <button onClick={() => navigate(-1)}>go back</button>
            </nav>
        </RouteTabs>
    );
}

function renderPage({ tabs = makeTabs(), initialPath = '/patients/1', relativeSplatPath = false } = {}) {
    const element = (currentTabs: Array<RouteTab<WithId<Patient>>>) => (
        <ThemeProvider>
            <MemoryRouter initialEntries={[initialPath]} future={{ v7_relativeSplatPath: relativeSplatPath }}>
                <Routes>
                    <Route path="/patients/:id/*" element={<Page tabs={currentTabs} />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>
    );
    const result = render(element(tabs));

    return {
        ...result,
        rerenderTabs: (nextTabs: Array<RouteTab<WithId<Patient>>>) => result.rerender(element(nextTabs)),
    };
}

function tabBar() {
    return within(screen.getByRole('tablist'));
}

function tabLabels() {
    return (
        tabBar()
            .getAllByRole('tab')
            // The close buttons have the tab role too
            .filter((tab) => tab.hasAttribute('aria-selected'))
            .map((tab) => tab.textContent)
    );
}

function go(linkText: string) {
    act(() => {
        fireEvent.click(screen.getByText(linkText));
    });
}

function closeTabByLabel(label: string) {
    const tab = tabBar().getByText(label).closest('.ant-tabs-tab') as HTMLElement;
    act(() => {
        fireEvent.click(within(tab).getByRole('tab', { name: 'remove' }));
    });
}

describe.each([false, true])('RouteTabBar with v7_relativeSplatPath %s', (relativeSplatPath) => {
    it('shows a closable tab once its route is visited and keeps it when switching tabs', () => {
        renderPage({ relativeSplatPath });
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);

        go('go allergies');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Allergies']);
        expect(screen.getByText('allergies content')).toBeInTheDocument();

        go('go encounters');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Allergies']);
        expect(screen.getByText('encounters content')).toBeInTheDocument();
    });

    it('removes a closed tab and, when it was active, opens the previous tab', () => {
        renderPage({ relativeSplatPath });
        go('go allergies');
        go('go notes');

        closeTabByLabel('Notes');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Allergies']);
        expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/patients\/1\/allergies$/);
        expect(screen.getByText('allergies content')).toBeInTheDocument();
    });

    it('removes a closed inactive tab and stays on the active one', () => {
        renderPage({ relativeSplatPath });
        go('go allergies');
        go('go encounters');

        closeTabByLabel('Allergies');
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);
        expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/patients\/1\/encounters$/);
    });

    it('lets tab content close its own tab with useCloseTab and opens the previous tab', () => {
        renderPage({ relativeSplatPath });
        go('go allergies');
        go('go notes');

        go('delete note');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Allergies']);
        expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/patients\/1\/allergies$/);
        expect(screen.getByText('allergies content')).toBeInTheDocument();
    });

    it('gives each visited route of a tab with params its own tab, label and content state', () => {
        renderPage({ relativeSplatPath });

        go('go document 1');
        go('document clicked 0');
        expect(screen.getByText('document clicked 1')).toBeInTheDocument();

        go('go document 2');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Document 1', 'Document 2']);
        expect(screen.getByText('document clicked 0')).toBeInTheDocument();
    });

    it('shows the count as a badge and hides it at 0 or undefined', () => {
        const { rerenderTabs } = renderPage({ tabs: makeTabs({ encounters: 3 }), relativeSplatPath });
        expect(tabLabels()).toEqual(['Overview', 'Encounters3']);

        rerenderTabs(makeTabs({ encounters: 0 }));
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);

        rerenderTabs(makeTabs());
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);
    });

    it('keeps permanent tabs always shown and without a close button', () => {
        renderPage({ initialPath: '/patients/1/encounters', relativeSplatPath });
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);
        expect(screen.getByText('encounters content')).toBeInTheDocument();
        expect(tabBar().queryByRole('tab', { name: 'remove' })).not.toBeInTheDocument();

        go('go allergies');
        closeTabByLabel('Allergies');
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);
        expect(tabBar().queryByRole('tab', { name: 'remove' })).not.toBeInTheDocument();
    });

    it('closes the tab from content nested in its own routes and opens the previous tab', () => {
        renderPage({ relativeSplatPath });
        go('go encounters');
        go('go document 1 edit');

        go('close document');
        expect(tabLabels()).toEqual(['Overview', 'Encounters']);
        expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/patients\/1\/encounters$/);
    });

    it('replaces the history entry of the active tab closed with its close button', () => {
        renderPage({ relativeSplatPath });
        go('go allergies');
        go('go notes');

        closeTabByLabel('Notes');
        go('go back');
        expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/patients\/1\/allergies$/);
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Allergies']);
    });

    it('keeps a reopened tab open when going back to where it was closed', () => {
        renderPage({ relativeSplatPath });
        go('go document 1 edit');
        go('close document');

        go('go document 1');
        go('go back');
        expect(tabLabels()).toEqual(['Overview', 'Encounters', 'Document 1']);
    });
});
