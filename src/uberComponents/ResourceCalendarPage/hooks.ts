import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { Bundle, Resource, Slot } from 'fhir/r4b';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useService, WithId } from '@beda.software/fhir-react';
import { isSuccess, mapSuccess, RemoteData, sequenceMap, success } from '@beda.software/remote-data';

import { buildFilterContext } from 'src/components/SearchBar/filters';
import { ColumnFilterValue } from 'src/components/SearchBar/types';
import { useDebounce } from 'src/utils/debounce';

import { getSlots, getMainResources } from './services';
import { CalendarSelection, ResourceCalendarPageContentProps } from './types';
import {
    calculateSearchParams,
    extractPrimaryResourcesFactory,
    getDateSearchParams,
    getDefaultSelection,
    getFiltersLaunchContext,
    prepareEvents,
    useCalendarEvents,
} from './utils';

interface CalendarData {
    events: EventInput[];
    options: CalendarOptions;
}

const emptySlotBundle: Bundle<WithId<Slot>> = { resourceType: 'Bundle', type: 'searchset', entry: [] };

export function useCalendarPage<R extends WithId<Resource>>(
    props: ResourceCalendarPageContentProps<R>,
    filterValues: ColumnFilterValue[],
) {
    const { resourceType, extractPrimaryResources, searchParams, event, slot, getCalendarOptions } = props;
    const { setSelectedFilterValues } = props;

    const debouncedFilterValues = useDebounce(filterValues, 300);
    // Filter values are new objects on every render; keyed on their JSON, so these change only when a value does
    const filtersKey = JSON.stringify(debouncedFilterValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const filters = useMemo(() => buildFilterContext(debouncedFilterValues), [filtersKey]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const filtersLaunchContext = useMemo(() => getFiltersLaunchContext(debouncedFilterValues), [filtersKey]);

    useEffect(() => {
        setSelectedFilterValues?.(debouncedFilterValues);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtersKey]);

    const [selection, setSelection] = useState<CalendarSelection>(getDefaultSelection);
    const { eventSearchParams, slotSearchParams } = calculateSearchParams(
        debouncedFilterValues,
        searchParams ?? {},
        getDateSearchParams(selection),
        event.searchParamsMapping ?? {},
        slot?.searchParamsMapping ?? {},
    );
    const { eventCreate, eventShow, eventEdit, questionnaireActions } = useCalendarEvents<R>(event.actions);

    const [resourceResponse, resourceManager] = useService(
        async () => getMainResources<R>(resourceType, eventSearchParams),
        [JSON.stringify(eventSearchParams)],
    );
    const [slotResourceResponse, slotManager] = useService(
        async () => (slot ? getSlots(slot.operationUrl, slotSearchParams) : success(emptySlotBundle)),
        [JSON.stringify(slotSearchParams), Boolean(slot)],
    );
    const [calendarOptionsResponse] = useService(
        async () => (getCalendarOptions ? getCalendarOptions(filters) : success({})),
        [JSON.stringify(filters.values)],
    );
    const reload = () => {
        resourceManager.reload();
        slotManager.reload();
    };

    const extractPrimaryResourcesMemoized = useMemo(
        () => extractPrimaryResources ?? extractPrimaryResourcesFactory(resourceType),
        [resourceType, extractPrimaryResources],
    );
    const calendarResponse: RemoteData<CalendarData> = useMemo(() => {
        const eventsResponse = mapSuccess(
            prepareEvents<R>(resourceResponse, slotResourceResponse, extractPrimaryResourcesMemoized, event, slot),
            ({ recordResponse, slotRecordResponse }) => [...recordResponse, ...slotRecordResponse],
        );

        return sequenceMap({ events: eventsResponse, options: calendarOptionsResponse });
    }, [resourceResponse, slotResourceResponse, calendarOptionsResponse, extractPrimaryResourcesMemoized, event, slot]);
    const lastCalendarData = useLastSuccess(calendarResponse);

    return {
        calendarResponse,
        lastCalendarData,
        filters,
        filtersLaunchContext,
        selection,
        setSelection,
        reload,
        eventCreate,
        eventShow,
        eventEdit,
        questionnaireActions,
    };
}

/**
 * Keeps the data of the last successful response, so the calendar is not unmounted while it reloads
 */
function useLastSuccess<T>(response: RemoteData<T>): T | undefined {
    const lastSuccess = useRef<T | undefined>(undefined);

    if (isSuccess(response)) {
        lastSuccess.current = response.data;
    }

    return lastSuccess.current;
}
