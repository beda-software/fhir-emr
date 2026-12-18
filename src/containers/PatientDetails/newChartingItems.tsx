import { t } from '@lingui/macro';
import { AllergyIntolerance, Condition, Immunization, MedicationStatement, Patient, Resource } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

import { Text } from 'src/components/Typography';
import { ChartingItem, questionnaireAction } from 'src/uberComponents';
import { compileAsFirst } from 'src/utils';

const getAllergyName = compileAsFirst<AllergyIntolerance, string>(
    'AllergyIntolerance.code.select(coding.display | text).first()',
);
const getAllergyYear = compileAsFirst<AllergyIntolerance, string>(
    'AllergyIntolerance.recordedDate.toString().substring(0, 4)',
);
const getImmunizationName = compileAsFirst<Immunization, string>(
    'Immunization.vaccineCode.select(coding.display | text).first()',
);
const getImmunizationYear = compileAsFirst<Immunization, string>(
    'Immunization.occurrenceDateTime.toString().substring(0, 4)',
);
const getConditionName = compileAsFirst<Condition, string>('Condition.code.select(text | coding.display).first()');
const getConditionYear = compileAsFirst<Condition, string>('Condition.recordedDate.toString().substring(0, 4)');
const getMedicationName = compileAsFirst<MedicationStatement, string>(
    'MedicationStatement.medicationCodeableConcept.select(coding.display | text).first()',
);
const getMedicationYear = compileAsFirst<MedicationStatement, string>(
    'MedicationStatement.effectivePeriod.start.toString().substring(0, 4)',
);

function DatedItem({ year, name }: { year?: string; name?: string }) {
    return (
        <>
            {year ? <Text strong>{year} </Text> : null}
            <Text>{name ?? t`Unnamed`}</Text>
        </>
    );
}

function getSearchParams(patient: WithId<Resource>, sort: string) {
    return { patient: patient.id, _sort: sort, _count: 5 };
}

export function getPatientChartingItems(patient: WithId<Patient>): ChartingItem[] {
    const allergies: ChartingItem<AllergyIntolerance> = {
        key: 'allergies',
        title: t`Allergies`,
        resourceType: 'AllergyIntolerance',
        searchParams: getSearchParams(patient, '-date'),
        renderItem: ({ resource }) => <DatedItem year={getAllergyYear(resource)} name={getAllergyName(resource)} />,
        getHeaderActions: () => [
            questionnaireAction(t`Add`, 'allergies', { extra: { modalProps: { title: t`Add allergy` } } }),
        ],
        defaultOpen: true,
        to: 'allergies',
    };
    const immunizations: ChartingItem<Immunization> = {
        key: 'immunization',
        title: t`Immunizations`,
        resourceType: 'Immunization',
        searchParams: getSearchParams(patient, '-date'),
        renderItem: ({ resource }) => (
            <DatedItem year={getImmunizationYear(resource)} name={getImmunizationName(resource)} />
        ),
        getHeaderActions: () => [
            questionnaireAction(t`Add`, 'immunization', { extra: { modalProps: { title: t`Add immunization` } } }),
        ],
        to: 'immunization',
    };
    const conditions: ChartingItem<Condition> = {
        key: 'conditions',
        title: t`Conditions`,
        resourceType: 'Condition',
        searchParams: getSearchParams(patient, '-recorded-date'),
        renderItem: ({ resource }) => <DatedItem year={getConditionYear(resource)} name={getConditionName(resource)} />,
        to: 'conditions',
    };
    const medications: ChartingItem<MedicationStatement> = {
        key: 'medications',
        title: t`Medications`,
        resourceType: 'MedicationStatement',
        searchParams: getSearchParams(patient, '-effective'),
        renderItem: ({ resource }) => (
            <DatedItem year={getMedicationYear(resource)} name={getMedicationName(resource)} />
        ),
        getHeaderActions: () => [
            questionnaireAction(t`Add`, 'medication', { extra: { modalProps: { title: t`Add medication` } } }),
        ],
        to: 'medications',
    };

    return [allergies, immunizations, conditions, medications];
}
