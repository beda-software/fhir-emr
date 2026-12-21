import { Resource } from 'fhir/r4b';
import { ReactNode } from 'react';

import { WithId } from '@beda.software/fhir-react';

import { Tab, TabContext } from '../ResourceDetailPage/types';

export type RouteTabParams = Readonly<Record<string, string | undefined>>;

export type RouteTab<R extends Resource> = Tab<
    R,
    {
        /* Label built from the route params in `path`, such as `encounters/:encounterId` */
        getLabel?: (params: RouteTabParams) => ReactNode;

        /* Shown as a badge, hidden at 0 */
        count?: number;

        /**
         * The tab shows up once its route is visited and stays in the tab bar until closed.
         * With params in `path`, every visited route gets its own tab.
         */
        closable?: boolean;
    }
>;

export interface RouteTabsProps<R extends Resource> {
    tabs: Array<RouteTab<WithId<R>>>;
    children: ReactNode;
}

export interface RouteTabContentProps<R extends Resource> {
    context: TabContext<WithId<R>>;
}
