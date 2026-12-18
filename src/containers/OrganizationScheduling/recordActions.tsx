import { t } from '@lingui/macro';
import { Appointment } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

import { inMemorySaveService } from 'src/hooks';
import { customAction, questionnaireAction } from 'src/uberComponents/ResourceCalendarPage';
import { ResourceCalendarPageContentProps } from 'src/uberComponents/ResourceCalendarPage/types';

import { AppointmentEncounterAction } from './AppointmentEncounterAction';
import { getAppointmentEncounter } from './utils';

export const saveInMemory = { qrfProps: { questionnaireResponseSaveService: inMemorySaveService } };

const closedStatuses: Appointment['status'][] = ['cancelled', 'entered-in-error'];

type GetRecordActions = NonNullable<ResourceCalendarPageContentProps<WithId<Appointment>>['getRecordActions']>;

/**
 * The appointment details' actions: Edit while there is no encounter, and start or go to the encounter.
 * None for a cancelled or entered-in-error appointment.
 */
export const getAppointmentRecordActions: GetRecordActions = (record) => {
    const { resource } = record;

    if (closedStatuses.includes(resource.status)) {
        return [];
    }

    const encounter = getAppointmentEncounter(record);

    return [
        ...(encounter ? [] : [questionnaireAction(t`Edit Appointment`, 'edit-appointment', { extra: saveInMemory })]),
        customAction(<AppointmentEncounterAction appointmentId={resource.id} encounter={encounter} />),
    ];
};
