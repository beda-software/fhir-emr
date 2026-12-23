import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { success } from '@beda.software/remote-data';

vi.mock('src/services/fhir', () => ({
    service: vi.fn(),
    aidboxService: vi.fn(),
}));

import { service } from 'src/services/fhir';

import { ReferenceChartRow, ViewChart } from '../index';

const row: ReferenceChartRow = {
    id: 'o1',
    axis_label: '2026-01-01',
    title: 'Weight',
    reference_range: null,
    value_code: null,
    value_integer: null,
    value_quantity: 70,
};

it('renderChart can reload the rows', async () => {
    vi.mocked(service)
        .mockResolvedValueOnce(success([row]))
        .mockResolvedValueOnce(success([row, { ...row, id: 'o2' }]));

    render(
        <ViewChart<ReferenceChartRow>
            source={{ type: 'ViewDefinition', reference: 'ViewDefinition/weight' }}
            renderChart={(_chart, _config, data, { reload }) => (
                <button onClick={reload}>{`${data.length} rows`}</button>
            )}
        />,
    );

    fireEvent.click(await screen.findByText('1 rows'));

    expect(await screen.findByText('2 rows')).toBeInTheDocument();
});
