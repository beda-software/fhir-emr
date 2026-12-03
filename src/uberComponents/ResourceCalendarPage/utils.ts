import { DateSelectArg, EventClickArg, EventInput } from '@fullcalendar/core';
import { t } from '@lingui/macro';
import { Button } from 'antd';
import { Bundle, Coding, ParametersParameter, Resource, Slot } from 'fhir/r4b';
import moment from 'moment';
import React, { useMemo, useState, useCallback } from 'react';

import {
    extractBundleResources,
    formatFHIRDate,
    formatFHIRDateTime,
    SearchParams,
    WithId,
} from '@beda.software/fhir-react';
import { mapSuccess, sequenceMap, RemoteData } from '@beda.software/remote-data';

import {
    ColumnFilterValue,
    isChoiceColumnFilterValue,
    isDateColumnFilterValue,
    isReferenceColumnFilterValue,
    isSingleDateColumnFilterValue,
    isSolidChoiceColumnFilterValue,
    isSplitStringColumnFilterValue,
    isStringColumnFilterValue,
} from 'src/components/SearchBar/types';
import { getSearchBarColumnFilterValue } from 'src/components/SearchBar/utils';

import { CalendarSelection, ResourceCalendarPageProps, EventColorMapping, SearchParamsMappingType } from './types';
import { QuestionnaireActionType } from '../ResourceListPage/actions';
import { ResourceContext } from '../types';

export function resourceToCTX<R extends WithId<Resource>>(resource: R, bundle: Bundle<R>): ResourceContext<R> {
    return { resource, bundle: bundle as Bundle };
}

type SearchParamValue = string | number | boolean;

/**
 * Keys mapped to the same parameter are sent as a repeated parameter (AND), not joined with a comma (OR)
 */
export function searchParamsMapping(searchParams: SearchParams, mapping?: SearchParamsMappingType): SearchParams {
    const result: Record<string, SearchParamValue[]> = {};

    for (const [mappingKey, actualKey] of Object.entries(mapping ?? {})) {
        const value = searchParams[mappingKey];

        if (value === undefined) {
            continue;
        }

        result[actualKey] = [...(result[actualKey] ?? []), ...(Array.isArray(value) ? value : [value])];
    }

    return Object.fromEntries(
        Object.entries(result).map(([key, values]) => [key, values.length === 1 ? values[0]! : values]),
    ) as SearchParams;
}

function getBackgroundColor<R extends Resource>(
    resource: R,
    eventColorMapping: EventColorMapping<R>,
): string | undefined {
    if (!eventColorMapping) {
        return undefined;
    }

    const { targetExpression, colorMapping } = eventColorMapping;
    const targetValue = targetExpression(resource);

    return targetValue ? colorMapping[targetValue] : undefined;
}

export function calculateEvents<R extends WithId<Resource>>(
    data: ResourceContext<R>[],
    event: ResourceCalendarPageProps<R>['event'],
): EventInput[] {
    const { eventColorMapping, getEventProps } = event;
    const { titleExpression, startExpression, endExpression } = event.data;

    return data.map((ctx) => {
        const { extendedProps, ...eventProps } = getEventProps?.(ctx) ?? {};

        return {
            id: ctx.resource.id,
            title: titleExpression(ctx),
            start: startExpression(ctx),
            end: endExpression(ctx),
            backgroundColor: getBackgroundColor<R>(ctx.resource, eventColorMapping),
            ...eventProps,
            extendedProps: {
                record: ctx,
                eventStart: startExpression(ctx),
                eventEnd: endExpression(ctx),
                ...extendedProps,
            },
        };
    });
}

export function calculateSlots<R extends Resource>(
    data: ResourceContext<Slot>[],
    slot: ResourceCalendarPageProps<R>['slot'],
): EventInput[] {
    if (!slot) {
        return [];
    }

    const { eventColorMapping } = slot;

    return data.map((ctx) => ({
        id: ctx.resource.id,
        start: ctx.resource.start,
        end: ctx.resource.end,
        display: 'background',
        backgroundColor: getBackgroundColor<Slot>(ctx.resource, eventColorMapping),
    }));
}

export function extractPrimaryResourcesFactory<R extends Resource>(resourceType: R['resourceType']) {
    return (bundle: Bundle) => {
        return (bundle.entry ?? [])
            .filter((entry) => entry.resource?.resourceType === resourceType)
            .map((entry) => entry.resource as R);
    };
}

export function useModal<T>() {
    const [data, setData] = useState<T | undefined>();

    const open = useCallback((value: T) => setData(value), []);
    const close = useCallback(() => setData(undefined), []);

    return {
        data,
        isOpen: Boolean(data),
        open,
        close,
    };
}

function withModalProps(
    action: QuestionnaireActionType,
    modalProps: NonNullable<NonNullable<QuestionnaireActionType['extra']>['modalProps']>,
): QuestionnaireActionType {
    return {
        ...action,
        extra: { ...action.extra, modalProps: { ...action.extra?.modalProps, ...modalProps } },
    };
}

export function useCalendarEvents<R extends WithId<Resource>>(
    calendarEventActions: ResourceCalendarPageProps<R>['event']['actions'],
) {
    const { create, show, edit } = calendarEventActions;
    const newEventModal = useModal<CalendarSelection>();
    const eventDetailsModal = useModal<ResourceContext<R>>();
    const editEventModal = useModal<ResourceContext<R>>();

    const showAction = useMemo(
        () =>
            withModalProps(show, {
                title: show.title,
                open: eventDetailsModal.isOpen,
                onCancel: eventDetailsModal.close,
                footer: [
                    React.createElement(
                        Button,
                        {
                            key: 'edit',
                            type: 'primary',
                            onClick: () => {
                                if (eventDetailsModal.data) {
                                    editEventModal.open(eventDetailsModal.data);
                                }
                                eventDetailsModal.close();
                            },
                        },
                        t`Edit`,
                    ),
                ],
            }),
        [show, eventDetailsModal.isOpen, eventDetailsModal.data, eventDetailsModal.close, editEventModal.open],
    );

    const createAction = useMemo(
        () =>
            withModalProps(create, { title: create.title, open: newEventModal.isOpen, onCancel: newEventModal.close }),
        [create, newEventModal.isOpen, newEventModal.close],
    );

    const editAction = useMemo(
        () => withModalProps(edit, { title: edit.title, open: editEventModal.isOpen, onCancel: editEventModal.close }),
        [edit, editEventModal.isOpen, editEventModal.close],
    );

    return {
        eventCreate: {
            modalOpen: (args: DateSelectArg) => newEventModal.open({ start: args.start, end: args.end }),
            modalClose: newEventModal.close,
            data: newEventModal.data,
        },
        eventShow: {
            modalOpen: (e: EventClickArg) => {
                const record: ResourceContext<R> | undefined = e.event.extendedProps.record;
                if (record) {
                    eventDetailsModal.open(record);
                }
            },
            modalClose: eventDetailsModal.close,
            data: eventDetailsModal.data,
        },
        eventEdit: {
            modalClose: editEventModal.close,
            data: editEventModal.data,
        },
        questionnaireActions: {
            show: showAction,
            create: createAction,
            edit: editAction,
        },
    };
}

export function getDefaultSelection(): CalendarSelection {
    const start = moment().startOf('day');

    return { start: start.toDate(), end: start.clone().add(1, 'day').toDate() };
}

/** FullCalendar's range end is exclusive, hence `lt` */
export function getDateSearchParams(selection: CalendarSelection): SearchParams {
    return {
        calendarStart: `ge${formatFHIRDateTime(selection.start)}`,
        calendarEnd: `lt${formatFHIRDateTime(selection.end)}`,
    };
}

/**
 * The page's own search params are sent as is for events; filters and dates go through each mapping.
 * Slots get only their mapping, since the page's search params are for the main resource.
 */
export function calculateSearchParams(
    filterValues: ColumnFilterValue[],
    defaultSearchParams: SearchParams,
    dateSearchParams: SearchParams,
    eventMapping: SearchParamsMappingType,
    slotMapping: SearchParamsMappingType,
) {
    const searchBarSearchParams = Object.fromEntries(
        filterValues.map((filterValue) => [
            filterValue.column.searchParam ?? filterValue.column.id,
            getSearchBarColumnFilterValue(filterValue),
        ]),
    );
    const mappableSearchParams = { ...searchBarSearchParams, ...dateSearchParams };

    return {
        eventSearchParams: { ...defaultSearchParams, ...searchParamsMapping(mappableSearchParams, eventMapping) },
        slotSearchParams: searchParamsMapping(mappableSearchParams, slotMapping),
    };
}

export function prepareEvents<R extends WithId<Resource>>(
    resourceResponse: RemoteData<Bundle<WithId<R>>>,
    slotResourceResponse: RemoteData<Bundle<WithId<Slot>>>,
    extractPrimaryResources: (bundle: Bundle) => R[],
    event: ResourceCalendarPageProps<R>['event'],
    slot: ResourceCalendarPageProps<R>['slot'],
) {
    return sequenceMap({
        recordResponse: mapSuccess(resourceResponse, (bundle) => {
            const extractedPrimaryResources = extractPrimaryResources(bundle as Bundle);
            const contexts = extractedPrimaryResources.map((resource) => resourceToCTX<R>(resource, bundle));

            return calculateEvents(contexts, event);
        }),
        slotRecordResponse: mapSuccess(slotResourceResponse, (bundle) => {
            const extractedPrimaryResources = extractBundleResources(bundle).Slot;
            const contexts = extractedPrimaryResources.map((resource) => resourceToCTX<WithId<Slot>>(resource, bundle));

            return calculateSlots(contexts, slot);
        }),
    });
}

function toCoding({ system, code, display }: Coding): Coding {
    return { system, code, display };
}

function getFilterParameters(filterValue: ColumnFilterValue): ParametersParameter[] {
    const name = filterValue.column.id;

    if (isReferenceColumnFilterValue(filterValue)) {
        return filterValue.value ? [{ name, valueReference: filterValue.value.value.Reference }] : [];
    }

    if (isStringColumnFilterValue(filterValue) || isSplitStringColumnFilterValue(filterValue)) {
        return filterValue.value ? [{ name, valueString: filterValue.value }] : [];
    }

    if (isChoiceColumnFilterValue(filterValue)) {
        return (filterValue.value ?? []).map((option) => ({ name, valueCoding: toCoding(option.value.Coding) }));
    }

    if (isSolidChoiceColumnFilterValue(filterValue)) {
        return (filterValue.value ?? []).map((coding) => ({ name, valueCoding: toCoding(coding) }));
    }

    if (isSingleDateColumnFilterValue(filterValue)) {
        return filterValue.value ? [{ name, valueDate: formatFHIRDate(filterValue.value) }] : [];
    }

    if (isDateColumnFilterValue(filterValue)) {
        return filterValue.value
            ? [
                  {
                      name,
                      valuePeriod: {
                          start: formatFHIRDateTime(filterValue.value[0]),
                          end: formatFHIRDateTime(filterValue.value[1]),
                      },
                  },
              ]
            : [];
    }

    return [];
}

/**
 * The search bar filters as a `filters` Parameters resource, one part per value named by the filter id.
 * Always present, so questionnaires can declare it in their launch context.
 */
export function getFiltersLaunchContext(filterValues: ColumnFilterValue[]): ParametersParameter {
    return {
        name: 'filters',
        resource: { resourceType: 'Parameters', parameter: filterValues.flatMap(getFilterParameters) },
    };
}

/** The selected calendar range as a `selection` Parameters resource with `start` and `end` */
export function getSelectionLaunchContext(selection: CalendarSelection): ParametersParameter {
    return {
        name: 'selection',
        resource: {
            resourceType: 'Parameters',
            parameter: [
                { name: 'start', valueDateTime: formatFHIRDateTime(selection.start) },
                { name: 'end', valueDateTime: formatFHIRDateTime(selection.end) },
            ],
        },
    };
}
