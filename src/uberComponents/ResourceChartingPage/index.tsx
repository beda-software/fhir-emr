import { Resource } from 'fhir/r4b';

import { PageChartingContainer } from 'src/components/Charting/ChartingContainer';
import { RenderBundleResourceContext } from 'src/components/RenderBundleResourceContext';

import { ChartingAction } from './ChartingAction';
import { ChartingItems } from './ChartingItems';
import { ChartingSummary } from './ChartingSummary';
import { S } from './styles';
import { ResourceChartingPageProps } from './types';
import { PageTabs, PageTabsContent } from '../ResourceDetailPage';

export { ChartingDetail } from './ChartingSummary';
export type { ChartingItem, ClinicalContextItem, ResourceChartingPageProps } from './types';

export function ResourceChartingPage<R extends Resource>(props: ResourceChartingPageProps<R>) {
    const {
        getTitle,
        getRecordActions,
        clinicalContextItems = [],
        getChartingItems,
        getFooterActions,
        tabs,
        maxWidth,
    } = props;

    return (
        <RenderBundleResourceContext<R> {...props}>
            {(context) => {
                const { reload } = context;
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
                                    <ChartingItems
                                        items={getChartingItems?.(context) ?? []}
                                        pageBundle={context.bundle}
                                    />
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
            }}
        </RenderBundleResourceContext>
    );
}
