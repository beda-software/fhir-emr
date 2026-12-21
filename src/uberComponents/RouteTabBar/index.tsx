import { Badge } from 'antd';
import { Resource } from 'fhir/r4b';
import React from 'react';
import { Link, Route, Routes } from 'react-router-dom';

import { WithId } from '@beda.software/fhir-react';

import { Tabs } from 'src/components/Tabs';

import { RouteTabsContext, TabPathContext } from './context';
import { useRouteTabBar, useRouteTabs, useRouteTabsContext, useTabContentKey } from './hooks';
import { S } from './styles';
import { RouteTab, RouteTabContentProps, RouteTabsProps } from './types';
export { useCloseTab } from './hooks';
export type { RouteTab, RouteTabContentProps, RouteTabParams, RouteTabsProps } from './types';

/**
 * Route-backed tabs like `PageTabs`, plus closable tabs. Render it under a route ending in `/*`,
 * with `RouteTabBar` and `RouteTabContent` anywhere inside.
 */
export function RouteTabs<R extends Resource>({ tabs, children }: RouteTabsProps<R>) {
    const value = useRouteTabs(tabs);

    return <RouteTabsContext.Provider value={value}>{children}</RouteTabsContext.Provider>;
}

export function RouteTabBar() {
    const { type, visibleTabs, activePath, getHref, onTabClick, onEdit } = useRouteTabBar();

    return (
        <Tabs
            type={type}
            hideAdd
            boxShadow={false}
            activeKey={activePath}
            items={visibleTabs.map(({ tab, resolvedPath, params }) => ({
                key: resolvedPath,
                closable: Boolean(tab.closable),
                label: (
                    <S.TabLabel>
                        {/* The link navigates itself, `onTabClick` would add a second history entry */}
                        <Link to={getHref(resolvedPath)} onClick={(event) => event.stopPropagation()}>
                            {tab.getLabel?.(params) ?? tab.label}
                        </Link>
                        <Badge count={tab.count} size="small" />
                    </S.TabLabel>
                ),
            }))}
            onTabClick={onTabClick}
            onEdit={onEdit}
        />
    );
}

function TabContent({ children }: { children: JSX.Element }) {
    const { activePath } = useRouteTabsContext();

    return (
        <TabPathContext.Provider key={useTabContentKey()} value={activePath}>
            {children}
        </TabPathContext.Provider>
    );
}

export function RouteTabContent<R extends Resource>({ context }: RouteTabContentProps<R>) {
    const { tabs } = useRouteTabsContext();

    return (
        <Routes>
            {(tabs as Array<RouteTab<WithId<R>>>).map(({ path, component }) => (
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
