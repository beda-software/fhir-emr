import { CalendarOutlined, MailOutlined, PhoneOutlined, PlusOutlined, UserOutlined } from '@ant-design/icons';
import { t, Trans } from '@lingui/macro';
import {
    AllergyIntolerance,
    Bundle,
    Condition,
    Encounter,
    Immunization,
    MedicationStatement,
    Patient,
    Procedure,
    Provenance,
    Resource,
} from 'fhir/r4b';
import _ from 'lodash';

import { WithId } from '@beda.software/fhir-react';

import { SearchBarColumnType } from 'src/components/SearchBar/types';
import { ChartingDetail, navigationAction, questionnaireAction, ResourceChartingPage } from 'src/uberComponents';
import { Tab } from 'src/uberComponents/ResourceDetailPage';
import { ResourceListPageContent } from 'src/uberComponents/ResourceListPageContent';
import {
    compileAsFirst,
    formatHumanDate,
    formatPeriodDateTime,
    getPersonAge,
    getResourceClinicalContext,
} from 'src/utils';

import { PatientReloadProvider } from './Dashboard/contexts';
import { getPatientChartingItems } from './newChartingItems';
import { PatientDocumentTab, PatientDocumentTabLabel } from './PatientDocumentTab';
import { PatientOverview } from './PatientOverviewDynamic';
import { EncounterDetails } from '../EncounterDetails';
import {
    prepareAllergies,
    prepareConditions,
    prepareImmunizations,
    prepareMedications,
    prepareProcedures,
} from './PatientOverviewDynamic/components/StandardCard/prepare';
import { OverviewCard } from './PatientOverviewDynamic/components/StandardCard/types';

const getName = compileAsFirst<Patient, string>("Patient.name.given.first() + ' ' + Patient.name.family");
const getPhone = compileAsFirst<Patient, string>("Patient.telecom.where(system='phone').value.first()");
const getEmail = compileAsFirst<Patient, string>("Patient.telecom.where(system='email').value.first()");

function PatientEncounter({ patient }: { patient: Patient }) {
    return (
        <ResourceListPageContent<Encounter>
            resourceType="Encounter"
            searchParams={{ patient: patient.id! }}
            maxWidth="100%"
            getTableColumns={() => [
                {
                    title: 'Practitioner',
                    dataIndex: 'practitioner',
                    key: 'practitioner',
                    render: (_text: any, { resource }) => resource.participant?.[0]?.individual?.display,
                },
                {
                    title: 'Status',
                    dataIndex: 'status',
                    key: 'status',
                    render: (_text: any, { resource }) => {
                        return resource.status;
                    },
                },
                {
                    title: 'Date',
                    dataIndex: 'date',
                    key: 'date',
                    width: 250,
                    render: (_text: any, { resource }) => formatPeriodDateTime(resource.period),
                },
            ]}
            getFilters={() => [
                {
                    id: 'name',
                    searchParam: '_ilike',
                    type: SearchBarColumnType.STRING,
                    placeholder: t`Find encounter`,
                    placement: ['search-bar', 'table'],
                },
                {
                    id: 'status',
                    searchParam: 'status',
                    type: SearchBarColumnType.CHOICE,
                    placeholder: t`Choose status`,
                    options: [
                        {
                            value: {
                                Coding: {
                                    code: 'in-progress',
                                    display: 'In progress',
                                },
                            },
                        },
                        {
                            value: {
                                Coding: {
                                    code: 'finished',
                                    display: 'Finished',
                                },
                            },
                        },
                    ],
                    placement: ['table', 'search-bar'],
                },
            ]}
            getRecordActions={(record) => [
                navigationAction('Open', `/patients2/${patient.id}/encounter/${record.resource.id}`),
            ]}
            getHeaderActions={() => [
                questionnaireAction(<Trans>Create encounter</Trans>, 'encounter-create', { icon: <PlusOutlined /> }),
            ]}
            getBatchActions={() => [questionnaireAction(<Trans>Finish encounters</Trans>, '')]}
            getReportColumns={(bundle) => [
                {
                    title: t`Number of Encounters`,
                    value: bundle.total,
                },
            ]}
        />
    );
}

/* Full list behind a charting item, with the columns of the same overview card */
function PatientResourceList<R extends Resource>(props: {
    patient: Patient;
    resourceType: R['resourceType'];
    sort: string;
    prepare: (resources: R[], bundle: Bundle<R | Provenance>) => OverviewCard<R>;
}) {
    const { patient, resourceType, sort, prepare } = props;

    return (
        <ResourceListPageContent<R>
            resourceType={resourceType}
            searchParams={{ patient: patient.id!, _sort: sort, _revinclude: ['Provenance:target'] }}
            maxWidth="100%"
            getTableColumns={() =>
                prepare([], { resourceType: 'Bundle', type: 'searchset' }).columns.map(({ key, title, width }) => ({
                    key,
                    title,
                    width,
                    render: (_text: unknown, { resource, bundle }) =>
                        prepare([resource], bundle as Bundle<R | Provenance>)
                            .columns.find((column) => column.key === key)
                            ?.render(resource),
                }))
            }
        />
    );
}

/* Paths under `resources` match the "See all" links of the overview cards */
function getTabs(): Array<Tab<WithId<Patient>>> {
    return [
        {
            path: '',
            label: t`Overview`,
            component: ({ resource, reload }) => (
                <PatientReloadProvider reload={reload}>
                    <PatientOverview patient={resource} />
                </PatientReloadProvider>
            ),
        },
        {
            path: 'encounter',
            label: t`Encounters`,
            component: ({ resource }) => <PatientEncounter patient={resource} />,
        },
        {
            path: 'encounter/:encounterId',
            label: t`Encounter`,
            closable: true,
            component: ({ resource }) => <EncounterDetails patient={resource} hideControls />,
        },
        {
            path: 'resources/allergies',
            label: t`Allergies`,
            closable: true,
            component: ({ resource }) => (
                <PatientResourceList<AllergyIntolerance>
                    patient={resource}
                    resourceType="AllergyIntolerance"
                    sort="-date"
                    prepare={prepareAllergies}
                />
            ),
        },
        {
            path: 'resources/immunization',
            label: t`Immunization`,
            closable: true,
            component: ({ resource }) => (
                <PatientResourceList<Immunization>
                    patient={resource}
                    resourceType="Immunization"
                    sort="-date"
                    prepare={prepareImmunizations}
                />
            ),
        },
        {
            path: 'resources/conditions',
            label: t`Conditions`,
            closable: true,
            component: ({ resource }) => (
                <PatientResourceList<Condition>
                    patient={resource}
                    resourceType="Condition"
                    sort="-recorded-date"
                    prepare={prepareConditions}
                />
            ),
        },
        {
            path: 'resources/active-medications',
            label: t`Medications`,
            closable: true,
            component: ({ resource }) => (
                <PatientResourceList<MedicationStatement>
                    patient={resource}
                    resourceType="MedicationStatement"
                    sort="-effective"
                    prepare={prepareMedications}
                />
            ),
        },
        {
            path: 'resources/procedures',
            label: t`Procedures`,
            closable: true,
            component: ({ resource }) => (
                <PatientResourceList<Procedure>
                    patient={resource}
                    resourceType="Procedure"
                    sort="-date"
                    prepare={prepareProcedures}
                />
            ),
        },
        {
            path: 'documents/:qrId',
            label: t`Document`,
            getLabel: ({ qrId }) => <PatientDocumentTabLabel qrId={qrId!} />,
            closable: true,
            component: ({ resource, reload }) => <PatientDocumentTab patient={resource} reload={reload} />,
        },
    ];
}

function renderPatientDetails(patient: Patient) {
    return (
        <>
            <ChartingDetail icon={<CalendarOutlined />}>
                {patient.birthDate
                    ? `${formatHumanDate(patient.birthDate)} • ${getPersonAge(patient.birthDate)}`
                    : undefined}
            </ChartingDetail>
            <ChartingDetail icon={<UserOutlined />}>{_.upperFirst(patient.gender)}</ChartingDetail>
            <ChartingDetail icon={<PhoneOutlined />}>{getPhone(patient)}</ChartingDetail>
            <ChartingDetail icon={<MailOutlined />}>{getEmail(patient)}</ChartingDetail>
        </>
    );
}

export function NewPatientDetails() {
    return (
        <ResourceChartingPage<Patient>
            resourceType="Patient"
            getSearchParams={({ id }) => ({ _id: id })}
            getTitle={({ resource, bundle }) => getName(resource, { bundle })!}
            getClinicalContext={({ resource }) => [
                ...getResourceClinicalContext('Patient', resource),
                // Forms that read %Encounter fail to populate when it is missing from the context
                ...getResourceClinicalContext('Encounter', { resourceType: 'Encounter' }),
            ]}
            getRecordActions={() => [questionnaireAction(t`Update`, 'patient-edit')]}
            clinicalContextItems={[{ name: 'Patient', render: renderPatientDetails }]}
            getChartingItems={({ resource }) => getPatientChartingItems(resource)}
            getFooterActions={() => [
                questionnaireAction(t`Create encounter`, 'encounter-create', { icon: <PlusOutlined /> }),
            ]}
            tabs={getTabs()}
            maxWidth="100%"
        />
    );
}
