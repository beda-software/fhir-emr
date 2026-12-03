import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { Resource, Slot } from 'fhir/r4b';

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

export type ResourceCalendarPageContentProps<R extends Resource> = ResourceListBaseProps<R, WebExtra> & {
    event: {
        data: {
            startExpression: TypedFHIRPathExpression<R>;
            endExpression: TypedFHIRPathExpression<R>;
            titleExpression: TypedFHIRPathExpression<R>;
        };
        eventColorMapping?: ResourceColorMapping<R>;
        /**
         * Each questionnaire gets `defaultLaunchContext`, the clinical context, and `filters` (Parameters).
         * Show and edit get `getClinicalContext(record)`; create gets `getClinicalContext(undefined)`
         * and `selection` (Parameters with `start` and `end`).
         */
        actions: {
            show: QuestionnaireActionType;
            create: QuestionnaireActionType;
            edit: QuestionnaireActionType;
        };
        searchParamsMapping?: SearchParamsMappingType;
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

export type ResourceCalendarPageProps<R extends Resource> = ResourceCalendarPageContentProps<R> & {
    headerTitle: string;
};
