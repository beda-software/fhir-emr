import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { PageChartingContainer } from 'src/components/Charting/ChartingContainer';
import { ThemeProvider } from 'src/theme';

function Counter() {
    const [count, setCount] = useState(0);

    return <button onClick={() => setCount((c) => c + 1)}>Clicked {count}</button>;
}

function renderContainer() {
    return render(
        <ThemeProvider>
            <PageChartingContainer chartingHeader={<span>Charting header</span>} chartingContent={<Counter />}>
                Page content
            </PageChartingContainer>
        </ThemeProvider>,
    );
}

describe('PageChartingContainer', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('keeps the charting panel content mounted while the panel is collapsed', () => {
        renderContainer();

        fireEvent.click(screen.getByRole('button', { name: 'Clicked 0' }));

        fireEvent.click(screen.getByRole('button', { name: 'Collapse charting panel' }));

        expect(screen.getByText('Clicked 1')).not.toBeVisible();
        expect(screen.getByText('Charting header')).not.toBeVisible();

        fireEvent.click(screen.getByRole('button', { name: 'Expand charting panel' }));

        expect(screen.getByRole('button', { name: 'Clicked 1' })).toBeVisible();
        expect(screen.getByText('Charting header')).toBeVisible();
    });

    it('toggles the charting panel from the keyboard', async () => {
        const user = userEvent.setup();
        renderContainer();

        const toggler = screen.getByRole('button', { name: 'Collapse charting panel' });
        expect(toggler).toHaveAttribute('aria-expanded', 'true');

        toggler.focus();
        await user.keyboard('{Enter}');

        expect(screen.getByRole('button', { name: 'Expand charting panel' })).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByText('Charting header')).not.toBeVisible();
    });
});
