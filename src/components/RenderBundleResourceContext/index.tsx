import { t } from '@lingui/macro';
import { Typography } from 'antd';
import { Bundle, ParametersParameter, Resource } from 'fhir/r4b';

import { ClinicalContext } from '@beda.software/fhir-questionnaire';
import { RenderRemoteData, SearchParams, WithId } from '@beda.software/fhir-react';

import { DetailPageProps, TabContext } from 'src/uberComponents/ResourceDetailPage/types';
import { RecordType } from 'src/uberComponents/ResourceListPage/types';

import { useBundleResourceLoader, useRenderBundleResourceContext, useStableClinicalContext } from './hooks';

export type BundleRecordContext<R extends Resource> = TabContext<WithId<R>>;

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
    const { loaderProps, loaderKey } = useRenderBundleResourceContext<R>(props);

    return <BundleResourceLoader<R> key={loaderKey} {...loaderProps} />;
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
    const clinicalContextParams = useStableClinicalContext(context, getClinicalContext);

    return <ClinicalContext context={clinicalContextParams}>{children(context)}</ClinicalContext>;
}
