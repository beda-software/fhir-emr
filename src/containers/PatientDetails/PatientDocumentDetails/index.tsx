import { PrinterOutlined } from '@ant-design/icons';
import { t, Trans } from '@lingui/macro';
import { Button, notification } from 'antd';
import classNames from 'classnames';
import { Encounter, ParametersParameter, Patient, Provenance, QuestionnaireResponse } from 'fhir/r4b';
import { ReactElement, useContext } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { QuestionnaireResponseFormData } from 'sdc-qrf';

import { extractBundleResources, RenderRemoteData, useService, WithId } from '@beda.software/fhir-react';
import { failure, isFailure, isSuccess, mapSuccess } from '@beda.software/remote-data';

import { ConfirmActionButton } from 'src/components/ConfirmActionButton';
import { StatusBadge } from 'src/components/EncounterStatusBadge';
import { ReadonlyQuestionnaireResponseForm } from 'src/components/QuestionnaireResponseForm';
import { Spinner } from 'src/components/Spinner';
import { Paragraph, Title } from 'src/components/Typography';
import { DocumentHistory } from 'src/containers/PatientDetails/DocumentHistory';
import { PatientDocument } from 'src/containers/PatientDetails/PatientDocument';
import { ProvenanceClinicalContext } from 'src/containers/PatientDetails/PatientDocument/ProvenanceClinicalContext';
import {
    PatientDocumentData,
    usePatientDocument,
} from 'src/containers/PatientDetails/PatientDocument/usePatientDocument';
import { deleteDocument } from 'src/services/document';
import { getFHIRResources, patchFHIRResource } from 'src/services/fhir';
import { isEnteredInError } from 'src/utils/entered-in-error';
import { isExternalQuestionnaire } from 'src/utils/smart-apps';

import { PatientDocumentDetailsReadonlyContext, PatientDocumentDetailsWrapperContext } from './context';
import { ExternalDocumentView } from './ExternalDocumentView';
import s from './PatientDocumentDetails.module.scss';

export interface PatientDocumentDetailsProps {
    patient: WithId<Patient>;
    hideControls?: boolean;
    launchContextParameters?: ParametersParameter[];
    maxWidth?: number | string;
    onEditSuccess?: () => void;

    /* Replaces the default going back in history after a draft is deleted */
    onDelete?: () => void;
}

interface EditLocationState {
    openedFromDocument?: boolean;
}

const deleteDraft = async (onDelete: () => void, qrId?: string) => {
    if (!qrId) {
        console.error('QuestionnaireResponse ID does not exist');
        return;
    }
    const response = await deleteDocument(qrId);
    if (isSuccess(response)) {
        onDelete();
        notification.success({
            message: t`Draft successfully deleted`,
        });
    }
    if (isFailure(response)) {
        console.error(response.error);
        notification.error({
            message: t`Error deleting a draft`,
        });
    }
};

const amendDocument = async (reload: () => void, qrId?: string) => {
    if (!qrId) {
        console.error('QuestionnaireResponse ID does not exist');
        return;
    }
    const response = await patchFHIRResource<QuestionnaireResponse>({
        id: qrId,
        resourceType: 'QuestionnaireResponse',
        status: 'in-progress',
    });
    if (isSuccess(response)) {
        reload();
        notification.success({
            message: t`The document successfully amended`,
        });
    }
    if (isFailure(response)) {
        console.error(response.error);
        notification.error({
            message: t`Error while amending the document`,
        });
    }
};

function usePatientDocumentDetails(patientId: string) {
    const params = useParams<{ qrId: string }>();
    const qrId = params.qrId!;

    const [response, manager] = useService(async () => {
        const mappedResponse = mapSuccess(
            await getFHIRResources<QuestionnaireResponse | Encounter>('QuestionnaireResponse', {
                id: qrId,
                subject: patientId,
                _include: ['QuestionnaireResponse:encounter:Encounter'],
            }),
            (bundle) => ({
                questionnaireResponse: extractBundleResources(bundle).QuestionnaireResponse[0]!,
                encounter: extractBundleResources(bundle).Encounter[0],
            }),
        );
        if (isSuccess(mappedResponse) && !mappedResponse.data.questionnaireResponse) {
            return failure(t`The document does not exist`);
        }
        return mappedResponse;
    });

    return { response, manager };
}

function PatientDocumentDetailsReadonly(props: {
    formData: QuestionnaireResponseFormData;
    reload: () => void;
    encounter?: Encounter;
    provenance?: WithId<Provenance>;
    hideControls?: boolean;
    onDelete?: () => void;
}) {
    const location = useLocation();
    const { formData, reload, provenance, hideControls, onDelete } = props;

    const patientId = location.pathname.split('/')[2];
    const qrId = formData.context.questionnaireResponse.id;

    const { Wrapper, Content } = useContext(PatientDocumentDetailsWrapperContext);
    const { styles: contextStyles } = useContext(PatientDocumentDetailsReadonlyContext);
    const S = {
        Wrapper,
        Content,
        ...contextStyles,
    };

    return (
        <div className={classNames(s.container, 'app-patient-document-details')}>
            <S.Wrapper>
                <div className={s.header}>
                    <Title level={4} className={s.title}>
                        {formData.context.questionnaire.title || formData.context.questionnaire.name}
                    </Title>
                    <PatientDocumentDetailsReadonlyButtons
                        printUrl={`/print-patient-document/${patientId}/${qrId}`}
                        questionnaireResponse={formData.context.questionnaireResponse}
                        provenance={provenance}
                        reload={reload}
                        onDelete={onDelete}
                        enabledControls={
                            hideControls
                                ? {
                                      print: true,
                                      amend: false,
                                      history: false,
                                      delete: false,
                                      edit: false,
                                  }
                                : undefined
                        }
                    />
                </div>
                <S.Content>
                    <ReadonlyQuestionnaireResponseForm formData={formData} />
                </S.Content>
            </S.Wrapper>
        </div>
    );
}

interface PatientDocumentDetailsReadonlyButtonsProps {
    questionnaireResponse: QuestionnaireResponse;
    provenance?: WithId<Provenance>;
    printUrl?: string;
    reload?: () => void;
    onDelete?: () => void;
    enabledControls?: {
        print?: boolean;
        amend?: boolean;
        history?: boolean;
        delete?: boolean;
        edit?: boolean;
    };
}

export function PatientDocumentDetailsReadonlyButtons(props: PatientDocumentDetailsReadonlyButtonsProps) {
    const enabledControlsDefault = {
        print: true,
        amend: true,
        history: true,
        delete: true,
        edit: true,
    };
    const location = useLocation();
    const navigate = useNavigate();

    const {
        questionnaireResponse,
        provenance,
        reload,
        onDelete = () => navigate(-1),
        printUrl,
        enabledControls: initialEnabledControls = {},
    } = props;
    const enabledControls = { ...enabledControlsDefault, ...initialEnabledControls };

    const qrCompleted = questionnaireResponse.status === 'completed';
    const qrId = questionnaireResponse.id;

    const deleted = isEnteredInError(questionnaireResponse);
    const canBeEdited = !qrCompleted && !deleted;

    return (
        <div className={s.buttons}>
            {qrCompleted ? (
                <>
                    {enabledControls.print && printUrl ? (
                        <Button type="primary" icon={<PrinterOutlined />} onClick={() => navigate(printUrl)}>
                            {t`Prepare for print`}
                        </Button>
                    ) : null}
                    {enabledControls.amend ? (
                        <ConfirmActionButton
                            action={() => (reload ? amendDocument(reload, qrId) : {})}
                            reload={reload}
                            qrId={qrId}
                            title={t`Are you sure you want to amend the document?`}
                            okText={t`Yes`}
                            cancelText={t`No`}
                        >
                            <Button className={s.button}>
                                <Trans>Amend</Trans>
                            </Button>
                        </ConfirmActionButton>
                    ) : null}
                </>
            ) : null}

            {deleted ? <StatusBadge status={questionnaireResponse.status} /> : null}

            {!canBeEdited && enabledControls.history ? (
                <Button
                    type="primary"
                    onClick={() => navigate(`${location.pathname}/history`)}
                    className={s.button}
                    disabled={!provenance}
                >
                    <Trans>History</Trans>
                </Button>
            ) : null}

            {canBeEdited ? (
                <>
                    {enabledControls.delete ? (
                        <ConfirmActionButton
                            action={() => deleteDraft(onDelete, qrId)}
                            qrId={qrId}
                            title={t`Are you sure you want to delete the document?`}
                            okText={t`Yes`}
                            cancelText={t`No`}
                        >
                            <Button className={s.button} type={'text'} danger>
                                <Trans>Delete</Trans>
                            </Button>
                        </ConfirmActionButton>
                    ) : null}
                    {enabledControls.edit ? (
                        <Button
                            type="primary"
                            onClick={() => {
                                const state: EditLocationState = { openedFromDocument: true };
                                navigate(`${location.pathname}/edit`, { state });
                            }}
                            className={s.button}
                        >
                            <Trans>Edit</Trans>
                        </Button>
                    ) : null}
                </>
            ) : null}
        </div>
    );
}

function PatientDocumentDetailsFormData(props: {
    questionnaireResponse: WithId<QuestionnaireResponse>;
    launchContextParameters?: ParametersParameter[];
    children: (props: PatientDocumentData) => ReactElement;
}) {
    const { questionnaireResponse, children } = props;

    return (
        <ProvenanceClinicalContext questionnaireResponse={questionnaireResponse}>
            <PatientDocumentDetailsFormDataContent {...props} questionnaireResponse={questionnaireResponse}>
                {children}
            </PatientDocumentDetailsFormDataContent>
        </ProvenanceClinicalContext>
    );
}

function PatientDocumentDetailsFormDataContent(props: {
    questionnaireResponse: WithId<QuestionnaireResponse>;
    launchContextParameters?: ParametersParameter[];
    children: (props: PatientDocumentData) => ReactElement;
}) {
    const { questionnaireResponse, children, launchContextParameters } = props;
    const { response } = usePatientDocument({
        questionnaireResponse,
        questionnaireId: questionnaireResponse.questionnaire!,
        launchContextParameters,
    });

    return (
        <RenderRemoteData remoteData={response} renderLoading={Spinner}>
            {(documentData) => children(documentData.document)}
        </RenderRemoteData>
    );
}

function PatientDocumentDetailsEdit(props: {
    questionnaireResponse: WithId<QuestionnaireResponse>;
    launchContextParameters?: ParametersParameter[];
    maxWidth?: number | string;
    onSuccess: () => void;
}) {
    const { questionnaireResponse, launchContextParameters, maxWidth, onSuccess } = props;
    const navigate = useNavigate();
    const location = useLocation();

    const returnToDocument = () => {
        const state = location.state as EditLocationState | null;
        if (state?.openedFromDocument) {
            navigate(-1);
            return;
        }
        // Opened directly, the previous history entry may be outside the app
        navigate('..', { relative: 'path', replace: true });
    };

    return (
        <PatientDocument
            questionnaireResponse={questionnaireResponse}
            questionnaireId={questionnaireResponse.questionnaire}
            onSuccess={() => {
                returnToDocument();
                onSuccess();
            }}
            onCancel={returnToDocument}
            autoSave={true}
            launchContextParameters={launchContextParameters}
            maxWidth={maxWidth}
        />
    );
}

export function PatientDocumentDetails(props: PatientDocumentDetailsProps) {
    const { patient, hideControls, launchContextParameters, maxWidth, onEditSuccess, onDelete } = props;
    const { response, manager } = usePatientDocumentDetails(patient.id);

    return (
        <RenderRemoteData
            remoteData={response}
            renderLoading={Spinner}
            renderFailure={(error) => <Paragraph>{error}</Paragraph>}
        >
            {({ questionnaireResponse, encounter }) => {
                if (isExternalQuestionnaire(questionnaireResponse)) {
                    return <ExternalDocumentView questionnaireResponse={questionnaireResponse} />;
                } else {
                    return (
                        <PatientDocumentDetailsFormData
                            questionnaireResponse={questionnaireResponse}
                            launchContextParameters={launchContextParameters}
                        >
                            {({ formData, provenance }) => (
                                <Routes>
                                    <Route
                                        path="/"
                                        element={
                                            <>
                                                <Outlet />
                                            </>
                                        }
                                    >
                                        <Route
                                            path="/"
                                            element={
                                                <PatientDocumentDetailsReadonly
                                                    formData={formData}
                                                    encounter={encounter}
                                                    reload={manager.reload}
                                                    provenance={provenance}
                                                    hideControls={hideControls}
                                                    onDelete={onDelete}
                                                />
                                            }
                                        />
                                        <Route
                                            path="/edit"
                                            element={
                                                isEnteredInError(questionnaireResponse) ? (
                                                    <Navigate to=".." relative="path" replace />
                                                ) : (
                                                    <PatientDocumentDetailsEdit
                                                        questionnaireResponse={questionnaireResponse}
                                                        launchContextParameters={launchContextParameters}
                                                        maxWidth={maxWidth}
                                                        onSuccess={() => {
                                                            manager.reload();
                                                            onEditSuccess?.();
                                                        }}
                                                    />
                                                )
                                            }
                                        />
                                        <Route path="/history" element={<DocumentHistory />} />
                                    </Route>
                                </Routes>
                            )}
                        </PatientDocumentDetailsFormData>
                    );
                }
            }}
        </RenderRemoteData>
    );
}
