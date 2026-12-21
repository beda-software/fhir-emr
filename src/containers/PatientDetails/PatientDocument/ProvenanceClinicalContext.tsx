import { Provenance, QuestionnaireResponse } from 'fhir/r4b';
import { ReactNode } from 'react';

import { ClinicalContext } from '@beda.software/fhir-questionnaire';
import { RenderRemoteData, useService, WithId } from '@beda.software/fhir-react';
import { isSuccess, success } from '@beda.software/remote-data';

import { Spinner } from 'src/components/Spinner';
import { getProvenanceByEntity } from 'src/services/provenance';

import { provenanceContext } from './provenanceContext';

export function ProvenanceClinicalContext({
    questionnaireResponse,
    children,
}: {
    questionnaireResponse?: Partial<QuestionnaireResponse>;
    children: ReactNode;
}) {
    const qrId = questionnaireResponse?.id;
    const resourceType = questionnaireResponse?.resourceType ?? 'QuestionnaireResponse';

    const [response] = useService(async () => {
        if (!qrId) {
            return success({ context: provenanceContext([]) });
        }

        const uri = `${resourceType}/${qrId}`;
        const provenanceResponse = await getProvenanceByEntity<WithId<Provenance>>(uri);
        if (!isSuccess(provenanceResponse)) {
            return provenanceResponse;
        }

        return success({ context: provenanceContext(provenanceResponse.data) });
    }, [qrId, resourceType]);

    return (
        <RenderRemoteData remoteData={response} renderLoading={Spinner}>
            {({ context }) => <ClinicalContext context={context}>{children}</ClinicalContext>}
        </RenderRemoteData>
    );
}
