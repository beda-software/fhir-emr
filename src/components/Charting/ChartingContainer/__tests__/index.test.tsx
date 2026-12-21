import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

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
    it('keeps the charting panel content mounted while the panel is collapsed', () => {
        renderContainer();

        fireEvent.click(screen.getByRole('button', { name: 'Clicked 0' }));

        fireEvent.click(screen.getByRole('img', { name: 'left' }));

        expect(screen.getByText('Clicked 1')).not.toBeVisible();
        expect(screen.getByText('Charting header')).not.toBeVisible();

        fireEvent.click(screen.getByRole('img', { name: 'right' }));

        expect(screen.getByRole('button', { name: 'Clicked 1' })).toBeVisible();
        expect(screen.getByText('Charting header')).toBeVisible();
    });
});
