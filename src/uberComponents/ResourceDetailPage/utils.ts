import { Resource } from 'fhir/r4b';
import { matchPath } from 'react-router-dom';

import { Tab } from './types';

export interface TabMatch<T> {
    tab: T;
    /* Tab path with the params filled in */
    path: string;
    params: Readonly<Record<string, string | undefined>>;
}

/** Finds the tab a path belongs to, the path being relative to the page. The most specific tab wins. */
export function matchTab<T extends Pick<Tab<Resource>, 'path'>>(tabs: T[], relativePath: string) {
    const matches = tabs.flatMap((tab): TabMatch<T>[] => {
        const match = tab.path ? matchPath({ path: `/${tab.path}`, end: false }, `/${relativePath}`) : null;

        return match ? [{ tab, path: match.pathnameBase.slice(1), params: match.params }] : [];
    });

    return matches.sort((a, b) => b.path.length - a.path.length)[0];
}
