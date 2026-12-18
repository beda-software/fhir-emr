import { FhirResource } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

const ENTERED_IN_ERROR = 'entered-in-error';

type ResourceTypeWithErrorStatus<R = FhirResource> = R extends { resourceType: infer T; status?: infer S }
    ? typeof ENTERED_IN_ERROR extends S
        ? T
        : never
    : never;

const resourceTypesWithErrorStatus: ResourceTypeWithErrorStatus[] = [
    'Appointment',
    'CarePlan',
    'CareTeam',
    'ClinicalImpression',
    'Communication',
    'CommunicationRequest',
    'Composition',
    'Consent',
    'Coverage',
    'DeviceRequest',
    'DiagnosticReport',
    'DocumentReference',
    'Encounter',
    'EpisodeOfCare',
    'FamilyMemberHistory',
    'Flag',
    'ImagingStudy',
    'Immunization',
    'Invoice',
    'List',
    'Media',
    'MedicationAdministration',
    'MedicationDispense',
    'MedicationRequest',
    'MedicationStatement',
    'NutritionOrder',
    'Observation',
    'Procedure',
    'QuestionnaireResponse',
    'ServiceRequest',
    'Specimen',
    'Task',
];

const verificationStatusSystems: Record<string, string> = {
    AllergyIntolerance: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-verification',
    Condition: 'http://terminology.hl7.org/CodeSystem/condition-ver-status',
};

export function supportsEnteredInError(resourceType: string) {
    return (
        resourceType in verificationStatusSystems || (resourceTypesWithErrorStatus as string[]).includes(resourceType)
    );
}

/** JSON merge patch body that marks the resource as entered in error */
export function getEnteredInErrorPatch(resource: WithId<FhirResource>): Record<string, unknown> {
    const { resourceType, id } = resource;
    const system = verificationStatusSystems[resourceType];

    if (!system) {
        return { resourceType, id, status: ENTERED_IN_ERROR };
    }

    // FHIR invariants forbid clinicalStatus on such records, and Condition.abatement[x] requires clinicalStatus
    const forbiddenKeys = Object.keys(resource).filter((key) => /^(clinicalStatus|abatement)/.test(key));

    return {
        resourceType,
        id,
        verificationStatus: { coding: [{ system, code: ENTERED_IN_ERROR }] },
        ...Object.fromEntries(forbiddenKeys.map((key) => [key, null])),
    };
}

export function isEnteredInError(resource: object) {
    const { status, verificationStatus } = resource as {
        status?: unknown;
        verificationStatus?: { coding?: Array<{ code?: string }> };
    };

    return (
        status === ENTERED_IN_ERROR ||
        Boolean(verificationStatus?.coding?.some(({ code }) => code === ENTERED_IN_ERROR))
    );
}
