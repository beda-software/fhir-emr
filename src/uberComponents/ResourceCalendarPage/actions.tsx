import { t } from '@lingui/macro';
import { notification } from 'antd';
import { ParametersParameter } from 'fhir/r4b';

import { RenderRemoteData, useService } from '@beda.software/fhir-react';
import { isSuccess, RemoteData, success } from '@beda.software/remote-data';

import { QuestionnaireResponseForm, ReadonlyQuestionnaireResponseForm } from 'src/components/QuestionnaireResponseForm';
import { FilterContext } from 'src/components/SearchBar/types';
import { Spinner } from 'src/components/Spinner';
import { questionnaireIdLoader } from 'src/hooks/questionnaire-response-form-data';
import { getCurrentLocale } from 'src/services/i18n';

import { CalendarSelection, ResourceCalendarPageProps } from './types';
import { Modal } from '../../components/Modal';
import { QuestionnaireActionType } from '../ResourceListPage/actions';

interface CalendarEventQuestionnaireActionProps {
    action: QuestionnaireActionType;
    launchContext: RemoteData<ParametersParameter[]>;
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
            <RenderRemoteData remoteData={launchContext} renderLoading={Spinner}>
                {(launchContextParameters) =>
                    readOnly ? (
                        <ReadonlyQuestionnaireResponseForm
                            language={getCurrentLocale()}
                            questionnaireLoader={questionnaireLoader}
                            launchContextParameters={launchContextParameters}
                            {...(action.extra?.qrfProps ?? {})}
                        />
                    ) : (
                        <QuestionnaireResponseForm
                            language={getCurrentLocale()}
                            questionnaireLoader={questionnaireLoader}
                            launchContextParameters={launchContextParameters}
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
                    )
                }
            </RenderRemoteData>
        </Modal>
    );
}

type GetCreateLaunchContext = NonNullable<ResourceCalendarPageProps<never>['event']['getCreateLaunchContext']>;

interface CreateEventQuestionnaireActionProps extends Omit<CalendarEventQuestionnaireActionProps, 'launchContext'> {
    selection: CalendarSelection;
    filters: FilterContext;
    defaultLaunchContext: ParametersParameter[];
    getCreateLaunchContext?: GetCreateLaunchContext;
}

export function CreateEventQuestionnaireAction(props: CreateEventQuestionnaireActionProps) {
    const { selection, filters, defaultLaunchContext, getCreateLaunchContext, ...actionProps } = props;

    const [launchContext] = useService(async () => {
        if (!getCreateLaunchContext) {
            return success(defaultLaunchContext);
        }

        const response = await getCreateLaunchContext({ selection, filters });

        return isSuccess(response) ? success([...defaultLaunchContext, ...response.data]) : response;
    }, []);

    return <CalendarEventQuestionnaireAction {...actionProps} launchContext={launchContext} />;
}
