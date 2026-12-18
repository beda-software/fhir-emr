import { Condition, FhirResource, Observation, Patient, Provenance, QuestionnaireResponse } from 'fhir/r4b';
import { beforeEach, describe, expect, test } from 'vitest';

import { User } from '@beda.software/aidbox-types';
import { ensure, extractBundleResources, getReference, WithId, withRootAccess } from '@beda.software/fhir-react';
import { isFailure } from '@beda.software/remote-data';

import { deleteDocument, getCreatedReferences } from 'src/services/document';
import { axiosInstance, getFHIRResource, getFHIRResources } from 'src/services/fhir';
import { createPatient, ensureSave } from 'src/setupTests';
import { sharedAuthorizedOrganization, sharedAuthorizedUser } from 'src/sharedState';
import { Role } from 'src/utils/role';

async function reload<R extends FhirResource>({ resourceType, id }: WithId<R>) {
    return ensure(await getFHIRResource<R>({ reference: `${resourceType}/${id}` }));
}

async function saveDocument(patient: Patient) {
    return (await ensureSave<QuestionnaireResponse>({
        resourceType: 'QuestionnaireResponse',
        status: 'in-progress',
        subject: getReference(patient),
    })) as WithId<QuestionnaireResponse>;
}

async function saveProvenance(qr: WithId<QuestionnaireResponse>, code: string, targets: string[]) {
    return await ensureSave<Provenance>({
        resourceType: 'Provenance',
        target: targets.map((reference) => ({ reference })),
        recorded: '2026-01-01T00:00:00Z',
        agent: [{ who: { display: 'Test' } }],
        activity: { coding: [{ code, system: 'http://terminology.hl7.org/CodeSystem/v3-DataOperation' }] },
        entity: [
            {
                role: 'source',
                what: { reference: `QuestionnaireResponse/${qr.id}/_history/${qr.meta!.versionId}` },
            },
        ],
    });
}

describe('deleteDocument', () => {
    beforeEach(() => {
        sharedAuthorizedUser.setSharedState({
            resourceType: 'User',
            id: 'admin',
            role: [{ name: Role.Admin }],
        } as User);
        sharedAuthorizedOrganization.setSharedState({ resourceType: 'Organization', id: 'beda-emr', name: 'Beda EMR' });
    });

    test('removes a draft that was never submitted', async () => {
        await withRootAccess(axiosInstance, async () => {
            const qr = await saveDocument(await createPatient());

            ensure(await deleteDocument(qr.id));

            const response = await getFHIRResource({ reference: `QuestionnaireResponse/${qr.id}` });
            expect(isFailure(response)).toBeTruthy();
        });
    });

    test('marks a submitted document and the resources it created as entered in error', async () => {
        await withRootAccess(axiosInstance, async () => {
            const patient = await createPatient();
            const qr = await saveDocument(patient);
            const condition = (await ensureSave<Condition>({
                resourceType: 'Condition',
                subject: getReference(patient),
                clinicalStatus: {
                    coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'resolved' }],
                },
                abatementDateTime: '2026-01-01',
            })) as WithId<Condition>;
            const [created, updatedOnly] = (await Promise.all(
                ['created', 'updated only'].map((text) =>
                    ensureSave<Observation>({
                        resourceType: 'Observation',
                        status: 'final',
                        subject: getReference(patient),
                        code: { text },
                    }),
                ),
            )) as WithId<Observation>[];

            await saveProvenance(qr, 'CREATE', [
                `Condition/${condition.id}`,
                `Observation/${created!.id}`,
                `Patient/${patient.id}`,
            ]);
            await saveProvenance(qr, 'UPDATE', [`Condition/${condition.id}`, `Observation/${updatedOnly!.id}`]);

            ensure(await deleteDocument(qr.id));

            expect((await reload(qr)).status).toBe('entered-in-error');
            expect((await reload(created!)).status).toBe('entered-in-error');
            expect((await reload(updatedOnly!)).status).toBe('final');

            const deletedCondition = await reload(condition);
            expect(deletedCondition.verificationStatus?.coding?.[0]?.code).toBe('entered-in-error');
            expect(deletedCondition).not.toHaveProperty('clinicalStatus');
            expect(deletedCondition).not.toHaveProperty('abatementDateTime');

            const provenances = extractBundleResources(
                ensure(await getFHIRResources<Provenance>('Provenance', { target: `Condition/${condition.id}` })),
            ).Provenance;
            const deletion = provenances.find(({ activity }) => activity?.coding?.[0]?.code === 'DELETE');
            expect(deletion?.target.map(({ reference }) => reference).sort()).toEqual(
                [`Condition/${condition.id}`, `Observation/${created!.id}`, `QuestionnaireResponse/${qr.id}`].sort(),
            );
            expect(deletion?.agent[0]?.who.display).toBe('Beda EMR');
            expect(deletion?.entity?.[0]?.what.reference).toBe(
                `QuestionnaireResponse/${qr.id}/_history/${qr.meta!.versionId}`,
            );
        });
    });
});

test('getCreatedReferences supports FHIR and Aidbox references', () => {
    const aidboxTarget = { resourceType: 'Condition', id: 'c1' } as Provenance['target'][number];

    expect(
        getCreatedReferences([
            { target: [aidboxTarget, { reference: 'Observation/o1/_history/2' }] },
            { target: [{ reference: 'Condition/c1' }] },
        ]),
    ).toEqual(['Condition/c1', 'Observation/o1']);
});
