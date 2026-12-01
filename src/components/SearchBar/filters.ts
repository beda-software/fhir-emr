import _ from 'lodash';

import {
    ColumnFilterValue,
    FilterContext,
    GetFilters,
    isChoiceColumn,
    isDateColumn,
    isReferenceColumn,
    isSingleDateColumn,
    isSolidChoiceColumn,
    isSplitStringColumn,
    isStringColumn,
    SearchBarColumn,
} from './types';
import { getSearchBarColumnFilterValue } from './utils';
import {
    validateChoiceColumnFilterValue,
    validateDateColumnFilterValue,
    validateReferenceColumnFilterValue,
    validateSingleDateColumnFilterValue,
    validateSolidChoiceColumnFilterValue,
    validateSplitStringColumnFilterValue,
    validateStringColumnFilterValue,
} from './validate';

/** Keyed by column id */
export type FilterValues = Record<string, ColumnFilterValue['value']>;

export interface ResolvedFilters {
    columnsFilterValues: ColumnFilterValue[];
    /** Effective values of the displayed columns only */
    values: FilterValues;
    isStoredOutdated: boolean;
}

export const MAX_RESOLVE_PASSES = 10;

export function createDefaultFiltersValues(columns: SearchBarColumn[]): ColumnFilterValue[] {
    return columns.map((column) => makeColumnFilterValue(column, getColumnDefaultValue(column)));
}

export function getColumnDefaultValue(column: SearchBarColumn): ColumnFilterValue['value'] {
    if (isStringColumn(column) || isDateColumn(column) || isSingleDateColumn(column) || isSplitStringColumn(column)) {
        return column.defaultValue ?? undefined;
    }

    if (isReferenceColumn(column)) {
        return column.defaultValue ? { value: { Reference: column.defaultValue } } : null;
    }

    if (isChoiceColumn(column)) {
        return column.defaultValue ? [column.defaultValue] : null;
    }

    if (isSolidChoiceColumn(column)) {
        return column.defaultValue ? [column.defaultValue] : null;
    }

    throw new Error('Unsupported column type');
}

/** Throws if the value does not match the column type */
export function validateColumnFilterValue(column: SearchBarColumn, value: ColumnFilterValue['value']) {
    if (isStringColumn(column)) {
        validateStringColumnFilterValue(value);
    } else if (isDateColumn(column)) {
        validateDateColumnFilterValue(value);
    } else if (isSingleDateColumn(column)) {
        validateSingleDateColumnFilterValue(value);
    } else if (isReferenceColumn(column)) {
        validateReferenceColumnFilterValue(value);
    } else if (isChoiceColumn(column)) {
        validateChoiceColumnFilterValue(value);
    } else if (isSolidChoiceColumn(column)) {
        validateSolidChoiceColumnFilterValue(value);
    } else if (isSplitStringColumn(column)) {
        validateSplitStringColumnFilterValue(value);
    } else {
        throw new Error('Unsupported column type');
    }
}

export function isValidColumnFilterValue(column: SearchBarColumn, value: ColumnFilterValue['value']) {
    try {
        validateColumnFilterValue(column, value);

        return true;
    } catch {
        return false;
    }
}

/** The value must already be validated against the column */
export function makeColumnFilterValue(column: SearchBarColumn, value: ColumnFilterValue['value']): ColumnFilterValue {
    return { column, value } as ColumnFilterValue;
}

export function buildFilterContext(columnsFilterValues: ColumnFilterValue[]): FilterContext {
    const ctx: FilterContext = { values: {}, rawValues: {} };

    for (const filterValue of columnsFilterValues) {
        ctx.values[filterValue.column.id] = getSearchBarColumnFilterValue(filterValue);
        ctx.rawValues[filterValue.column.id] = filterValue.value;
    }

    return ctx;
}

/**
 * Displayed columns with their stored value if valid for the column type, otherwise the default.
 * Repeats `getFilters` until values stop changing, so columns appearing in a chain resolve at once.
 */
export function resolveFilters(getFilters: GetFilters, stored: FilterValues): ResolvedFilters {
    let ctx: FilterContext = { values: {}, rawValues: {} };
    let columnsFilterValues: ColumnFilterValue[] = [];

    for (let pass = 0; pass < MAX_RESOLVE_PASSES; pass++) {
        columnsFilterValues = getFilters(ctx).map((column) => {
            const storedValue = stored[column.id];
            const hasValidStoredValue = _.has(stored, column.id) && isValidColumnFilterValue(column, storedValue);

            return makeColumnFilterValue(column, hasValidStoredValue ? storedValue : getColumnDefaultValue(column));
        });
        const nextCtx = buildFilterContext(columnsFilterValues);

        // Resolved search values are compared instead of raw values:
        // raw values may contain objects (e.g. moment) that are re-created on each call
        if (_.isEqual(nextCtx.values, ctx.values)) {
            return finalizeResolvedFilters(columnsFilterValues, stored);
        }

        ctx = nextCtx;
    }

    warnOnce(
        `SearchBar: filters did not stabilize after ${MAX_RESOLVE_PASSES} passes. ` +
            'Check that getFilters is pure and that filter dependencies do not form a loop.',
    );

    return finalizeResolvedFilters(columnsFilterValues, stored);
}

function finalizeResolvedFilters(columnsFilterValues: ColumnFilterValue[], stored: FilterValues): ResolvedFilters {
    const values: FilterValues = Object.fromEntries(
        columnsFilterValues.map((filterValue) => [filterValue.column.id, filterValue.value]),
    );
    const storedIds = Object.keys(stored);
    const isStoredOutdated =
        storedIds.length !== columnsFilterValues.length ||
        columnsFilterValues.some(
            (filterValue) =>
                !_.has(stored, filterValue.column.id) || stored[filterValue.column.id] !== filterValue.value,
        );

    return { columnsFilterValues, values, isStoredOutdated };
}

/** Ids of columns depending on `id`, transitively; safe on dependency loops */
export function collectDependentIds(id: string, columns: SearchBarColumn[]): string[] {
    const visited = new Set<string>([id]);
    const queue = [id];
    const result: string[] = [];

    while (queue.length) {
        const current = queue.shift()!;

        for (const column of columns) {
            if (column.dependsOn?.includes(current) && !visited.has(column.id)) {
                visited.add(column.id);
                result.push(column.id);
                queue.push(column.id);
            }
        }
    }

    return result;
}

/**
 * Resets dependents to their new defaults only when the filter's search value changes.
 * Never throws, as it runs inside a state updater: unknown filters and invalid values leave `stored` unchanged.
 */
export function applyFilterChange(
    getFilters: GetFilters,
    stored: FilterValues,
    id: string,
    value: ColumnFilterValue['value'],
): FilterValues {
    const before = resolveFilters(getFilters, stored);
    const filterValue = before.columnsFilterValues.find((fv) => fv.column.id === id);

    if (!filterValue) {
        warnOnce(`SearchBar: filter "${id}" is not displayed, the change is ignored`);

        return stored;
    }

    if (!isValidColumnFilterValue(filterValue.column, value)) {
        return stored;
    }

    const next: FilterValues = { ...before.values, [id]: value };
    const previousSearchValue = getSearchBarColumnFilterValue(filterValue);
    const nextSearchValue = getSearchBarColumnFilterValue(makeColumnFilterValue(filterValue.column, value));

    if (!_.isEqual(previousSearchValue, nextSearchValue)) {
        const columnsAfterChange = resolveFilters(getFilters, next).columnsFilterValues.map((fv) => fv.column);
        const allColumns = _.uniqBy(
            [...before.columnsFilterValues.map((fv) => fv.column), ...columnsAfterChange],
            (column) => column.id,
        );

        for (const dependentId of collectDependentIds(id, allColumns)) {
            delete next[dependentId];
        }
    }

    return resolveFilters(getFilters, next).values;
}

export function findDependsOnIssues(columns: SearchBarColumn[]): string[] {
    const issues: string[] = [];
    const ids = new Set(columns.map((column) => column.id));

    for (const column of columns) {
        for (const dependencyId of column.dependsOn ?? []) {
            if (!ids.has(dependencyId)) {
                issues.push(`SearchBar: filter "${column.id}" depends on unknown filter "${dependencyId}"`);
            }
        }

        if (isInDependencyLoop(column.id, columns)) {
            issues.push(`SearchBar: filter "${column.id}" is part of a dependency loop`);
        }
    }

    return issues;
}

function isInDependencyLoop(id: string, columns: SearchBarColumn[]) {
    const visited = new Set<string>();
    const queue = [id];

    while (queue.length) {
        const current = queue.shift()!;

        for (const column of columns) {
            if (!column.dependsOn?.includes(current)) {
                continue;
            }
            if (column.id === id) {
                return true;
            }
            if (!visited.has(column.id)) {
                visited.add(column.id);
                queue.push(column.id);
            }
        }
    }

    return false;
}

const reportedWarnings = new Set<string>();

export function warnOnce(message: string) {
    if (reportedWarnings.has(message)) {
        return;
    }

    reportedWarnings.add(message);
    console.warn(message);
}
