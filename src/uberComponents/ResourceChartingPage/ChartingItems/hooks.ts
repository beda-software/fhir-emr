import { Bundle, Resource } from 'fhir/r4b';
import { useCallback, useEffect, useRef } from 'react';

import { useService, WithId } from '@beda.software/fhir-react';
import { mapSuccess } from '@beda.software/remote-data';

import { getFHIRResources } from 'src/services/fhir';

import { extractPrimaryResourcesFactory } from '../../ResourceListPage/hooks';
import { RecordType } from '../../ResourceListPage/types';
import { ChartingItem } from '../types';

export function useChartingItem<R extends Resource>(item: ChartingItem<R>, pageBundle: Bundle) {
    const { resourceType, searchParams = {}, extractPrimaryResources } = item;

    const [response, { softReloadAsync }] = useService(
        () => getFHIRResources<R>(resourceType, searchParams),
        [resourceType, JSON.stringify(searchParams)],
    );

    const reload = useCallback(() => {
        void softReloadAsync();
    }, [softReloadAsync]);

    // A reload of the page gives a new bundle, the lists follow it
    const loadedWithBundle = useRef(pageBundle);
    useEffect(() => {
        if (loadedWithBundle.current !== pageBundle) {
            loadedWithBundle.current = pageBundle;
            reload();
        }
    }, [pageBundle, reload]);

    const recordsResponse = mapSuccess(response, (data) => {
        const bundle = data as Bundle;
        const resources = (extractPrimaryResources ?? extractPrimaryResourcesFactory<R>(resourceType))(bundle);

        return resources.map((resource): RecordType<WithId<R>> => ({ resource: resource as WithId<R>, bundle }));
    });

    return { recordsResponse, reload };
}
