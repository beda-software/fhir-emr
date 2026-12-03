import { t, Trans } from '@lingui/macro';
import { Appointment, PractitionerRole } from 'fhir/r4b';
import { useCallback, useMemo } from 'react';

import { WithId } from '@beda.software/fhir-react';

import { AppointmentBubble } from 'src/containers/OrganizationScheduling/AppointmentBubble';
import {
    appointmentEventData,
    getAppointmentClinicalContext,
    getAppointmentEventProps,
    toBusinessHours,
} from 'src/containers/OrganizationScheduling/utils';
import { inMemorySaveService } from 'src/hooks';
import { questionnaireAction, ResourceCalendarPageContent } from 'src/uberComponents/ResourceCalendarPage';
import { ResourceCalendarPageContentProps } from 'src/uberComponents/ResourceCalendarPage/types';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';

import { S } from './styles';

const saveInMemory = { qrfProps: { questionnaireResponseSaveService: inMemorySaveService } };

interface Props {
    practitionerRole: WithId<PractitionerRole>;
}

export function PractitionerScheduling({ practitionerRole }: Props) {
    const event = useMemo<ResourceCalendarPageContentProps<WithId<Appointment>>['event']>(
        () => ({
            data: appointmentEventData,
            getEventProps: getAppointmentEventProps,
            searchParamsMapping: { calendarStart: 'date', calendarEnd: 'date' },
            actions: {
                show: questionnaireAction(t`Appointment`, 'encounter-create-from-appointment'),
                create: questionnaireAction(t`New Appointment`, 'new-appointment', { extra: saveInMemory }),
                edit: questionnaireAction(t`Edit Appointment`, 'edit-appointment', { extra: saveInMemory }),
            },
        }),
        [],
    );
    const getClinicalContext = useCallback(
        (record: RecordType<WithId<Appointment>> | undefined) => [
            { name: 'practitionerRole', resource: practitionerRole },
            ...(record ? getAppointmentClinicalContext(record.resource) : []),
        ],
        [practitionerRole],
    );
    const calendarOptions = useMemo(
        () => ({
            businessHours: toBusinessHours([practitionerRole]),
            selectable: true,
            eventContent: AppointmentBubble,
        }),
        [practitionerRole],
    );

    return (
        <>
            <S.Title level={3}>
                <Trans>Schedule calendar</Trans>
            </S.Title>
            <ResourceCalendarPageContent<WithId<Appointment>>
                resourceType="Appointment"
                searchParams={{
                    actor: `PractitionerRole/${practitionerRole.id}`,
                    _include: ['Appointment:patient'],
                    _count: 1000,
                }}
                event={event}
                getClinicalContext={getClinicalContext}
                calendarOptions={calendarOptions}
            />
        </>
    );
}
