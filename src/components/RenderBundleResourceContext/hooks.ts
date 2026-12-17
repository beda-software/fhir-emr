import { Bundle, Resource } from 'fhir/r4b';
import { useCallback } from 'react';

import { useService, WithId } from '@beda.software/fhir-react';

import { BundleResourceLoaderProps } from 'src/components/RenderBundleResourceContext';
import { getFHIRResources } from 'src/services/fhir';
import { compileAsFirst } from 'src/utils';

export function useBundleResourceLoader<R extends Resource>(props: BundleResourceLoaderProps<R>) {
    const { resourceType, searchParams } = props;

    const [response, { softReloadAsync }] = useService(() => getFHIRResources(resourceType, searchParams));

    // Soft, so the content stays mounted and keeps its state
    const reload = useCallback(() => {
        void softReloadAsync();
    }, [softReloadAsync]);

    const extractPrimaryResourceDefault = compileAsFirst<Bundle<WithId<R>>, WithId<R>>(
        'Bundle.entry.resource.where(resourceType=%resourceType).first()',
    );

    return { response, reload, extractPrimaryResourceDefault };
}
