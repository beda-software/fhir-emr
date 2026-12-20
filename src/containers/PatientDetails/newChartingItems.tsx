import { t } from '@lingui/macro';
import {
    AllergyIntolerance,
    Bundle,
    Condition,
    FhirResource,
    Immunization,
    MedicationStatement,
    Patient,
    Provenance,
    Resource,
} from 'fhir/r4b';

import { extractBundleResources, getReference, WithId } from '@beda.software/fhir-react';

import { LinkToEdit } from 'src/components/LinkToEdit';
import { Text } from 'src/components/Typography';
import { ChartingItem, questionnaireAction } from 'src/uberComponents';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';
import { compileAsFirst } from 'src/utils';

import { getResourceName } from './resourceName';

const getAllergyYear = compileAsFirst<AllergyIntolerance, string>(
    'AllergyIntolerance.recordedDate.toString().substring(0, 4)',
);
const getImmunizationYear = compileAsFirst<Immunization, string>(
    'Immunization.occurrenceDateTime.toString().substring(0, 4)',
);
const getConditionYear = compileAsFirst<Condition, string>('Condition.recordedDate.toString().substring(0, 4)');
const getMedicationYear = compileAsFirst<MedicationStatement, string>(
    'MedicationStatement.effectivePeriod.start.toString().substring(0, 4)',
);

function DatedItem({ year, record }: { year?: string; record: RecordType<WithId<FhirResource>> }) {
    const { resource, bundle } = record;

    return (
        <>
            {year ? <Text strong>{year} </Text> : null}
            <LinkToEdit
                name={getResourceName(resource) ?? t`Unnamed`}
                resource={resource}
                provenanceList={extractBundleResources(bundle as Bundle<Provenance>).Provenance}
            />
        </>
    );
}

function getSearchParams(patient: WithId<Resource>, sort: string) {
    return { patient: patient.id, _sort: sort, _count: 5, _revinclude: ['Provenance:target'] };
}

function addAction(patient: WithId<Patient>, questionnaireId: string, title: string) {
    return questionnaireAction(t`Add`, questionnaireId, {
        extra: {
            modalProps: { title },
            qrfProps: {
                // The document page finds the saved form by its subject
                initialQuestionnaireResponse: { questionnaire: questionnaireId, subject: getReference(patient) },
            },
        },
    });
}

export function getPatientChartingItems(patient: WithId<Patient>): ChartingItem[] {
    const allergies: ChartingItem<AllergyIntolerance> = {
        key: 'allergies',
        title: t`Allergies`,
        resourceType: 'AllergyIntolerance',
        searchParams: getSearchParams(patient, '-date'),
        renderItem: (record) => <DatedItem year={getAllergyYear(record.resource)} record={record} />,
        getHeaderActions: () => [addAction(patient, 'allergies', t`Add allergy`)],
        defaultOpen: true,
        to: 'resources/allergies',
    };
    const immunizations: ChartingItem<Immunization> = {
        key: 'immunization',
        title: t`Immunizations`,
        resourceType: 'Immunization',
        searchParams: getSearchParams(patient, '-date'),
        renderItem: (record) => <DatedItem year={getImmunizationYear(record.resource)} record={record} />,
        getHeaderActions: () => [addAction(patient, 'immunization', t`Add immunization`)],
        to: 'resources/immunization',
    };
    const conditions: ChartingItem<Condition> = {
        key: 'conditions',
        title: t`Conditions`,
        resourceType: 'Condition',
        searchParams: getSearchParams(patient, '-recorded-date'),
        renderItem: (record) => <DatedItem year={getConditionYear(record.resource)} record={record} />,
        to: 'resources/conditions',
    };
    const medications: ChartingItem<MedicationStatement> = {
        key: 'medications',
        title: t`Medications`,
        resourceType: 'MedicationStatement',
        searchParams: getSearchParams(patient, '-effective'),
        renderItem: (record) => <DatedItem year={getMedicationYear(record.resource)} record={record} />,
        getHeaderActions: () => [addAction(patient, 'medication', t`Add medication`)],
        to: 'resources/active-medications',
    };

    return [allergies, immunizations, conditions, medications];
}
