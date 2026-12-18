import { Bundle, FhirResource, Provenance, Reference } from 'fhir/r4b';
import { groupBy, uniq } from 'lodash';

import { AidboxReference } from '@beda.software/aidbox-types';
import { formatFHIRDateTime, parseFHIRReference, WithId } from '@beda.software/fhir-react';
import { isFailure, mapSuccess, RemoteDataResult, sequenceArray } from '@beda.software/remote-data';

import { applyFHIRServices, forceDeleteFHIRResource, getFHIRResources } from 'src/services/fhir';
import { getProvenanceByEntity } from 'src/services/provenance';
import { getEnteredInErrorChanges } from 'src/utils/entered-in-error';
import { getCurrentUserReference } from 'src/utils/role';

type ProvenanceTarget = Reference | AidboxReference;

function getTargetReference(target: ProvenanceTarget) {
    if ('resourceType' in target) {
        return `${target.resourceType}/${target.id}`;
    }

    const { resourceType, id } = parseFHIRReference(target as Reference);

    return `${resourceType}/${id}`;
}

/** References to the resources created by the document, skipping the ones it only updated */
export function getCreatedReferences(provenances: Array<Pick<Provenance, 'target' | 'activity'>>) {
    return uniq(
        provenances
            .filter(({ activity }) => activity?.coding?.[0]?.code !== 'UPDATE')
            .flatMap(({ target }) => target.map(getTargetReference)),
    );
}

async function loadExistingResources(references: string[]): Promise<RemoteDataResult<WithId<FhirResource>[]>> {
    const idsByType = groupBy(references, (reference) => reference.split('/')[0]);

    const responses = await Promise.all(
        Object.entries(idsByType).map(([resourceType, typeReferences]) =>
            getFHIRResources<FhirResource>(resourceType as FhirResource['resourceType'], {
                _id: typeReferences.map((reference) => reference.split('/')[1]).join(','),
                _count: typeReferences.length,
            }),
        ),
    );

    const bundlesResponse = sequenceArray<Bundle<WithId<FhirResource>>, unknown>(responses);

    return mapSuccess(bundlesResponse, (bundles) =>
        bundles.flatMap(({ entry = [] }) => entry.map(({ resource }) => resource!)),
    );
}

/** Removes a never submitted draft, but marks a submitted document and the resources it created as entered in error */
export async function deleteDocument(qrId: string): Promise<RemoteDataResult<unknown>> {
    const qrReference = `QuestionnaireResponse/${qrId}`;
    const provenanceResponse = await getProvenanceByEntity<WithId<Provenance>>(qrReference);

    if (isFailure(provenanceResponse)) {
        return provenanceResponse;
    }

    if (provenanceResponse.data.length === 0) {
        return await forceDeleteFHIRResource({ reference: qrReference });
    }

    const references = uniq([qrReference, ...getCreatedReferences(provenanceResponse.data)]).filter((reference) =>
        getEnteredInErrorChanges(reference.split('/')[0]!),
    );
    const resourcesResponse = await loadExistingResources(references);

    if (isFailure(resourcesResponse)) {
        return resourcesResponse;
    }

    const resources = resourcesResponse.data;
    const qrVersionId = resources.find(({ resourceType }) => resourceType === 'QuestionnaireResponse')?.meta?.versionId;
    const provenance: Provenance = {
        resourceType: 'Provenance',
        target: resources.map(({ resourceType, id }) => ({ reference: `${resourceType}/${id}` })),
        recorded: formatFHIRDateTime(new Date()),
        agent: [{ who: getCurrentUserReference() }],
        activity: {
            coding: [
                {
                    system: 'http://terminology.hl7.org/CodeSystem/v3-DataOperation',
                    code: 'DELETE',
                    display: 'delete',
                },
            ],
        },
        entity: [{ role: 'source', what: { reference: `${qrReference}/_history/${qrVersionId}` } }],
    };

    return await applyFHIRServices([
        ...resources.map((resource) => ({
            method: 'PATCH',
            url: `/${resource.resourceType}/${resource.id}`,
            data: {
                resourceType: resource.resourceType,
                id: resource.id,
                ...getEnteredInErrorChanges(resource.resourceType),
            },
        })),
        { method: 'POST', url: '/Provenance', data: provenance },
    ]);
}
