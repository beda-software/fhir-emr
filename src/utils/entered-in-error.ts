import { Condition, FhirResource } from 'fhir/r4b';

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

type AbatementField = Extract<keyof Condition, `abatement${string}`>;

const clearedAbatement: Record<AbatementField, null> = {
    abatementDateTime: null,
    abatementAge: null,
    abatementPeriod: null,
    abatementRange: null,
    abatementString: null,
};

/** Fields to change to mark a resource as entered in error, null removes the field. Undefined when not supported */
export function getEnteredInErrorChanges(resourceType: string): Record<string, unknown> | undefined {
    // FHIR forbids clinicalStatus on allergies and conditions entered in error, and abatement without clinicalStatus
    switch (resourceType) {
        case 'AllergyIntolerance':
            return {
                verificationStatus: getVerificationStatus('allergyintolerance-verification'),
                clinicalStatus: null,
            };
        case 'Condition':
            return {
                verificationStatus: getVerificationStatus('condition-ver-status'),
                clinicalStatus: null,
                ...clearedAbatement,
            };
        default:
            return (resourceTypesWithErrorStatus as string[]).includes(resourceType)
                ? { status: ENTERED_IN_ERROR }
                : undefined;
    }
}

function getVerificationStatus(codeSystem: string) {
    return {
        coding: [{ system: `http://terminology.hl7.org/CodeSystem/${codeSystem}`, code: ENTERED_IN_ERROR }],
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
