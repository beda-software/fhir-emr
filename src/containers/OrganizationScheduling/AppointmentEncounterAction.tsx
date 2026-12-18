import { Trans } from '@lingui/macro';
import { Button } from 'antd';
import { Encounter } from 'fhir/r4b';

import { parseFHIRReference, WithId } from '@beda.software/fhir-react';

import { useNavigateToEncounter } from 'src/containers/EncounterDetails/hooks';
import { StartEncounter } from 'src/containers/PatientDetails/PatientOverviewDynamic/components/StartEncounter';
import { matchCurrentUserRole, Role } from 'src/utils/role';

interface Props {
    appointmentId: string;
    encounter: WithId<Encounter> | undefined;
}

/** Goes to the appointment's encounter, or starts one; only admins and practitioners can */
export function AppointmentEncounterAction({ appointmentId, encounter }: Props) {
    const { navigateToEncounter } = useNavigateToEncounter();
    const canManageEncounter = matchCurrentUserRole({
        [Role.Admin]: () => true,
        [Role.Patient]: () => false,
        [Role.Practitioner]: () => true,
        [Role.Receptionist]: () => false,
    });

    if (!encounter) {
        return <StartEncounter appointmentId={appointmentId} disabled={!canManageEncounter} />;
    }

    const patientId = encounter.subject ? parseFHIRReference(encounter.subject).id : undefined;

    return (
        <Button
            type="primary"
            onClick={() => patientId && navigateToEncounter(patientId, encounter.id)}
            disabled={!canManageEncounter || !patientId}
        >
            <Trans>Go to the encounter</Trans>
        </Button>
    );
}
