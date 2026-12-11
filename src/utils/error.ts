import {
    extractErrorCode,
    formatError as formatFHIRReactError,
    isBackendError,
    isOperationOutcome,
} from '@beda.software/fhir-react';

/** Characters of an unrecognised error body to show */
const MAX_LENGTH = 500;

function truncate(text: string): string {
    return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

interface Issue {
    code?: string;
    diagnostics?: string;
    details?: { text?: string };
    expression?: string[];
}

function issueText(issue: Issue): string | undefined {
    const text = issue.diagnostics ?? issue.details?.text;
    if (!text) {
        return issue.code;
    }
    const where = issue.expression?.length ? ` (${issue.expression.join(', ')})` : '';

    return `${text}${where}`;
}

/**
 * The message of an error from the backend or a service, for the user. Unlike fhir-react's `formatError`, which knows
 * only an OperationOutcome's first issue and `{ error, error_description }`, it shows every issue of an
 * OperationOutcome, Aidbox's `{ message, endpoint }` (an app endpoint it could not reach), a string, a JavaScript `Error`, and
 * the `{ extractedError }` wrapper of fhir-questionnaire; anything else as a short JSON excerpt, not "Unknown error".
 */
export function formatError(error: unknown): string {
    if (error === undefined || error === null || error === '') {
        return 'Unknown error';
    }
    if (typeof error === 'string') {
        return truncate(error);
    }
    if (error instanceof Error) {
        return error.message || error.name;
    }
    if (typeof error !== 'object') {
        return String(error);
    }
    if (extractErrorCode(error) === 'network_error') {
        return formatFHIRReactError(error);
    }
    const record = error as Record<string, unknown>;
    if ('extractedError' in record && record.extractedError) {
        return formatError(record.extractedError);
    }
    if (isOperationOutcome(error)) {
        const texts = ((error.issue ?? []) as Issue[]).map(issueText).filter((text): text is string => !!text);
        const unique = [...new Set(texts)];

        return unique.length ? truncate(unique.join('; ')) : 'Unknown error';
    }
    if (isBackendError(error) && (error.error_description || error.error)) {
        return error.error_description ?? error.error;
    }
    if (typeof record.message === 'string' && record.message) {
        // Aidbox names the app endpoint it could not reach: `{ message: 'sdc', endpoint: { url } }`
        const endpoint = (record.endpoint as { url?: unknown } | undefined)?.url;

        return truncate(typeof endpoint === 'string' ? `${record.message} (${endpoint})` : record.message);
    }

    return truncate(JSON.stringify(error));
}
