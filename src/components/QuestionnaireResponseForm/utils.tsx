import { t } from '@lingui/macro';
import { Alert, notification } from 'antd';

import { isSuccess, RemoteDataResult } from '@beda.software/remote-data';

import {
    QuestionnaireResponseFormSaveResponse,
    QuestionnaireResponseFormSaveResponseFailure,
} from 'src/hooks/questionnaire-response-form-data';
import { formatError } from 'src/utils/error';

export function notifyExtractionWarnings(response: QuestionnaireResponseFormSaveResponse) {
    const warnings: string[] = [];

    response.extractedBundle.forEach((bundle, index) => {
        bundle.entry?.forEach((entry, jndex) => {
            if (entry.resource?.resourceType === 'OperationOutcome') {
                warnings.push(`Error extracting on ${index}, ${jndex}`);
            }
        });
    });

    if (warnings.length === 0) {
        return;
    }

    notification.warning({
        message: (
            <div>
                {warnings.map((w) => (
                    <div key={w}>
                        <span>{w}</span>
                        <br />
                    </div>
                ))}
            </div>
        ),
    });
}

export function notifyFormFailure(error: any) {
    // `@beda.software/fhir-questionnaire` reports save failures as `{ extractedError: OperationOutcome }`, a plain
    // string, or the server's error body; `formatError` reads each of them
    notification.error({ message: formatError(error) });
}

/**
 * The form's load failure (`$assemble`, `$populate`, the questionnaire read) with the server's message. The default of
 * `RenderRemoteData` knows only OperationOutcomes and shows "Unknown error" for anything else.
 */
export const formRemoteDataRenderConfig = {
    renderFailure: (error: unknown) => <Alert type="error" showIcon message={formatError(error)} />,
};

/**
 * Default antd notifications for questionnaire submit results. A caller-provided
 * `onSuccess`/`onFailure` replaces the corresponding notification.
 */
export function withFormResponseHandlers(props: {
    onSuccess?: (resource: QuestionnaireResponseFormSaveResponse) => void;
    onFailure?: (error: any) => void;
}) {
    const { onSuccess, onFailure } = props;

    return {
        onSuccess: (response: QuestionnaireResponseFormSaveResponse) => {
            notifyExtractionWarnings(response);

            if (onSuccess) {
                onSuccess(response);
            } else {
                notification.success({ message: t`Form successfully saved` });
            }
        },
        onFailure: onFailure ?? notifyFormFailure,
    };
}

export function onFormResponse(props: {
    response: RemoteDataResult<QuestionnaireResponseFormSaveResponse, QuestionnaireResponseFormSaveResponseFailure>;
    onSuccess?: (resource: QuestionnaireResponseFormSaveResponse) => void;
    onFailure?: (error: QuestionnaireResponseFormSaveResponseFailure) => void;
}) {
    const { response, onSuccess, onFailure } = props;
    const handlers = withFormResponseHandlers({ onSuccess, onFailure });

    if (isSuccess(response)) {
        if (response.data.extracted) {
            handlers.onSuccess(response.data);
        }
    } else {
        handlers.onFailure(response.error);
    }
}
