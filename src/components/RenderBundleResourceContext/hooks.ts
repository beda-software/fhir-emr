import { t } from '@lingui/macro';
import { notification } from 'antd';
import { Bundle, Resource } from 'fhir/r4b';
import { useCallback } from 'react';

import { formatError, useService, WithId } from '@beda.software/fhir-react';
import { isFailure, isSuccess } from '@beda.software/remote-data';

import { BundleResourceLoaderProps } from 'src/components/RenderBundleResourceContext';
import { getFHIRResources } from 'src/services/fhir';
import { compileAsFirst } from 'src/utils';

export function useBundleResourceLoader<R extends Resource>(props: BundleResourceLoaderProps<R>) {
    const { resourceType, searchParams } = props;

    const [response, { set }] = useService(() => getFHIRResources(resourceType, searchParams));

    // The response is replaced only on success, so the content stays mounted and keeps its state
    const refresh = useCallback(async () => {
        const reloadResponse = await getFHIRResources(resourceType, searchParams);

        if (isSuccess(reloadResponse)) {
            set(reloadResponse.data);
        } else if (isFailure(reloadResponse)) {
            notification.error({
                message: t`Unable to refresh ${resourceType}`,
                description: formatError(reloadResponse.error),
            });
        }
    }, [resourceType, JSON.stringify(searchParams), set]);

    const reload = useCallback(() => {
        void refresh();
    }, [refresh]);

    const extractPrimaryResourceDefault = compileAsFirst<Bundle<WithId<R>>, WithId<R>>(
        'Bundle.entry.resource.where(resourceType=%resourceType).first()',
    );

    return { response, reload, extractPrimaryResourceDefault };
}
