import { matchPath } from 'react-router-dom';

import { RouteTabParams } from './types';

export interface TabMatch<T> {
    tab: T;
    resolvedPath: string;
    params: RouteTabParams;
}

/** Finds the tab a path belongs to, the path being relative to the page. The most specific tab wins. */
export function matchTab<T extends { path?: string }>(tabs: T[], relativePath: string) {
    const matches = tabs.flatMap((tab): TabMatch<T>[] => {
        const match = tab.path ? matchPath({ path: `/${tab.path}`, end: false }, `/${relativePath}`) : null;

        return match ? [{ tab, resolvedPath: match.pathnameBase.slice(1), params: match.params }] : [];
    });

    return matches.sort((a, b) => b.resolvedPath.length - a.resolvedPath.length)[0];
}

/* Counts segments rather than characters: `pathname` is URL-encoded, `relativePath` is not */
export function getBasePath(pathname: string, relativePath: string) {
    const segments = pathname.split('/').filter(Boolean);
    const relativeSegmentsCount = relativePath.split('/').filter(Boolean).length;

    return '/' + segments.slice(0, segments.length - relativeSegmentsCount).join('/');
}

export function joinPath(basePath: string, path: string) {
    if (!path) {
        return basePath;
    }

    return basePath === '/' ? `/${path}` : `${basePath}/${path}`;
}
