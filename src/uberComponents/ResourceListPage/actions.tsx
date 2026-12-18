import { t } from '@lingui/macro';
import { Button, ModalProps, notification } from 'antd';
import { Bundle, FhirResource, ParametersParameter, Resource } from 'fhir/r4b';
import { useEffect } from 'react';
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
    isCustomAction,
    isNavigationAction,
    isQuestionnaireAction,
} from './types';

export interface WebExtra {
    qrfProps?: Partial<Omit<QRFProps, 'launchContextParameters'>> & {
        /** @deprecated Pass the launch context through the page: `defaultLaunchContext` or `getClinicalContext` */
        launchContextParameters?: ParametersParameter[];
    };
    modalProps?: ModalProps;
}

export type QuestionnaireActionType = QAT<WebExtra>;

export const questionnaireAction = qa<WebExtra>;

export type { NavigationActionType, CustomActionType } from './types';
export { navigationAction, customAction, isCustomAction, isNavigationAction, isQuestionnaireAction } from './types';

interface QuestionnaireActionFormProps {
    action: QuestionnaireActionType;
    launchContextParameters: ParametersParameter[];
    reload: () => void;
    onClose: () => void;
    readOnly?: boolean;
}

/**
 * The form of a questionnaire action, without a trigger or a modal.
 * A caller's `qrfProps.onSuccess` replaces only the success notification; reload and close still run.
 */
export function QuestionnaireActionForm(props: QuestionnaireActionFormProps) {
    const { action, launchContextParameters, reload, onClose, readOnly } = props;
    const { launchContextParameters: deprecatedLaunchContext, ...qrfProps } = action.extra?.qrfProps ?? {};
    const hasDeprecatedLaunchContext = deprecatedLaunchContext !== undefined;

    useEffect(() => {
        if (hasDeprecatedLaunchContext) {
            console.warn(
                `Questionnaire action "${action.questionnaireId}": extra.qrfProps.launchContextParameters is deprecated, ` +
                    'pass the launch context through the page (defaultLaunchContext or getClinicalContext)',
            );
        }
    }, [action.questionnaireId, hasDeprecatedLaunchContext]);

    const common = {
        language: getCurrentLocale(),
        questionnaireLoader: questionnaireIdLoader(action.questionnaireId),
        // The deprecated action context goes under the caller's, so it cannot replace the resource acted on.
        launchContextParameters: mergeLaunchContextParameters(deprecatedLaunchContext ?? [], launchContextParameters),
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
                    launchContextParameters={mergeLaunchContextParameters(defaultLaunchContext, [
                        { name: resource.resourceType, resource: resource as FhirResource },
                    ])}
                    reload={reload}
                    onClose={closeModal}
                />
            )}
        </ModalTrigger>
    );
}

/** One of `getRecordActions`' actions for a record: a table row, or a calendar event's details */
export function RecordAction<R extends Resource>({
    action,
    resource,
    reload,
    defaultLaunchContext,
}: {
    action: QuestionnaireActionType | NavigationActionType | CustomActionType;
    resource: R;
    reload: () => void;
    defaultLaunchContext: ParametersParameter[];
}) {
    if (isQuestionnaireAction(action)) {
        return (
            <RecordQuestionnaireAction
                action={action}
                resource={resource}
                reload={reload}
                defaultLaunchContext={defaultLaunchContext}
            />
        );
    }

    if (isNavigationAction(action)) {
        return <NavigationAction action={action} resource={resource} />;
    }

    if (isCustomAction(action)) {
        return <>{action.control}</>;
    }

    const unsupportedAction: never = action;
    console.error('Unsupported record action', unsupportedAction);

    return null;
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
                        launchContextParameters={mergeLaunchContextParameters(defaultLaunchContext, [
                            { name: 'Bundle', resource: bundle as Bundle },
                        ])}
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
