import { t } from '@lingui/macro';
import { notification } from 'antd';
import { ParametersParameter } from 'fhir/r4b';

import { QuestionnaireResponseForm, ReadonlyQuestionnaireResponseForm } from 'src/components/QuestionnaireResponseForm';
import { questionnaireIdLoader } from 'src/hooks/questionnaire-response-form-data';
import { getCurrentLocale } from 'src/services/i18n';

import { Modal } from '../../components/Modal';
import { QuestionnaireActionType } from '../ResourceListPage/actions';

interface CalendarEventQuestionnaireActionProps {
    action: QuestionnaireActionType;
    launchContext: ParametersParameter[];
    reload: () => void;
    onSuccess?: () => void;
    readOnly?: boolean;
}

export function CalendarEventQuestionnaireAction(props: CalendarEventQuestionnaireActionProps) {
    const { action, launchContext, reload, onSuccess, readOnly } = props;

    const modalProps = { footer: null, destroyOnClose: true, ...action.extra?.modalProps };
    const questionnaireLoader = questionnaireIdLoader(action.questionnaireId);

    return (
        <Modal {...modalProps}>
            {readOnly ? (
                <ReadonlyQuestionnaireResponseForm
                    language={getCurrentLocale()}
                    questionnaireLoader={questionnaireLoader}
                    launchContextParameters={launchContext}
                    {...(action.extra?.qrfProps ?? {})}
                />
            ) : (
                <QuestionnaireResponseForm
                    language={getCurrentLocale()}
                    questionnaireLoader={questionnaireLoader}
                    launchContextParameters={launchContext}
                    onSuccess={() => {
                        notification.success({
                            message: t`Successfully submitted`,
                        });
                        onSuccess?.();
                        reload();
                    }}
                    onCancel={action.extra?.modalProps?.onCancel as (() => void) | undefined}
                    saveButtonTitle={t`Submit`}
                    {...(action.extra?.qrfProps ?? {})}
                />
            )}
        </Modal>
    );
}
