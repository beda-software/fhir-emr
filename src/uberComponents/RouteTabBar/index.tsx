import { Badge } from 'antd';
import { Resource } from 'fhir/r4b';
import _ from 'lodash';
import React from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';

import { Tabs } from 'src/components/Tabs';

import { useRouteTabBar } from './hooks';
import { S } from './styles';
import { RouteTabBarProps, RouteTabContentProps } from './types';
export { useCloseTab } from './hooks';
export type { RouteTab, RouteTabBarProps, RouteTabContentProps } from './types';

/**
 * A page's tab bar backed by routes, like `PageTabs`, plus closable tabs.
 * Render it under a route ending in `/*`, with `RouteTabContent` for the content.
 */
export function RouteTabBar<R extends Resource, Extra = unknown>({ tabs }: RouteTabBarProps<R, Extra>) {
    const navigate = useNavigate();
    const { visibleTabs, activePath, closeTab } = useRouteTabBar<R, Extra>(tabs);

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

/** Renders the content of the active tab of a `RouteTabBar` */
export function RouteTabContent<R extends Resource, Extra = unknown>({
    tabs,
    context,
}: RouteTabContentProps<R, Extra>) {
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
