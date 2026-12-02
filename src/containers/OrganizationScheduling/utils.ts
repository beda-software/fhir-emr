import { BusinessHoursInput, CalendarOptions } from '@fullcalendar/core';
import { Appointment, HealthcareService, ParametersParameter, Patient, Practitioner, PractitionerRole } from 'fhir/r4b';

import {
    extractBundleResources,
    formatFHIRDateTime,
    getIncludedResource,
    parseFHIRReference,
    WithId,
} from '@beda.software/fhir-react';
import { failure, isSuccess, mapSuccess, RemoteDataResult, sequenceMap, success } from '@beda.software/remote-data';

import { FilterContext } from 'src/components/SearchBar/types';
import { getFHIRResource, getFHIRResources } from 'src/services/fhir';
import { CalendarSelection, RecordActionKind } from 'src/uberComponents/ResourceCalendarPage/types';
import { ResourceContext } from 'src/uberComponents/types';
import { extractAppointmentActor, extractAppointmentPatient } from 'src/utils/appointment';
import { renderHumanName } from 'src/utils/fhir';

import { days } from '../Scheduling/available-time';

export const healthcareServiceFilterId = 'healthcare-service';
export const practitionerRoleFilterId = 'practitioner-role';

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

    return mapSuccess(response, (bundle) => {
        const businessHours = extractBundleResources(bundle).PractitionerRole.flatMap((practitionerRole) =>
            (practitionerRole.availableTime ?? [])
                .filter((availableTime) => availableTime.daysOfWeek)
                .map((availableTime) => ({
                    daysOfWeek: availableTime.daysOfWeek!.map((dayOfWeek) => days.indexOf(dayOfWeek) + 1),
                    startTime: availableTime.availableStartTime,
                    endTime: availableTime.availableEndTime,
                })),
        );

        return {
            businessHours: businessHours.length ? businessHours : emptyBusinessHours,
            selectable: Boolean(healthcareService && practitionerRole),
        };
    });
}

export async function loadCreateLaunchContext({
    selection,
    filters,
}: {
    selection: CalendarSelection;
    filters: FilterContext;
}): Promise<RemoteDataResult<ParametersParameter[]>> {
    const { healthcareService, practitionerRole } = getSelectedReferences(filters);

    if (!healthcareService || !practitionerRole) {
        return failure('Select a healthcare service and a practitioner');
    }

    const response = sequenceMap({
        practitionerRoleBundle: await getFHIRResources<PractitionerRole | Practitioner>('PractitionerRole', {
            _id: getReferenceId(practitionerRole),
            _include: ['PractitionerRole:practitioner:Practitioner'],
        }),
        healthcareService: await getFHIRResource<HealthcareService>({ reference: healthcareService }),
    });

    if (!isSuccess(response)) {
        return response;
    }

    const resources = extractBundleResources(response.data.practitionerRoleBundle);

    return success([
        { name: 'patient', resource: { resourceType: 'Patient' } as Patient },
        { name: 'practitionerRole', resource: resources.PractitionerRole[0] },
        { name: 'practitioner', resource: resources.Practitioner[0] },
        { name: 'healthcareService', resource: response.data.healthcareService },
        {
            name: 'appointment',
            resource: {
                resourceType: 'Appointment',
                start: formatFHIRDateTime(selection.start),
                status: 'pending',
                participant: [{ status: 'accepted' }],
            },
        },
    ]);
}

export function getRecordLaunchContext(
    { resource, bundle }: ResourceContext<WithId<Appointment>>,
    kind: RecordActionKind,
): ParametersParameter[] {
    const appointment: Appointment = {
        resourceType: 'Appointment',
        id: resource.id,
        status: 'booked',
        participant: [{ status: 'accepted' }],
    };

    if (kind === 'show') {
        return [{ name: 'Appointment', resource: appointment }];
    }

    const practitionerRoleReference = extractAppointmentActor(resource, 'PractitionerRole');
    const practitionerRole = practitionerRoleReference
        ? getIncludedResource<PractitionerRole>(extractBundleResources(bundle), practitionerRoleReference)
        : undefined;

    return [
        { name: 'CurrentAppointment', resource: appointment },
        { name: 'practitionerRole', resource: practitionerRole },
    ];
}

export function getAppointmentTitle({ resource, bundle }: ResourceContext<WithId<Appointment>>) {
    const patientReference = extractAppointmentPatient(resource);
    const patient = patientReference
        ? getIncludedResource<Patient>(extractBundleResources(bundle), patientReference)
        : undefined;

    return patient?.name?.[0] ? renderHumanName(patient.name[0]) : resource.id;
}
