import { ContainerProps } from 'src/components/Dashboard/types';
import { GeneralInformationDashboard } from 'src/containers/PatientDetails/PatientOverviewDynamic/components/GeneralInformationDashboard';
import { useGeneralInformationDashboard } from 'src/containers/PatientDetails/PatientOverviewDynamic/containers/GeneralIInformationDashboardContainer/hooks';

export function GeneralInformationDashboardContainer({ patient, reload }: ContainerProps) {
    const { patientDetails } = useGeneralInformationDashboard(patient);

    return <GeneralInformationDashboard patientDetails={patientDetails} patient={patient} reload={reload} />;
}
