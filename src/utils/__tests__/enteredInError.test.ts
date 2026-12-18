import { describe, expect, test } from 'vitest';

import { getEnteredInErrorChanges, isEnteredInError } from 'src/utils/entered-in-error';

describe('getEnteredInErrorChanges', () => {
    test('changes the status of most resources', () => {
        expect(getEnteredInErrorChanges('Observation')).toEqual({ status: 'entered-in-error' });
    });

    test('changes the verification status of an allergy and removes its clinical status', () => {
        expect(getEnteredInErrorChanges('AllergyIntolerance')).toEqual({
            verificationStatus: {
                coding: [
                    {
                        system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-verification',
                        code: 'entered-in-error',
                    },
                ],
            },
            clinicalStatus: null,
        });
    });

    test('changes the verification status of a condition and removes its clinical status and abatement', () => {
        expect(getEnteredInErrorChanges('Condition')).toEqual({
            verificationStatus: {
                coding: [
                    {
                        system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
                        code: 'entered-in-error',
                    },
                ],
            },
            clinicalStatus: null,
            abatementDateTime: null,
            abatementAge: null,
            abatementPeriod: null,
            abatementRange: null,
            abatementString: null,
        });
    });

    test('returns undefined for resources without such a status', () => {
        expect(getEnteredInErrorChanges('Patient')).toBeUndefined();
    });
});

test.each([
    [{ status: 'entered-in-error' }, true],
    [{ verificationStatus: { coding: [{ code: 'entered-in-error' }] } }, true],
    [{ status: 'final' }, false],
    [{ verificationStatus: { coding: [{ code: 'confirmed' }] } }, false],
    [{}, false],
])('isEnteredInError(%j) is %s', (resource, expected) => {
    expect(isEnteredInError(resource)).toBe(expected);
});
