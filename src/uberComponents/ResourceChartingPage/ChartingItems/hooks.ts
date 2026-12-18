import { Bundle, Resource } from 'fhir/r4b';

import { useService, WithId } from '@beda.software/fhir-react';
import { mapSuccess } from '@beda.software/remote-data';

import { useSharedReload } from 'src/contexts/shared-reload';
import { getFHIRResources } from 'src/services/fhir';

import { extractPrimaryResourcesFactory } from '../../ResourceListPage/hooks';
import { RecordType } from '../../ResourceListPage/types';
import { ChartingItem } from '../types';

export function useChartingItem<R extends Resource>(item: ChartingItem<R>) {
    const { resourceType, searchParams = {}, extractPrimaryResources } = item;

    const [response, { softReloadAsync }] = useService(
        () => getFHIRResources<R>(resourceType, searchParams),
        [resourceType, JSON.stringify(searchParams)],
    );

    const reload = useSharedReload(() => void softReloadAsync());

    const recordsResponse = mapSuccess(response, (data) => {
        const bundle = data as Bundle;
        const resources = (extractPrimaryResources ?? extractPrimaryResourcesFactory<R>(resourceType))(bundle);

        return resources.map((resource): RecordType<WithId<R>> => ({ resource: resource as WithId<R>, bundle }));
    });

    return { recordsResponse, reload };
}
