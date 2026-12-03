import { BusinessHoursInput, CalendarOptions } from '@fullcalendar/core';
import { Appointment, Encounter, ParametersParameter, Patient, PractitionerRole } from 'fhir/r4b';

import { extractBundleResources, getIncludedResource, parseFHIRReference, WithId } from '@beda.software/fhir-react';
import { mapSuccess, RemoteDataResult } from '@beda.software/remote-data';

import { FilterContext } from 'src/components/SearchBar/types';
import { getFHIRResources } from 'src/services/fhir';
import { ResourceCalendarPageContentProps } from 'src/uberComponents/ResourceCalendarPage/types';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';
import { extractAppointmentActor, extractAppointmentPatient } from 'src/utils/appointment';
import { getResourceClinicalContext } from 'src/utils/clinicalContext';
import { renderHumanName } from 'src/utils/fhir';

import { days } from '../Scheduling/available-time';

export const healthcareServiceFilterId = 'healthcareService';
export const practitionerRoleFilterId = 'practitionerRole';

// Without business hours FullCalendar shows the whole day as available, so an empty range is used instead
const emptyBusinessHours: BusinessHoursInput = [
    { daysOfWeek: [1, 2, 3, 4, 5, 6, 7], startTime: '08:00', endTime: '08:00' },
];

function getSelectedReferences(filters: FilterContext) {
    const healthcareService = filters.values[healthcareServiceFilterId];
    const practitionerRole = filters.values[practitionerRoleFilterId];

    return {
        healthcareService: typeof healthcareService === 'string' ? healthcareService : undefined,
        practitionerRole: typeof practitionerRole === 'string' ? practitionerRole : undefined,
    };
}

export function getReferenceId(reference: string | undefined) {
    return reference ? parseFHIRReference({ reference }).id : undefined;
}

export async function loadCalendarOptions(filters: FilterContext): Promise<RemoteDataResult<CalendarOptions>> {
    const { healthcareService, practitionerRole } = getSelectedReferences(filters);
    const response = await getFHIRResources<PractitionerRole>(
        'PractitionerRole',
        practitionerRole ? { _id: getReferenceId(practitionerRole) } : { service: healthcareService },
    );

    return mapSuccess(response, (bundle) => ({
        businessHours: toBusinessHours(extractBundleResources(bundle).PractitionerRole),
        selectable: Boolean(healthcareService && practitionerRole),
    }));
}

/** FullCalendar business hours from `PractitionerRole.availableTime` */
export function toBusinessHours(practitionerRoles: PractitionerRole[]): BusinessHoursInput {
    const businessHours = practitionerRoles.flatMap((practitionerRole) =>
        (practitionerRole.availableTime ?? [])
            .filter((availableTime) => availableTime.daysOfWeek)
            .map((availableTime) => ({
                daysOfWeek: availableTime.daysOfWeek!.map((dayOfWeek) => days.indexOf(dayOfWeek) + 1),
                startTime: availableTime.availableStartTime,
                endTime: availableTime.availableEndTime,
            })),
    );

    return businessHours.length ? businessHours : emptyBusinessHours;
}

export function getClinicalContext(record: RecordType<WithId<Appointment>> | undefined): ParametersParameter[] {
    if (!record) {
        return [];
    }

    const { resource, bundle } = record;
    const practitionerRoleReference = extractAppointmentActor(resource, 'PractitionerRole');
    const practitionerRole = practitionerRoleReference
        ? getIncludedResource<PractitionerRole>(extractBundleResources(bundle), practitionerRoleReference)
        : undefined;

    return [
        ...getAppointmentClinicalContext(resource),
        ...(practitionerRole ? [{ name: 'practitionerRole', resource: practitionerRole }] : []),
    ];
}

/** The appointment's encounter, from the record bundle (`_revinclude: 'Encounter:appointment'`) */
export function getAppointmentEncounter({ resource, bundle }: RecordType<WithId<Appointment>>) {
    const reference = `Appointment/${resource.id}`;

    return extractBundleResources(bundle).Encounter.find(
        (encounter) => encounter.appointment?.some((appointment) => appointment.reference === reference),
    ) as WithId<Encounter> | undefined;
}

function getAppointmentTitle({ resource, bundle }: RecordType<WithId<Appointment>>) {
    const patientReference = extractAppointmentPatient(resource);
    const patient = patientReference
        ? getIncludedResource<Patient>(extractBundleResources(bundle), patientReference)
        : undefined;

    return patient?.name?.[0] ? renderHumanName(patient.name[0]) : resource.id;
}

/** The appointment under the names the appointment questionnaires use */
export function getAppointmentClinicalContext(appointment: Appointment): ParametersParameter[] {
    return getResourceClinicalContext('Appointment', appointment, ['CurrentAppointment']);
}

type AppointmentEvent = ResourceCalendarPageContentProps<WithId<Appointment>>['event'];

export const appointmentEventData: AppointmentEvent['data'] = {
    startExpression: ({ resource }) => resource.start!,
    endExpression: ({ resource }) => resource.end!,
    titleExpression: getAppointmentTitle,
};

/** The status as a class name (calendar colours) and in `extendedProps` (AppointmentBubble) */
export const getAppointmentEventProps: AppointmentEvent['getEventProps'] = ({ resource }) => ({
    classNames: [`_${resource.status}`],
    extendedProps: { status: resource.status },
});
