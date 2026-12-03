import { Appointment, Bundle, Encounter } from 'fhir/r4b';
import { describe, expect, test, vi } from 'vitest';

import { WithId } from '@beda.software/fhir-react';

import { RecordType } from 'src/uberComponents/ResourceListPage/types';

import { getAppointmentRecordActions } from '../recordActions';
import { getAppointmentEncounter } from '../utils';

const appointment: WithId<Appointment> = {
    resourceType: 'Appointment',
    id: 'appointment-1',
    status: 'booked',
    participant: [{ status: 'accepted' }],
};

function encounterFor(appointmentId: string, id: string): WithId<Encounter> {
    return {
        resourceType: 'Encounter',
        id,
        status: 'in-progress',
        class: { code: 'AMB' },
        appointment: [{ reference: `Appointment/${appointmentId}` }],
    };
}

function record(resource: WithId<Appointment>, included: Encounter[] = []): RecordType<WithId<Appointment>> {
    const bundle: Bundle = {
        resourceType: 'Bundle',
        type: 'searchset',
        entry: [resource, ...included].map((r) => ({ resource: r })),
    };

    return { resource, bundle };
}

const manager = { reload: vi.fn() };

describe('getAppointmentEncounter', () => {
    test('finds the encounter that references the appointment', () => {
        const other = encounterFor('appointment-2', 'encounter-2');
        const own = encounterFor('appointment-1', 'encounter-1');

        expect(getAppointmentEncounter(record(appointment, [other, own]))?.id).toBe('encounter-1');
        expect(getAppointmentEncounter(record(appointment, [other]))).toBeUndefined();
    });
});

describe('getAppointmentRecordActions', () => {
    test('edit and the encounter control while there is no encounter', () => {
        const actions = getAppointmentRecordActions(record(appointment), manager);

        expect(actions.map((action) => action.type)).toEqual(['questionnaire', 'custom']);
        expect(actions[0]).toMatchObject({ questionnaireId: 'edit-appointment' });
    });

    test('only the encounter control once the encounter exists', () => {
        const actions = getAppointmentRecordActions(
            record(appointment, [encounterFor('appointment-1', 'encounter-1')]),
            manager,
        );

        expect(actions.map((action) => action.type)).toEqual(['custom']);
    });

    test.each(['cancelled', 'entered-in-error'] as const)('none for a %s appointment', (status) => {
        expect(getAppointmentRecordActions(record({ ...appointment, status }), manager)).toEqual([]);
    });
});
