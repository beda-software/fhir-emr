import { Alert, Spin } from 'antd';

import { RenderRemoteData } from '@beda.software/fhir-react';

import { DashboardCard } from 'src/components/DashboardCard';
import { formatError } from 'src/utils/error';

import { Chart } from './Chart';
import type { ChartCardProps, ChartDatumBase, ChartProps } from './Chart.types';

export function ChartCard<TRow, TDatum extends ChartDatumBase = ChartDatumBase>(props: ChartCardProps<TRow, TDatum>) {
    const { title, icon, compactIcon = true, rows, transform, ...chartProps } = props;

    return (
        <DashboardCard title={title} icon={icon ?? null} compactIcon={compactIcon}>
            <RenderRemoteData
                remoteData={rows}
                renderLoading={() => <Spin style={{ display: 'block', padding: 24 }} />}
                renderFailure={(error) => <Alert type="error" message={formatError(error)} style={{ margin: 24 }} />}
            >
                {(data) => {
                    const chartPropsForChart = { ...chartProps, data: transform(data) } as ChartProps<TDatum>;

                    return <Chart<TDatum> {...chartPropsForChart} />;
                }}
            </RenderRemoteData>
        </DashboardCard>
    );
}
