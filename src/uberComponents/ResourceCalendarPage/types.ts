import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { ParametersParameter, Resource, Slot } from 'fhir/r4b';

import { RemoteDataResult } from '@beda.software/remote-data';

import { ColumnFilterValue, FilterContext } from 'src/components/SearchBar/types';

import { WebExtra, QuestionnaireActionType } from '../ResourceListPage/actions';
import { ResourceListBaseProps } from '../ResourceListPage/types';
import { ResourceContext, TypedFHIRPathExpression } from '../types';

export interface CalendarSelection {
    start: Date;
    end: Date;
}

type ResourceColorMapping<R extends Resource> = {
    // TODO: Fix targetExpression
    targetExpression: (r: R) => string | undefined;
    colorMapping: Record<string, string>;
};

export type EventColorMapping<R extends Resource> = ResourceColorMapping<R> | undefined;

/** Maps a filter `searchParam` (or `calendarStart` / `calendarEnd`) to the search parameter sent to the server */
export type SearchParamsMappingType = Record<string, string>;

export type RecordActionKind = 'show' | 'edit';

export type ResourceCalendarPageProps<R extends Resource> = ResourceListBaseProps<R, WebExtra> & {
    headerTitle: string;
    event: {
        data: {
            startExpression: TypedFHIRPathExpression<R>;
            endExpression: TypedFHIRPathExpression<R>;
            titleExpression: TypedFHIRPathExpression<R>;
        };
        eventColorMapping?: ResourceColorMapping<R>;
        actions: {
            show: QuestionnaireActionType;
            create: QuestionnaireActionType;
            edit: QuestionnaireActionType;
        };
        searchParamsMapping?: SearchParamsMappingType;
        /** Launch context for the create questionnaire; without it only `defaultLaunchContext` is passed */
        getCreateLaunchContext?: (args: {
            selection: CalendarSelection;
            filters: FilterContext;
        }) => Promise<RemoteDataResult<ParametersParameter[]>>;
        /** Launch context for the show and edit questionnaires; defaults to the resource under its resource type */
        getRecordLaunchContext?: (record: ResourceContext<R>, kind: RecordActionKind) => ParametersParameter[];
        /** Extra FullCalendar event properties, e.g. `classNames` or `extendedProps` */
        getEventProps?: (record: ResourceContext<R>) => Partial<EventInput>;
    };
    slot?: {
        operationUrl?: string;
        searchParamsMapping?: SearchParamsMappingType;
        eventColorMapping?: ResourceColorMapping<Slot>;
    };
    calendarOptions?: CalendarOptions;
    /** Calendar options that depend on the filters (e.g. business hours); merged over `calendarOptions` */
    getCalendarOptions?: (filters: FilterContext) => Promise<RemoteDataResult<CalendarOptions>>;
    setSelectedFilterValues?: (val: ColumnFilterValue[] | undefined) => void;
};
