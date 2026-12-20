import { t } from '@lingui/macro';
import { notification } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import { Bundle, Resource } from 'fhir/r4b';
import { compact, uniq } from 'lodash';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { formatError, SearchParams, usePager } from '@beda.software/fhir-react';
import { isFailure, isSuccess, mapSuccess } from '@beda.software/remote-data';

import { ColumnFilterValue, SorterColumn } from 'src/components/SearchBar/types';
import { getSearchBarColumnFilterValue } from 'src/components/SearchBar/utils';
import { getFHIRResources, service } from 'src/services/fhir';
import { useDebounce } from 'src/utils/debounce';

import { RecordType } from './types';

export function useResourceListPage<R extends Resource>(
    resourceType: R['resourceType'],
    extractPrimaryResources: ((bundle: Bundle) => R[]) | undefined,
    extractChildrenResources: ((resource: R, bundle: Bundle) => R[]) | undefined,
    filterValues: ColumnFilterValue[],
    defaultSearchParams: SearchParams,
    uniqueOrderSortSearchParam: string | null = '-_lastUpdated',
) {
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

    const debouncedFilterValues = useDebounce(filterValues, 300);

    const searchBarSearchParams = {
        ...Object.fromEntries(
            debouncedFilterValues.map((filterValue) => [
                filterValue.column.searchParam ?? filterValue.column.id,
                getSearchBarColumnFilterValue(filterValue),
            ]),
        ),
    };

    const _sort = getSortSearchParam(defaultSearchParams, uniqueOrderSortSearchParam);
    const searchParams = {
        ...defaultSearchParams,
        ...searchBarSearchParams,
        _sort,
    };

    const defaultPageSize = defaultSearchParams._count;

    const [pageSize, setPageSize] = useState(typeof defaultPageSize === 'number' ? defaultPageSize : 10);

    const [resourceResponse, pagerManager] = usePager<R>({
        resourceType,
        requestService: service,
        resourcesOnPage: pageSize,
        initialSearchParams: searchParams,
    });

    const total = isSuccess(resourceResponse) ? resourceResponse.data.total : 0;

    // Replaced on every load, so a background reload can tell that its response is outdated
    const lastLoad = useRef({ page: 1 });

    const pagination = useMemo(
        () => ({
            ...pagerManager,
            reload: () => {
                lastLoad.current = { page: 1 };
                pagerManager.reload();
            },
            loadPage: (page: number, params: SearchParams) => {
                lastLoad.current = { page };
                pagerManager.loadPage(page, params);
            },
            updatePageSize: (pageSize: number) => {
                lastLoad.current = { page: 1 };
                pagerManager.reload();
                setPageSize(pageSize);
            },
            pageSize,
            total,
        }),
        [pagerManager, pageSize, total, setPageSize],
    );

    useEffect(() => {
        lastLoad.current = { page: 1 };
        setSelectedRowKeys([]);
    }, [JSON.stringify(searchParams)]);

    const reload = () => {
        setSelectedRowKeys([]);
        pagination.reload();
    };

    /* Refreshes the rows in place: the page, the selection and the displayed rows are kept */
    const backgroundReload = async () => {
        const load = { page: lastLoad.current.page };
        lastLoad.current = load;

        const response = await getFHIRResources<R>(resourceType, {
            ...searchParams,
            _count: pageSize,
            _page: load.page,
        });

        if (lastLoad.current !== load) {
            return;
        }

        if (isSuccess(response)) {
            const loadedIds = new Set<React.Key | undefined>(response.data.entry?.map(({ resource }) => resource?.id));
            pagerManager.set(response);
            setSelectedRowKeys((keys) => keys.filter((key) => loadedIds.has(key)));
        } else if (isFailure(response)) {
            notification.error({
                message: t`Unable to refresh ${resourceType}`,
                description: formatError(response.error),
            });
        }
    };

    const extractPrimaryResourcesMemoized = useMemo(() => {
        return extractPrimaryResources ?? extractPrimaryResourcesFactory(resourceType);
    }, [resourceType, extractPrimaryResources]);

    const makeRecord = useCallback(
        (resource: R, bundle: Bundle): RecordType<R> => {
            const childrenResources = extractChildrenResources
                ? extractChildrenResources(resource, bundle)?.map((subResource) => makeRecord(subResource, bundle))
                : [];

            return {
                resource,
                bundle,
                ...(childrenResources.length ? { children: childrenResources } : {}),
            };
        },
        [extractChildrenResources],
    );

    const recordResponse = mapSuccess(resourceResponse, (bundle) =>
        extractPrimaryResourcesMemoized(bundle as Bundle).map((resource) => makeRecord(resource, bundle as Bundle)),
    );

    const selectedResourcesBundle: Bundle<R> = {
        resourceType: 'Bundle',
        type: 'collection',
        entry: isSuccess(recordResponse)
            ? recordResponse.data
                  .filter(
                      ({ resource }) =>
                          resource.resourceType === resourceType && selectedRowKeys.includes(resource.id!),
                  )
                  .map(({ resource }) => ({ resource: resource as R }))
            : [],
    };

    return {
        pagination,
        recordResponse,
        selectedRowKeys,
        setSelectedRowKeys,
        selectedResourcesBundle,
        reload,
        backgroundReload,
    };
}

export function extractPrimaryResourcesFactory<R extends Resource>(resourceType: R['resourceType']) {
    return (bundle: Bundle) => {
        return (bundle.entry ?? [])
            .filter((entry) => entry.resource?.resourceType === resourceType)
            .map((entry) => entry.resource as R);
    };
}

export function useTableSorter(sorters: SorterColumn[], defaultSearchParams?: SearchParams) {
    const removeLeadingMinus = (s: string) => {
        if (s.startsWith('-')) {
            return s.substring(1);
        }
        return s;
    };
    const makeDefaultSorter = (sortSearchParam?: string): SorterResult => {
        if (!sortSearchParam) {
            return {};
        }
        const currentSorterColumnKey = sorters.find(
            (sorterColumn) => sorterColumn.searchParam === removeLeadingMinus(sortSearchParam.split(',')[0]!),
        )?.id;
        if (currentSorterColumnKey) {
            return { columnKey: currentSorterColumnKey, order: sortSearchParam.startsWith('-') ? 'descend' : 'ascend' };
        }
        return {};
    };
    const [currentSorter, setCurrentSorter] = useState<SorterResult>(() =>
        makeDefaultSorter(defaultSearchParams?._sort as string | undefined),
    );
    const sortSearchParam = useMemo(() => {
        const currentSorterSearchParam = sorters.find((sorterColumn) => sorterColumn.id === currentSorter.columnKey)
            ?.searchParam;
        if (currentSorterSearchParam) {
            return currentSorter.order === 'descend' ? `-${currentSorterSearchParam}` : currentSorterSearchParam;
        }

        return defaultSearchParams?._sort;
    }, [currentSorter, sorters, defaultSearchParams]);

    return { sortSearchParam, setCurrentSorter, currentSorter };
}

export function getSortSearchParam(
    defaultSearchParams: SearchParams,
    uniqueOrderSortSearchParam: string | null = '-_lastUpdated',
) {
    const rawSortSearchParamArray = [
        defaultSearchParams._sort?.toString().split(','),
        uniqueOrderSortSearchParam,
    ].flat();
    const _sort = uniq(compact(rawSortSearchParamArray)).join(',');

    return _sort || undefined;
}
