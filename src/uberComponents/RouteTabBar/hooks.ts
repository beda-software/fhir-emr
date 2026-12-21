import { Resource } from 'fhir/r4b';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { WithId } from '@beda.software/fhir-react';

import { RouteTab } from './types';
import { matchTab, TabMatch } from './utils';

interface CloseTabState {
    closedTabPath?: string;
}

/**
 * Lets the content of a tab close it, for example after its resource is deleted. Opens the first tab.
 * `path` is the tab's path with the params filled in.
 */
export function useCloseTab() {
    const navigate = useNavigate();

    return useCallback(
        (path: string) => {
            const state: CloseTabState = { closedTabPath: path };
            navigate('..', { replace: true, state });
        },
        [navigate],
    );
}

export function useRouteTabBar<R extends Resource, Extra = unknown>(tabs: Array<RouteTab<WithId<R>, Extra>>) {
    type PageTab = RouteTab<WithId<R>, Extra>;

    const { '*': relativePath = '' } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const closedTabPath = (location.state as CloseTabState | null)?.closedTabPath;

    const activeTab = matchTab<PageTab>(tabs, relativePath);
    const activePath = activeTab?.path ?? '';
    const closableActivePath = activeTab?.tab.closable ? activePath : undefined;

    const [visitedPaths, setVisitedPaths] = useState<string[]>([]);
    const openedPaths =
        closableActivePath && !visitedPaths.includes(closableActivePath)
            ? [...visitedPaths, closableActivePath]
            : visitedPaths;

    useEffect(() => {
        if (closableActivePath) {
            setVisitedPaths((paths) => (paths.includes(closableActivePath) ? paths : [...paths, closableActivePath]));
        }
    }, [closableActivePath]);

    useEffect(() => {
        if (closedTabPath) {
            setVisitedPaths((paths) => paths.filter((path) => path !== closedTabPath));
        }
    }, [closedTabPath, location.key]);

    const permanentTabs = tabs
        .filter(({ closable }) => !closable)
        .map((tab): TabMatch<PageTab> => ({ tab, path: tab.path ?? '', params: {} }));
    const openedTabs = openedPaths.flatMap((path) => matchTab<PageTab>(tabs, path) ?? []);
    const visibleTabs = [...permanentTabs, ...openedTabs];

    const closeTab = (path: string) => {
        setVisitedPaths(openedPaths.filter((openedPath) => openedPath !== path));

        if (path === activePath) {
            const index = visibleTabs.findIndex((visibleTab) => visibleTab.path === path);
            navigate(visibleTabs[index - 1]?.path ?? '');
        }
    };

    return { visibleTabs, activePath, closeTab };
}
