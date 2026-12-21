import { Bundle, Communication, ParametersParameter, Provenance, QuestionnaireResponse, Reference } from 'fhir/r4b';
import _ from 'lodash';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { QuestionnaireResponseFormData } from 'sdc-qrf';

import {
    getFirstParameter,
    getParameters,
    mergeLaunchContextParameters,
    useClinicalContext,
} from '@beda.software/fhir-questionnaire';
import { getReference, ServiceManager, useService, WithId } from '@beda.software/fhir-react';
import {
    isSuccess,
    mapSuccess,
    RemoteData,
    resolveMap,
    sequenceMap,
    success,
    mapFailure,
} from '@beda.software/remote-data';

import { onFormResponse } from 'src/components/QuestionnaireResponseForm';
import {
    handleFormDataSave,
    loadQuestionnaireResponseFormData,
    questionnaireIdLoader,
    QuestionnaireResponseFormProps,
    QuestionnaireResponseFormSaveResponse,
} from 'src/hooks/questionnaire-response-form-data';
import { getFHIRResource, getFHIRResources, service } from 'src/services/fhir';
import { getCurrentLocale } from 'src/services/i18n';
import { compileAsFirst } from 'src/utils';

export interface Props {
    questionnaireResponse?: Partial<QuestionnaireResponse>;
    questionnaireId: string;
    encounterId?: string;
    launchContextParameters?: ParametersParameter[];
    onSuccess?: (resource: QuestionnaireResponseFormSaveResponse) => void;
    onCancel?: () => void;
}

async function onFormSubmit(
    props: QuestionnaireResponseFormProps & {
        formData: QuestionnaireResponseFormData;
        onSuccess?: (resource: QuestionnaireResponseFormSaveResponse) => void;
    },
) {
    const { formData, initialQuestionnaireResponse, onSuccess } = props;
    const modifiedFormData = _.merge({}, formData, {
        context: {
            questionnaireResponse: {
                questionnaire: initialQuestionnaireResponse?.questionnaire,
            },
        },
    });

    delete modifiedFormData.context.questionnaireResponse.meta;

    const saveResponse = await handleFormDataSave({
        ...props,
        formData: modifiedFormData,
    });

    onFormResponse({
        response: saveResponse,
        onSuccess,
    });
}

function prepareFormInitialParams(
    props: Props & {
        clinicalParams: ParametersParameter[];
    },
): QuestionnaireResponseFormProps {
    const { questionnaireResponse, questionnaireId, encounterId, clinicalParams, launchContextParameters = [] } = props;

    const mergedParams = mergeLaunchContextParameters(clinicalParams, launchContextParameters);
    const patient = getFirstParameter(mergedParams, 'Patient')?.resource;
    if (!patient || patient?.resourceType !== 'Patient') {
        throw new Error('Patient context is required');
    }

    const initialQuestionnaireResponse = _.merge(
        {
            subject: getReference(patient),
            encounter: encounterId ? getReference({ resourceType: 'Encounter', id: encounterId }) : undefined,
            questionnaire: questionnaireId,
        },
        questionnaireResponse,
    );

    return {
        questionnaireLoader: questionnaireIdLoader(questionnaireId),
        launchContextParameters: mergeLaunchContextParameters(clinicalParams, launchContextParameters),
        initialQuestionnaireResponse,
        serviceProvider: { service },
    };
}

export interface PatientDocumentData {
    formData: QuestionnaireResponseFormData;
    onSubmit: (formData: QuestionnaireResponseFormData) => Promise<void>;
    provenance?: WithId<Provenance>;
}

interface Result {
    document: PatientDocumentData;
    source?: Communication;
}

const getSourceRef = compileAsFirst<Bundle, Reference>("Bundle.entry.resource.entity.where(role='source').what");

export function usePatientDocument(props: Props): {
    response: RemoteData<Result>;
    manager: ServiceManager<PatientDocumentData, any>;
    questionnaireId: string;
    handleCancel: () => void;
} {
    const { questionnaireResponse, questionnaireId, onSuccess, onCancel } = props;

    const navigate = useNavigate();
    const { parameters: clinicalParams } = useClinicalContext();

    const [response, manager] = useService<PatientDocumentData>(async () => {
        const provenances = getParameters(clinicalParams, 'Provenance')
            ?.map((p) => p.resource as WithId<Provenance>)
            .filter((provenance) => provenance.id);
        const lastProvenance = provenances.sort((a, b) => b.recorded.localeCompare(a.recorded))[0];

        const formInitialParams = prepareFormInitialParams({
            ...props,
            clinicalParams,
        });

        const onSubmit = async (formData: QuestionnaireResponseFormData) =>
            onFormSubmit({
                ...formInitialParams,
                formData,
                onSuccess: onSuccess ? onSuccess : () => navigate(-1),
            });

        return mapSuccess(
            await resolveMap({
                formData: loadQuestionnaireResponseFormData({
                    ...formInitialParams,
                    language: getCurrentLocale(),
                }),
            }),
            ({ formData }) => ({
                formData,
                onSubmit,
                provenance: lastProvenance,
            }),
        );
    }, [questionnaireResponse, clinicalParams, getCurrentLocale()]);

    const [sourceResponse] = useService(async () => {
        const result = await getFHIRResources<Provenance>('Provenance', {
            target: questionnaireResponse?.id ?? 'undefined',
        });
        if (isSuccess(result)) {
            const sourceRef = getSourceRef(result.data);
            if (sourceRef) {
                const sourceResponse = await getFHIRResource<Communication>(sourceRef);
                if (isSuccess(sourceResponse)) {
                    return sourceResponse;
                }
            }
        }
        return success(undefined);
    });

    const handleCancel = useCallback(() => {
        onCancel ? onCancel() : navigate(-2);
    }, [onCancel, navigate]);

    return {
        response: mapFailure(sequenceMap({ source: sourceResponse, document: response }), (errors) => errors.flat()[0]),
        manager,
        questionnaireId,
        handleCancel,
    };
}
