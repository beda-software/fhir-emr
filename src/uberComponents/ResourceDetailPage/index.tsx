import { Badge } from 'antd';
import { Resource } from 'fhir/r4b';
import _ from 'lodash';
import React from 'react';
import { Route, Routes, Link, useNavigate, useParams } from 'react-router-dom';

import { WithId } from '@beda.software/fhir-react';

import { PageContainer } from 'src/components';
import { RenderBundleResourceContext } from 'src/components/RenderBundleResourceContext';
import { Tabs } from 'src/components/Tabs';

import { usePageTabs } from './hooks';
import { S } from './styles';
import { DetailPageProps, PageTabsProps, Tab, TabContext } from './types';
export type { Tab, TabContext } from './types';
export { useCloseTab } from './hooks';

export function PageTabs<R extends Resource, Extra = unknown>({ tabs }: PageTabsProps<R, Extra>) {
    const navigate = useNavigate();
    const { visibleTabs, activePath, closeTab } = usePageTabs<R, Extra>(tabs);

    return (
        <Tabs
            type={tabs.some(({ closable }) => closable) ? 'editable-card' : 'card'}
            hideAdd
            boxShadow={false}
            activeKey={activePath}
            items={visibleTabs.map(({ tab, path, params }) => ({
                key: path,
                closable: Boolean(tab.closable),
                label: (
                    <S.TabLabel>
                        {/* The link navigates itself, `onTabClick` would add a second history entry */}
                        <Link to={path} onClick={(event) => event.stopPropagation()}>
                            {tab.getLabel?.(params) ?? tab.label}
                        </Link>
                        <Badge count={tab.count} size="small" />
                    </S.TabLabel>
                ),
            }))}
            onTabClick={(path) => navigate(path)}
            onEdit={(path, action) => {
                if (action === 'remove' && typeof path === 'string') {
                    closeTab(path);
                }
            }}
        />
    );
}

/* Remounts the content when the route params change, so tabs of one route do not share state */
function TabContent({ children }: { children: JSX.Element }) {
    const params = _.omit(useParams(), '*');

    return <React.Fragment key={JSON.stringify(params)}>{children}</React.Fragment>;
}

interface PageTabsContentProps<R extends Resource> {
    tabs: Array<Tab<WithId<R>>>;
    context: TabContext<WithId<R>>;
}

export function PageTabsContent<R extends Resource>({ tabs, context }: PageTabsContentProps<R>) {
    return (
        <Routes>
            {tabs.map(({ path, component }) => (
                <React.Fragment key={path}>
                    <Route path={'/' + path} element={<TabContent key={path}>{component(context)}</TabContent>} />
                    <Route
                        path={'/' + path + '/*'}
                        element={<TabContent key={path}>{component(context)}</TabContent>}
                    />
                </React.Fragment>
            ))}
        </Routes>
    );
}

export function ResourceDetailPage<R extends Resource>(props: DetailPageProps<R>) {
    const { getTitle, getTitleLeftElement, getTitleRightElement, tabs, maxWidth } = props;

    return (
        <RenderBundleResourceContext<R> {...props}>
            {(context) => (
                <PageContainer
                    title={getTitle(context)}
                    titleLeftElement={getTitleLeftElement ? getTitleLeftElement(context) : undefined}
                    titleRightElement={getTitleRightElement ? getTitleRightElement(context) : undefined}
                    layoutVariant="with-tabs"
                    headerContent={<PageTabs tabs={tabs} />}
                    maxWidth={maxWidth}
                >
                    <PageTabsContent tabs={tabs} context={context} />
                </PageContainer>
            )}
        </RenderBundleResourceContext>
    );
}
