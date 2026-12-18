import { ParametersParameter } from 'fhir/r4b';
import { ReactNode } from 'react';

import { Modal } from '../../components/Modal';
import { QuestionnaireActionForm, QuestionnaireActionType } from '../ResourceListPage/actions';

interface CalendarEventQuestionnaireActionProps {
    action: QuestionnaireActionType;
    launchContext: ParametersParameter[];
    reload: () => void;
    readOnly?: boolean;
    footer?: ReactNode;
}

/** A questionnaire action in a modal opened from the calendar; `modalProps` (open, onCancel) come from the page */
export function CalendarEventQuestionnaireAction(props: CalendarEventQuestionnaireActionProps) {
    const { action, launchContext, reload, readOnly, footer = null } = props;
    const modalProps = { footer, destroyOnClose: true, ...action.extra?.modalProps };
    const close = modalProps.onCancel as (() => void) | undefined;

    return (
        <Modal {...modalProps}>
            <QuestionnaireActionForm
                action={action}
                launchContextParameters={launchContext}
                reload={reload}
                onClose={() => close?.()}
                readOnly={readOnly}
            />
        </Modal>
    );
}
