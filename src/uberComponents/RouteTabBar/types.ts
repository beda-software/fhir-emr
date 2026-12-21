import { Resource } from 'fhir/r4b';
import { ReactNode } from 'react';

import { WithId } from '@beda.software/fhir-react';

import { Tab, TabContext } from '../ResourceDetailPage/types';

export type RouteTab<R extends Resource, Extra = unknown> = Tab<
    R,
    {
        /* Label built from the route params in `path`, such as `encounters/:encounterId` */
        getLabel?: (params: Readonly<Record<string, string | undefined>>) => ReactNode;

        /* Badge after the label, hidden when empty or 0 */
        count?: number;

        /**
         * The tab shows up once its route is visited and stays in the tab bar until closed.
         * With params in `path`, every visited route gets its own tab.
         */
        closable?: boolean;
    } & Extra
>;

export interface RouteTabBarProps<R extends Resource, Extra = unknown> {
    tabs: Array<RouteTab<WithId<R>, Extra>>;
}

export interface RouteTabContentProps<R extends Resource, Extra = unknown> {
    tabs: Array<RouteTab<WithId<R>, Extra>>;
    context: TabContext<WithId<R>>;
}
