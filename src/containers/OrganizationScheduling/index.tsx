import { t } from '@lingui/macro';
import { Appointment } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

import { SearchBarColumnType } from 'src/components/SearchBar/types';
import { inMemorySaveService } from 'src/hooks';
import { questionnaireAction, ResourceCalendarPage } from 'src/uberComponents/ResourceCalendarPage';
import { practitionerRoleDoctor } from 'src/utils/constants';

import {
    getAppointmentTitle,
    getRecordLaunchContext,
    getReferenceId,
    healthcareServiceFilterId,
    loadCalendarOptions,
    loadCreateLaunchContext,
    practitionerRoleFilterId,
} from './utils';
import { AppointmentBubble } from '../Scheduling/ScheduleCalendar';

const saveInMemory = { qrfProps: { questionnaireResponseSaveService: inMemorySaveService } };

export function OrganizationScheduling() {
    return (
        <ResourceCalendarPage<WithId<Appointment>>
            resourceType="Appointment"
            headerTitle={t`Scheduling`}
            searchParams={{
                _include: ['Appointment:patient', 'Appointment:actor:PractitionerRole'],
                _count: 1000,
            }}
            getFilters={({ values }) => {
                const practitionerRoleId = getReferenceId(values[practitionerRoleFilterId] as string | undefined);
                const healthcareService = values[healthcareServiceFilterId] as string | undefined;

                return [
                    {
                        id: healthcareServiceFilterId,
                        type: SearchBarColumnType.REFERENCE,
                        placeholder: t`Healthcare service`,
                        expression: practitionerRoleId
                            ? `HealthcareService?_has:PractitionerRole:service:_id=${practitionerRoleId}`
                            : 'HealthcareService',
                        path: '(type.first().text | name).first()',
                    },
                    {
                        id: practitionerRoleFilterId,
                        searchParam: 'actor',
                        type: SearchBarColumnType.REFERENCE,
                        dependsOn: [healthcareServiceFilterId],
                        placeholder: t`Practitioner`,
                        expression: `PractitionerRole?role=${practitionerRoleDoctor}&_include=PractitionerRole:practitioner:Practitioner${
                            healthcareService ? `&service=${healthcareService}` : ''
                        }`,
                        path: "%Practitioner.where(id=%context.practitioner.reference.split('/')[1]).select(name.given.first() + ' ' + name.family)",
                    },
                ];
            }}
            event={{
                data: {
                    startExpression: ({ resource }) => resource.start!,
                    endExpression: ({ resource }) => resource.end!,
                    titleExpression: getAppointmentTitle,
                },
                getEventProps: ({ resource }) => ({
                    classNames: [`_${resource.status}`],
                    extendedProps: { status: resource.status },
                }),
                searchParamsMapping: { actor: 'actor', calendarStart: 'date', calendarEnd: 'date' },
                actions: {
                    show: questionnaireAction(t`Appointment`, 'encounter-create-from-appointment'),
                    create: questionnaireAction(t`New Appointment`, 'new-appointment-prefilled', {
                        extra: saveInMemory,
                    }),
                    edit: questionnaireAction(t`Edit Appointment`, 'edit-appointment', { extra: saveInMemory }),
                },
                getCreateLaunchContext: loadCreateLaunchContext,
                getRecordLaunchContext,
            }}
            getCalendarOptions={loadCalendarOptions}
            calendarOptions={{ eventContent: AppointmentBubble }}
        />
    );
}
