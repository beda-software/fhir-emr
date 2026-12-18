import { FhirResource, Resource } from 'fhir/r4b';
import { ReactNode } from 'react';

import { WithId } from '@beda.software/fhir-react';

import { DetailPageProps, TabContext } from '../ResourceDetailPage/types';
import { QuestionnaireActionType, WebExtra } from '../ResourceListPage/actions';
import {
    CustomActionType,
    NavigationActionType,
    RecordType,
    ResourceListProps,
    TableManager,
} from '../ResourceListPage/types';

export type ChartingActionType = QuestionnaireActionType | NavigationActionType | CustomActionType;

export interface ClinicalContextItem {
    /* Name of the ClinicalContext parameter (for example, Patient) */
    name: string;

    /* Not called when the context has no such resource. A method, so `resource` can be typed as the actual resource */
    render(resource: FhirResource): ReactNode;
}

export interface ChartingItem<R extends Resource = Resource>
    extends Pick<
        ResourceListProps<R, WebExtra>,
        'resourceType' | 'searchParams' | 'extractPrimaryResources' | 'getHeaderActions'
    > {
    key: string;
    title: string;

    /* A method, so items of different resource types fit in one list */
    renderItem(record: RecordType<WithId<R>>): ReactNode;

    emptyText?: ReactNode;
    defaultOpen?: boolean;

    /* Path of the tab opened by the link in the section title, the link is hidden without it */
    to?: string;
}

export interface ResourceChartingPageProps<R extends Resource>
    extends Omit<DetailPageProps<R>, 'getTitleLeftElement' | 'getTitleRightElement'> {
    /* Actions on the page's resource (for example, update patient) */
    getRecordActions?: (record: RecordType<WithId<R>>, manager: TableManager) => ChartingActionType[];

    /**
     * What to show from the ClinicalContext, in this order.
     * Displayed in the charting panel, or in the page header when the panel is collapsed.
     */
    clinicalContextItems?: ClinicalContextItem[];

    /* Collapsible lists of the charting panel (for example, allergies) */
    getChartingItems?: (context: TabContext<WithId<R>>) => ChartingItem[];

    /* Actions at the bottom of the charting panel, the first one is primary */
    getFooterActions?: (context: TabContext<WithId<R>>) => ChartingActionType[];
}
