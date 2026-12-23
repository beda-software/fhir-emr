import { Patient } from 'fhir/r4b';

import { WidgetInfo } from 'src/components/Dashboard/types';

interface Props {
    patient: Patient;
    widgets: WidgetInfo[];
    reload?: () => void;
}

export function Dashboards(props: Props) {
    const { patient, widgets, reload } = props;

    const dashboardComponents = widgets.map((widgetInfo, index) => {
        const WidgetComponent = widgetInfo.widget;

        return (
            <WidgetComponent key={widgetInfo.key ?? index} patient={patient} widgetInfo={widgetInfo} reload={reload} />
        );
    });

    return <>{dashboardComponents}</>;
}
