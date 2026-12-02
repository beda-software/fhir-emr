import { describe, expect, test } from 'vitest';

import { ColumnFilterValue, SearchBarColumnType } from 'src/components/SearchBar/types';

import { calculateSearchParams, getDateSearchParams, searchParamsMapping } from '../utils';

const practitionerRoleFilter: ColumnFilterValue = {
    column: {
        id: 'practitioner-role',
        searchParam: 'actor',
        type: SearchBarColumnType.REFERENCE,
        placeholder: 'Practitioner',
        expression: 'PractitionerRole',
        path: 'id',
    },
    value: {
        value: { Reference: { reference: 'PractitionerRole/1' } },
    },
};

const selection = { start: new Date('2026-12-01T00:00:00Z'), end: new Date('2026-12-08T00:00:00Z') };

describe('searchParamsMapping', () => {
    test('keeps only mapped keys under their target names', () => {
        expect(searchParamsMapping({ actor: 'PractitionerRole/1', other: 'x' }, { actor: 'practitioner' })).toEqual({
            practitioner: 'PractitionerRole/1',
        });
    });

    test('sends keys mapped to the same parameter as a repeated parameter', () => {
        expect(
            searchParamsMapping(
                { calendarStart: 'ge2026', calendarEnd: 'lt2027' },
                {
                    calendarStart: 'date',
                    calendarEnd: 'date',
                },
            ),
        ).toEqual({ date: ['ge2026', 'lt2027'] });
    });

    test('skips undefined values', () => {
        expect(searchParamsMapping({ actor: undefined }, { actor: 'actor' })).toEqual({});
    });
});

describe('getDateSearchParams', () => {
    test('uses an inclusive start and an exclusive end', () => {
        const { calendarStart, calendarEnd } = getDateSearchParams(selection);

        expect(calendarStart).toMatch(/^ge2026-12-0/);
        expect(calendarEnd).toMatch(/^lt2026-12-0/);
    });
});

describe('calculateSearchParams', () => {
    const dateSearchParams = { calendarStart: 'ge2026-12-01', calendarEnd: 'lt2026-12-08' };

    test('passes the page search params through for events but not for slots', () => {
        const { eventSearchParams, slotSearchParams } = calculateSearchParams(
            [practitionerRoleFilter],
            { _include: ['Appointment:patient'], _count: 1000 },
            dateSearchParams,
            { actor: 'actor', calendarStart: 'date', calendarEnd: 'date' },
            { actor: 'schedule.actor', calendarStart: 'start', calendarEnd: 'start' },
        );

        expect(eventSearchParams).toEqual({
            _include: ['Appointment:patient'],
            _count: 1000,
            actor: 'PractitionerRole/1',
            date: ['ge2026-12-01', 'lt2026-12-08'],
        });
        expect(slotSearchParams).toEqual({
            'schedule.actor': 'PractitionerRole/1',
            start: ['ge2026-12-01', 'lt2026-12-08'],
        });
    });

    test('drops filters that have no value', () => {
        const { eventSearchParams } = calculateSearchParams(
            [{ ...practitionerRoleFilter, value: null } as ColumnFilterValue],
            {},
            dateSearchParams,
            { actor: 'actor' },
            {},
        );

        expect(eventSearchParams).toEqual({});
    });
});
