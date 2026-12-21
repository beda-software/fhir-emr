import { Bundle, ParametersParameter, Provenance } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

// FPML mappings fail on undefined variables, so the context always has Provenance and ProvenanceBundle,
// empty ones when the document has no provenance yet
export function provenanceContext(provenances: WithId<Provenance>[]): ParametersParameter[] {
    const latestProvenance = [...provenances].sort((a, b) => b.recorded.localeCompare(a.recorded))[0];
    const provenanceBundle: Bundle<WithId<Provenance>> = {
        resourceType: 'Bundle',
        type: 'collection',
        entry: provenances.map((provenance) => ({ resource: provenance })),
    };

    return [
        { name: 'Provenance', resource: latestProvenance ?? ({ resourceType: 'Provenance' } as Provenance) },
        { name: 'ProvenanceBundle', resource: provenanceBundle },
    ];
}
