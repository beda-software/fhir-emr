import { describe, expect, test } from 'vitest';

import { formatError } from 'src/utils/error';

describe('formatError', () => {
    test("Aidbox's { message } for an unreachable app endpoint", () => {
        expect(
            formatError({ message: 'sdc: Name does not resolve', endpoint: { url: 'http://sdc:8081/aidbox' } }),
        ).toBe('sdc: Name does not resolve (http://sdc:8081/aidbox)');
        expect(formatError({ message: 'Not found' })).toBe('Not found');
    });

    test('every issue of an OperationOutcome, with its expression', () => {
        expect(
            formatError({
                resourceType: 'OperationOutcome',
                issue: [
                    { severity: 'error', code: 'invalid', diagnostics: 'Unknown key', expression: ['Patient.foo'] },
                    { severity: 'error', code: 'required', details: { text: 'name is required' } },
                    { severity: 'error', code: 'conflict' },
                ],
            }),
        ).toBe('Unknown key (Patient.foo); name is required; conflict');
    });

    test('strings, errors, the extractedError wrapper and backend errors', () => {
        expect(formatError('Error while extracting')).toBe('Error while extracting');
        expect(formatError(new Error('boom'))).toBe('boom');
        expect(
            formatError({
                extractedError: { resourceType: 'OperationOutcome', issue: [{ code: 'invalid', diagnostics: 'bad' }] },
            }),
        ).toBe('bad');
        expect(formatError({ error: 'invalid_grant', error_description: 'Wrong password' })).toBe('Wrong password');
    });

    test('an unrecognised body as JSON, not "Unknown error"', () => {
        expect(formatError({ status: 502 })).toBe('{"status":502}');
        expect(formatError(undefined)).toBe('Unknown error');
    });
});
