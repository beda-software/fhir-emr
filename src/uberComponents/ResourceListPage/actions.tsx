import { t } from '@lingui/macro';
import { Button, ModalProps, notification } from 'antd';
import { Bundle, FhirResource, ParametersParameter, Resource } from 'fhir/r4b';
import { useNavigate } from 'react-router-dom';

import { mergeLaunchContextParameters, questionnaireIdLoader } from '@beda.software/fhir-questionnaire';

import { ModalTrigger } from 'src/components/ModalTrigger';
import {
    QuestionnaireResponseForm,
    QRFProps,
    ReadonlyQuestionnaireResponseForm,
} from 'src/components/QuestionnaireResponseForm';
import { getCurrentLocale } from 'src/services/i18n';

import { S } from './styles';
import {
    QuestionnaireActionType as QAT,
    questionnaireAction as qa,
    NavigationActionType,
    CustomActionType,
} from './types';

export interface WebExtra {
    qrfProps?: Partial<QRFProps>;
    modalProps?: ModalProps;
}

export type QuestionnaireActionType = QAT<WebExtra>;

export const questionnaireAction = qa<WebExtra>;

export type { NavigationActionType, CustomActionType } from './types';
export { navigationAction, customAction, isCustomAction, isNavigationAction, isQuestionnaireAction } from './types';

interface QuestionnaireActionFormProps {
    action: QuestionnaireActionType;
    launchContextParameters: ParametersParameter[];
    /** What the action acts on (a row's resource, a batch Bundle); applied last, so the action cannot override it */
    targetLaunchContext?: ParametersParameter[];
    reload: () => void;
    onClose: () => void;
    readOnly?: boolean;
}

/**
 * The form of a questionnaire action, without a trigger or a modal.
 * Launch context, merged by name: `launchContextParameters`, then `qrfProps.launchContextParameters`, then `targetLaunchContext`.
 * After a submit it notifies (unless `qrfProps.onSuccess` is given), reloads, calls `qrfProps.onSuccess` and closes.
 */
export function QuestionnaireActionForm(props: QuestionnaireActionFormProps) {
    const { action, targetLaunchContext = [], reload, onClose, readOnly } = props;
    const { launchContextParameters: actionLaunchContext, ...qrfProps } = action.extra?.qrfProps ?? {};
    const common = {
        language: getCurrentLocale(),
        questionnaireLoader: questionnaireIdLoader(action.questionnaireId),
        launchContextParameters: mergeLaunchContextParameters(
            mergeLaunchContextParameters(props.launchContextParameters, actionLaunchContext ?? []),
            targetLaunchContext,
        ),
    };

    if (readOnly) {
        return <ReadonlyQuestionnaireResponseForm {...common} {...qrfProps} />;
    }

    return (
        <QuestionnaireResponseForm
            {...common}
            saveButtonTitle={t`Submit`}
            {...qrfProps}
            onSuccess={(response) => {
                if (!qrfProps.onSuccess) {
                    notification.success({ message: t`Successfully submitted` });
                }
                reload();
                qrfProps.onSuccess?.(response);
                onClose();
            }}
            onCancel={() => {
                qrfProps.onCancel?.();
                onClose();
            }}
        />
    );
}

export function RecordQuestionnaireAction<R extends Resource>({
    action,
    resource,
    reload,
    defaultLaunchContext,
}: {
    action: QuestionnaireActionType;
    resource: R;
    reload: () => void;
    defaultLaunchContext: ParametersParameter[];
}) {
    return (
        <ModalTrigger
            title={action.title}
            trigger={
                <S.LinkButton type="link" size="small">
                    {action.title}
                </S.LinkButton>
            }
            modalProps={action.extra?.modalProps}
        >
            {({ closeModal }) => (
                <QuestionnaireActionForm
                    action={action}
                    launchContextParameters={defaultLaunchContext}
                    targetLaunchContext={[{ name: resource.resourceType, resource: resource as FhirResource }]}
                    reload={reload}
                    onClose={closeModal}
                />
            )}
        </ModalTrigger>
    );
}

interface HeaderQuestionnaireActionProps {
    action: QuestionnaireActionType;
    reload: () => void;
    defaultLaunchContext: ParametersParameter[];
}

export function HeaderQuestionnaireAction({ action, reload, defaultLaunchContext }: HeaderQuestionnaireActionProps) {
    return (
        <ModalTrigger
            title={action.title}
            trigger={
                <Button type="primary" icon={action.icon}>
                    <span>{action.title}</span>
                </Button>
            }
            modalProps={action.extra?.modalProps}
        >
            {({ closeModal }) => (
                <QuestionnaireActionForm
                    action={action}
                    launchContextParameters={defaultLaunchContext}
                    reload={reload}
                    onClose={closeModal}
                />
            )}
        </ModalTrigger>
    );
}

export function BatchQuestionnaireAction<R extends Resource>({
    action,
    bundle,
    reload,
    disabled,
    defaultLaunchContext,
}: {
    action: QuestionnaireActionType | CustomActionType;
    bundle: Bundle<R>;
    reload: () => void;
    disabled?: boolean;
    defaultLaunchContext: ParametersParameter[];
}) {
    if (action.type === 'questionnaire') {
        return (
            <ModalTrigger
                title={action.title}
                trigger={
                    <Button type="primary" disabled={disabled} icon={action.icon}>
                        <span>{action.title}</span>
                    </Button>
                }
                modalProps={action.extra?.modalProps}
            >
                {({ closeModal }) => (
                    <QuestionnaireActionForm
                        action={action}
                        launchContextParameters={defaultLaunchContext}
                        targetLaunchContext={[{ name: 'Bundle', resource: bundle as Bundle }]}
                        reload={reload}
                        onClose={closeModal}
                    />
                )}
            </ModalTrigger>
        );
    }

    return action.control;
}

export function NavigationAction<R extends Resource>({
    action,
    resource,
}: {
    action: NavigationActionType;
    resource: R;
}) {
    const navigate = useNavigate();

    return (
        <S.LinkButton
            type="link"
            size="small"
            style={{ padding: 0 }}
            onClick={() =>
                navigate(action.link, {
                    state: { resource },
                })
            }
            icon={action.icon}
        >
            {action.title}
        </S.LinkButton>
    );
}

export function HeaderNavigationAction<R extends Resource>({ action }: { action: NavigationActionType }) {
    const navigate = useNavigate();
    return (
        <Button type="primary" icon={action.icon} onClick={() => navigate(action.link)}>
            <span>{action.title}</span>
        </Button>
    );
}
