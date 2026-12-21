import { createContext } from 'react';

import { RouteTab } from './types';
import { TabMatch } from './utils';

// `never` accepts the tabs of any resource type
export type AnyRouteTab = RouteTab<never>;

export interface RouteTabsContextValue {
    tabs: AnyRouteTab[];
    visibleTabs: Array<TabMatch<AnyRouteTab>>;
    activePath: string;
    getHref: (path: string) => string;
    closeTab: (path: string) => void;
}

export const RouteTabsContext = createContext<RouteTabsContextValue | undefined>(undefined);

export const TabPathContext = createContext<string | undefined>(undefined);
