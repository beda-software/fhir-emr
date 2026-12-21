import { Bundle, ParametersParameter, Resource } from 'fhir/r4b';
import { ReactElement } from 'react';

import { SearchParams, WithId } from '@beda.software/fhir-react';

import { RecordType } from '../ResourceListPage/types';

export type TabContext<R extends Resource> = RecordType<R> & {
    /* Refetches the page's data; the tab stays mounted */
    reload: () => void;
};

export type Tab<R extends Resource, Extra = unknown> = {
    label: string;
    path?: string;
    component: (context: TabContext<R>) => JSX.Element;
} & Extra;

export interface DetailPageProps<R extends Resource> {
    resourceType: R['resourceType'];
    getSearchParams: (params: Readonly<Record<string, string | string[] | undefined>>) => SearchParams;
    getTitle: (context: RecordType<WithId<R>>) => string | ReactElement;
    getTitleLeftElement?: (context: RecordType<WithId<R>>) => string | ReactElement;
    getTitleRightElement?: (context: RecordType<WithId<R>>) => string | ReactElement;
    tabs: Array<Tab<WithId<R>>>;
    extractPrimaryResource?: (bundle: Bundle<R>) => WithId<R>;
    getClinicalContext?: (context: RecordType<R>) => ParametersParameter[];

    /* Page content max width */
    maxWidth?: number | string;
}

export type PageTabsProps<R extends Resource, Extra = unknown> = {
    tabs: Array<Tab<WithId<R>, Extra>>;
};
