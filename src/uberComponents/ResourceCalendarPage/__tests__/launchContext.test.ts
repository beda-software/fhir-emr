import moment from 'moment';
import { describe, expect, test } from 'vitest';

import { ColumnFilterValue, SearchBarColumnType } from 'src/components/SearchBar/types';

import { getFiltersLaunchContext, getSelectionLaunchContext } from '../utils';

const referenceFilter: ColumnFilterValue = {
    column: {
        id: 'practitionerRole',
        type: SearchBarColumnType.REFERENCE,
        placeholder: 'Practitioner',
        expression: 'PractitionerRole',
        path: 'id',
    },
    value: { value: { Reference: { reference: 'PractitionerRole/1', display: 'Doctor' } } },
};

const choiceFilter: ColumnFilterValue = {
    column: {
        id: 'status',
        type: SearchBarColumnType.SOLIDCHOICE,
        placeholder: 'Status',
        repeats: true,
        options: [],
    },
    value: [
        { system: 'http://hl7.org/fhir/appointmentstatus', code: 'booked' },
        { system: 'http://hl7.org/fhir/appointmentstatus', code: 'pending' },
    ],
};

const dateFilter: ColumnFilterValue = {
    column: { id: 'period', type: SearchBarColumnType.DATE, placeholder: ['Start', 'End'] },
    value: [moment('2026-12-01T00:00:00Z'), moment('2026-12-08T00:00:00Z')],
};

describe('getFiltersLaunchContext', () => {
    test('passes filters as a Parameters resource named by the filter id', () => {
        expect(getFiltersLaunchContext([referenceFilter])).toEqual({
            name: 'filters',
            resource: {
                resourceType: 'Parameters',
                parameter: [
                    {
                        name: 'practitionerRole',
                        valueReference: { reference: 'PractitionerRole/1', display: 'Doctor' },
                    },
                ],
            },
        });
    });

    test('keeps the resource when no filter has a value', () => {
        expect(getFiltersLaunchContext([{ ...referenceFilter, value: null } as ColumnFilterValue])).toEqual({
            name: 'filters',
            resource: { resourceType: 'Parameters', parameter: [] },
        });
    });

    test('repeats the part for each selected coding', () => {
        const { resource } = getFiltersLaunchContext([choiceFilter]);

        expect(resource).toMatchObject({
            parameter: [
                { name: 'status', valueCoding: { code: 'booked' } },
                { name: 'status', valueCoding: { code: 'pending' } },
            ],
        });
    });

    test('passes a date range as a period', () => {
        const { resource } = getFiltersLaunchContext([dateFilter]);

        expect(resource).toMatchObject({
            parameter: [{ name: 'period', valuePeriod: { start: expect.any(String), end: expect.any(String) } }],
        });
    });
});

describe('getSelectionLaunchContext', () => {
    test('passes the range as start and end', () => {
        const { name, resource } = getSelectionLaunchContext({
            start: new Date('2026-12-04T10:00:00Z'),
            end: new Date('2026-12-04T10:30:00Z'),
        });

        expect(name).toBe('selection');
        expect(resource).toMatchObject({
            resourceType: 'Parameters',
            parameter: [
                { name: 'start', valueDateTime: expect.stringMatching(/^2026-12-04/) },
                { name: 'end', valueDateTime: expect.stringMatching(/^2026-12-04/) },
            ],
        });
    });
});
