import { Resource } from 'fhir/r4b';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { WithId } from '@beda.software/fhir-react';

import { Tab } from './types';
import { matchTab, TabMatch } from './utils';

export function usePageTabs<R extends Resource, Extra = unknown>(tabs: Array<Tab<WithId<R>, Extra>>) {
    type PageTab = Tab<WithId<R>, Extra>;

    const { '*': relativePath = '' } = useParams();
    const navigate = useNavigate();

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
