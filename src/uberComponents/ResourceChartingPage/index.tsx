import { Resource } from 'fhir/r4b';

import { WithId } from '@beda.software/fhir-react';

import { PageChartingContainer } from 'src/components/Charting/ChartingContainer';
import { RenderBundleResourceContext } from 'src/components/RenderBundleResourceContext';
import { SharedReloadProvider, useSharedReload } from 'src/contexts/shared-reload';

import { ChartingAction } from './ChartingAction';
import { ChartingItems } from './ChartingItems';
import { ChartingSummary } from './ChartingSummary';
import { S } from './styles';
import { ResourceChartingPageProps } from './types';
import { PageTabs, PageTabsContent, TabContext } from '../ResourceDetailPage';

export { ChartingDetail } from './ChartingSummary';
export type { ChartingItem, ClinicalContextItem, ResourceChartingPageProps } from './types';

export function ResourceChartingPage<R extends Resource>(props: ResourceChartingPageProps<R>) {
    return (
        <RenderBundleResourceContext<R> {...props}>
            {(context) => (
                <SharedReloadProvider>
                    <ResourceChartingPageContent<R> {...props} pageContext={context} />
                </SharedReloadProvider>
            )}
        </RenderBundleResourceContext>
    );
}

interface ResourceChartingPageContentProps<R extends Resource> extends ResourceChartingPageProps<R> {
    pageContext: TabContext<WithId<R>>;
}

function ResourceChartingPageContent<R extends Resource>(props: ResourceChartingPageContentProps<R>) {
    const {
        pageContext,
        getTitle,
        getRecordActions,
        clinicalContextItems = [],
        getChartingItems,
        getFooterActions,
        tabs,
        maxWidth,
    } = props;

    const reload = useSharedReload(pageContext.reload);
    const context = { ...pageContext, reload };

    const title = getTitle(context);
    const summaryProps = {
        items: clinicalContextItems,
        actions: getRecordActions?.(context, { reload }) ?? [],
        reload,
    };
    const footerActions = getFooterActions?.(context) ?? [];

    return (
        <PageChartingContainer
            layoutVariant="with-tabs"
            maxWidth={maxWidth}
            titleVisibility="collapsed"
            title={title}
            titleRightElement={<ChartingSummary {...summaryProps} direction="row" />}
            headerContent={<PageTabs tabs={tabs} />}
            chartingContent={
                <S.Panel>
                    <S.PanelTitle level={3}>{title}</S.PanelTitle>
                    <ChartingSummary {...summaryProps} direction="column" />
                    <S.PanelItems>
                        <ChartingItems items={getChartingItems?.(context) ?? []} />
                    </S.PanelItems>
                    {footerActions.length ? (
                        <S.PanelFooter>
                            {footerActions.map((action, index) => (
                                <ChartingAction
                                    key={index}
                                    action={action}
                                    reload={reload}
                                    buttonProps={{ type: 'primary', ghost: index > 0, block: true }}
                                />
                            ))}
                        </S.PanelFooter>
                    ) : null}
                </S.Panel>
            }
        >
            <PageTabsContent tabs={tabs} context={context} />
        </PageChartingContainer>
    );
}
