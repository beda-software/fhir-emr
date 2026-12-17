import { t } from '@lingui/macro';
import { Typography } from 'antd';
import { Bundle, ParametersParameter, Resource } from 'fhir/r4b';
import { useMemo } from 'react';
import { useParams } from 'react-router-dom';

import { ClinicalContext } from '@beda.software/fhir-questionnaire';
import { RenderRemoteData, SearchParams, WithId } from '@beda.software/fhir-react';

import { DetailPageProps } from 'src/uberComponents/ResourceDetailPage/types';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';
import { getRecordClinicalContextDefault } from 'src/uberComponents/ResourceListPage/utils';

import { useBundleResourceLoader } from './hooks';

export type BundleRecordContext<R extends Resource> = RecordType<WithId<R>> & {
    reload: () => void;
};

export interface RenderBundleResourceContextProps<R extends Resource>
    extends Pick<
        DetailPageProps<R>,
        'resourceType' | 'extractPrimaryResource' | 'getClinicalContext' | 'getSearchParams'
    > {
    children: (context: BundleRecordContext<R>) => JSX.Element;
}

export interface BundleResourceLoaderProps<R extends Resource>
    extends Omit<RenderBundleResourceContextProps<R>, 'getSearchParams'> {
    searchParams: SearchParams;
}

export function RenderBundleResourceContext<R extends Resource>(props: RenderBundleResourceContextProps<R>) {
    const { getSearchParams, ...rest } = props;
    const params = useParams();
    const searchParams = getSearchParams(params);

    // Another resource means a new instance: no stale data on screen, and late responses are dropped
    return (
        <BundleResourceLoader<R>
            key={JSON.stringify([rest.resourceType, searchParams])}
            {...rest}
            searchParams={searchParams}
        />
    );
}

function BundleResourceLoader<R extends Resource>(props: BundleResourceLoaderProps<R>) {
    const { resourceType, extractPrimaryResource, getClinicalContext, children } = props;

    const { response, reload, extractPrimaryResourceDefault } = useBundleResourceLoader<R>(props);

    return (
        <RenderRemoteData remoteData={response}>
            {(bundle) => {
                let resource: WithId<R> | undefined = undefined;

                if (extractPrimaryResource) {
                    resource = extractPrimaryResource(bundle);
                } else {
                    resource = extractPrimaryResourceDefault(bundle, { resourceType });
                }

                if (typeof resource === 'undefined') {
                    return (
                        <Typography.Paragraph>{t`Unable to resolve Bundle context for ${resourceType}`}</Typography.Paragraph>
                    );
                }

                const context: BundleRecordContext<R> = {
                    resource,
                    bundle: bundle as Bundle,
                    reload,
                };

                return (
                    <RenderBundleResourceContextContent context={context} getClinicalContext={getClinicalContext}>
                        {children}
                    </RenderBundleResourceContextContent>
                );
            }}
        </RenderRemoteData>
    );
}

function RenderBundleResourceContextContent<R extends Resource>({
    context,
    getClinicalContext,
    children,
}: {
    context: BundleRecordContext<R>;
    getClinicalContext?: (context: RecordType<R>) => ParametersParameter[];
    children: (context: BundleRecordContext<R>) => JSX.Element;
}) {
    const currentParams = getClinicalContext ? getClinicalContext(context) : getRecordClinicalContextDefault(context);
    const currentParamsKey = JSON.stringify(currentParams);
    // Forms reload when the context changes, so it changes only with its content
    const clinicalContextParams = useMemo(() => currentParams, [currentParamsKey]);

    return <ClinicalContext context={clinicalContextParams}>{children(context)}</ClinicalContext>;
}
