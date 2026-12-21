import _ from 'lodash';
import { useContext, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AnyRouteTab, RouteTabsContext, RouteTabsContextValue, TabPathContext } from './context';
import { getBasePath, joinPath, matchTab, TabMatch } from './utils';

export function useRouteTabs(tabs: AnyRouteTab[]): RouteTabsContextValue {
    const { '*': relativePath = '' } = useParams();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const basePath = getBasePath(pathname, relativePath);
    const getHref = (path: string) => joinPath(basePath, path);

    const activeTab = matchTab(tabs, relativePath);
    const activePath = activeTab?.resolvedPath ?? '';

    const [openedPaths, setOpenedPaths] = useState<string[]>([]);
    if (activeTab?.tab.closable && !openedPaths.includes(activePath)) {
        setOpenedPaths([...openedPaths, activePath]);
    }

    const permanentTabs = tabs
        .filter(({ closable }) => !closable)
        .map((tab): TabMatch<AnyRouteTab> => ({ tab, resolvedPath: tab.path ?? '', params: {} }));
    const openedTabs = openedPaths.flatMap((path) => matchTab(tabs, path) ?? []);
    const visibleTabs = [...permanentTabs, ...openedTabs];

    const closeTab = (path: string) => {
        setOpenedPaths((paths) => paths.filter((openedPath) => openedPath !== path));

        if (path === activePath) {
            const index = visibleTabs.findIndex(({ resolvedPath }) => resolvedPath === path);
            navigate(getHref(visibleTabs[index - 1]?.resolvedPath ?? ''), { replace: true });
        }
    };

    return { tabs, visibleTabs, activePath, getHref, closeTab };
}

export function useRouteTabsContext() {
    const value = useContext(RouteTabsContext);

    if (!value) {
        throw new Error('RouteTabBar and RouteTabContent must be rendered inside RouteTabs');
    }

    return value;
}

export function useRouteTabBar() {
    const { tabs, visibleTabs, activePath, getHref, closeTab } = useRouteTabsContext();
    const navigate = useNavigate();

    return {
        type: tabs.some(({ closable }) => closable) ? ('editable-card' as const) : ('card' as const),
        visibleTabs,
        activePath,
        getHref,
        onTabClick: (path: string) => navigate(getHref(path)),
        onEdit: (path: unknown, action: 'add' | 'remove') => {
            if (action === 'remove' && typeof path === 'string') {
                closeTab(path);
            }
        },
    };
}

/* Keyed by the route params, so tabs of one route do not share state */
export function useTabContentKey() {
    return JSON.stringify(_.omit(useParams(), '*'));
}

/** Lets the content of a tab close it, for example after its resource is deleted */
export function useCloseTab() {
    const { closeTab } = useRouteTabsContext();
    const path = useContext(TabPathContext);

    if (path === undefined) {
        throw new Error('useCloseTab must be called inside RouteTabContent');
    }

    return () => closeTab(path);
}
