import { t } from '@lingui/macro';
import { notification } from 'antd';
import { Bundle, ParametersParameter, Resource } from 'fhir/r4b';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useParams } from 'react-router-dom';

import { formatError, useService, WithId } from '@beda.software/fhir-react';
import { isFailure, isSuccess } from '@beda.software/remote-data';

import {
    BundleRecordContext,
    BundleResourceLoaderProps,
    RenderBundleResourceContextProps,
} from 'src/components/RenderBundleResourceContext';
import { getFHIRResources } from 'src/services/fhir';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';
import { getRecordClinicalContextDefault } from 'src/uberComponents/ResourceListPage/utils';
import { compileAsFirst } from 'src/utils';

export function useRenderBundleResourceContext<R extends Resource>(props: RenderBundleResourceContextProps<R>) {
    const { getSearchParams, ...loaderProps } = props;
    const params = useParams();
    const searchParams = getSearchParams(params);
    // Another resource means a new loader instance: no stale data on screen, and late responses are dropped
    const loaderKey = JSON.stringify([loaderProps.resourceType, searchParams]);

    return { loaderProps: { ...loaderProps, searchParams }, loaderKey };
}

export function useBundleResourceLoader<R extends Resource>(props: BundleResourceLoaderProps<R>) {
    const { resourceType, searchParams } = props;

    const [response, { set }] = useService(() => getFHIRResources(resourceType, searchParams));

    const latestRequestId = useRef(0);
    useEffect(
        () => () => {
            latestRequestId.current += 1;
        },
        [],
    );

    // The response is replaced only on success, so the content stays mounted and keeps its state
    const reload = useCallback(async () => {
        const requestId = ++latestRequestId.current;
        const reloadResponse = await getFHIRResources(resourceType, searchParams);

        if (requestId !== latestRequestId.current) {
            return;
        }

        if (isSuccess(reloadResponse)) {
            set(reloadResponse.data);
        } else if (isFailure(reloadResponse)) {
            notification.error({
                message: t`Unable to refresh ${resourceType}`,
                description: formatError(reloadResponse.error),
            });
        }
    }, [resourceType, JSON.stringify(searchParams), set]);

    const extractPrimaryResourceDefault = compileAsFirst<Bundle<WithId<R>>, WithId<R>>(
        'Bundle.entry.resource.where(resourceType=%resourceType).first()',
    );

    return { response, reload, extractPrimaryResourceDefault };
}

export function useStableClinicalContext<R extends Resource>(
    context: BundleRecordContext<R>,
    getClinicalContext?: (context: RecordType<R>) => ParametersParameter[],
) {
    const currentParams = getClinicalContext ? getClinicalContext(context) : getRecordClinicalContextDefault(context);
    const currentParamsKey = JSON.stringify(currentParams);

    // Keeps the context stable across reloads with equal content, so forms don't reload
    return useMemo(() => currentParams, [currentParamsKey]);
}
