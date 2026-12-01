import { useCallback, useEffect, useRef, useState } from 'react';

import {
    applyFilterChange,
    createDefaultFiltersValues,
    FilterValues,
    findDependsOnIssues,
    resolveFilters,
    validateColumnFilterValue,
    warnOnce,
} from './filters';
import { ColumnFilterValue, GetFilters, SearchBarColumn, SearchBarData, UseSearchBarProps } from './types';

export { createDefaultFiltersValues };

/** Filter state for the search bar; with `getFilters`, columns are recalculated from the current values */
export function useSearchBar(props: UseSearchBarProps): SearchBarData {
    const getFilters: GetFilters = 'getFilters' in props ? props.getFilters : staticFilters(props.columns);
    const getFiltersRef = useRef(getFilters);
    getFiltersRef.current = getFilters;

    // Stores the effective values of the displayed columns, defaults included,
    // so defaults are calculated once (when a column appears or is reset), not on every render
    const [stored, setStored] = useState<FilterValues>(() => resolveFilters(getFilters, {}).values);
    const resolved = resolveFilters(getFilters, stored);
    const resolvedRef = useRef(resolved);
    resolvedRef.current = resolved;

    useEffect(() => {
        // Persist defaults of newly shown columns and drop values of hidden ones, so a hidden value never comes back
        if (resolved.isStoredOutdated) {
            setStored((prev) => resolveFilters(getFiltersRef.current, prev).values);
        }
    }, [resolved.isStoredOutdated]);

    useEffect(() => {
        findDependsOnIssues(resolved.columnsFilterValues.map((fv) => fv.column)).forEach(warnOnce);
    });

    const onChangeColumnFilter = useCallback((value: ColumnFilterValue['value'], id: string) => {
        const filterValue = resolvedRef.current.columnsFilterValues.find((fv) => fv.column.id === id);
        if (filterValue) {
            validateColumnFilterValue(filterValue.column, value);
        }

        setStored((prev) => applyFilterChange(getFiltersRef.current, prev, id, value));
    }, []);

    const onResetFilters = useCallback(() => {
        setStored(resolveFilters(getFiltersRef.current, {}).values);
    }, []);

    return { columnsFilterValues: resolved.columnsFilterValues, onChangeColumnFilter, onResetFilters };
}

function staticFilters(columns: SearchBarColumn[]): GetFilters {
    return () => columns;
}
