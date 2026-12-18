import { AllergyIntolerance, Condition, FhirResource, Immunization, MedicationStatement } from 'fhir/r4b';

import { compileAsFirst } from 'src/utils';

const getAllergyName = compileAsFirst<AllergyIntolerance, string>(
    'AllergyIntolerance.code.select(coding.display | text).first()',
);
const getImmunizationName = compileAsFirst<Immunization, string>(
    'Immunization.vaccineCode.select(coding.display | text).first()',
);
const getConditionName = compileAsFirst<Condition, string>('Condition.code.select(text | coding.display).first()');
const getMedicationName = compileAsFirst<MedicationStatement, string>(
    'MedicationStatement.medicationCodeableConcept.select(coding.display | text).first()',
);

export function getResourceName(resource: FhirResource): string | undefined {
    switch (resource.resourceType) {
        case 'AllergyIntolerance':
            return getAllergyName(resource);
        case 'Immunization':
            return getImmunizationName(resource);
        case 'Condition':
            return getConditionName(resource);
        case 'MedicationStatement':
            return getMedicationName(resource);
        default:
            return undefined;
    }
}
