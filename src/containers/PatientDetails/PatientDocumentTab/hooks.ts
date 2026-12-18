import { FhirResource, Questionnaire, QuestionnaireResponse } from 'fhir/r4b';
import { uniq } from 'lodash';

import { Provenance } from '@beda.software/aidbox-types';
import { useService } from '@beda.software/fhir-react';
import { isFailure, isSuccess, mapSuccess, success } from '@beda.software/remote-data';

import { useSharedReload } from 'src/contexts/shared-reload';
import { getFHIRResource } from 'src/services/fhir';
import { getProvenanceByEntity } from 'src/services/provenance';

import { getResourceName } from '../resourceName';

/** The name of the resource created by the form, or the title of the form when it created several */
export function useDocumentName(qrId: string) {
    const [response, { softReloadAsync }] = useService(async () => {
        const resourceName = await loadCreatedResourceName(qrId);

        return resourceName ? success(resourceName) : await loadQuestionnaireTitle(qrId);
    }, [qrId]);

    useSharedReload(() => void softReloadAsync());

    return isSuccess(response) ? response.data : undefined;
}

async function loadCreatedResourceName(qrId: string) {
    const provenanceResponse = await getProvenanceByEntity<Provenance>(`QuestionnaireResponse/${qrId}`);

    if (!isSuccess(provenanceResponse)) {
        return undefined;
    }

    // Every save of the form adds a Provenance, so the same target might repeat
    const references = uniq(
        provenanceResponse.data.flatMap(({ target }) => target.map(({ resourceType, id }) => `${resourceType}/${id}`)),
    );

    if (references.length !== 1) {
        return undefined;
    }

    const resourceResponse = await getFHIRResource<FhirResource>({ reference: references[0]! });

    return isSuccess(resourceResponse) ? getResourceName(resourceResponse.data) : undefined;
}

async function loadQuestionnaireTitle(qrId: string) {
    const qrResponse = await getFHIRResource<QuestionnaireResponse>({ reference: `QuestionnaireResponse/${qrId}` });

    if (isFailure(qrResponse)) {
        return qrResponse;
    }

    return mapSuccess(
        await getFHIRResource<Questionnaire>({ reference: `Questionnaire/${qrResponse.data.questionnaire}` }),
        ({ title, name }) => title ?? name,
    );
}
