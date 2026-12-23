import { Patient } from 'fhir/r4b';

import { Dashboards } from 'src/components/Dashboard';
import { useDashboard } from 'src/components/Dashboard/contexts';
import { S } from 'src/containers/PatientDetails/PatientOverviewDynamic/PatientOverview.styles';

interface Props {
    patient: Patient;
    reload?: () => void;
}

export function PatientOverview({ patient, reload }: Props) {
    const patientDashboard = useDashboard();

    return (
        <S.Container>
            <Dashboards widgets={patientDashboard.top} patient={patient} reload={reload} />
            <S.Cards>
                <S.Column>
                    <Dashboards widgets={patientDashboard.left} patient={patient} reload={reload} />
                </S.Column>
                <S.Column>
                    <Dashboards widgets={patientDashboard.right} patient={patient} reload={reload} />
                </S.Column>
            </S.Cards>
            <Dashboards widgets={patientDashboard.bottom} patient={patient} reload={reload} />
        </S.Container>
    );
}
