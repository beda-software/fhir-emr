// Integration tests for the getSearchParams option of useResourceListPage (custom filter values -> search params).

import { renderHook, waitFor } from '@testing-library/react';
import { Patient } from 'fhir/r4b';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchParams } from '@beda.software/fhir-react';
import { isSuccess } from '@beda.software/remote-data';

import { ColumnFilterValue, SearchBarColumnType, SearchBarStringColumn } from 'src/components/SearchBar/types';
import { createPatient, loginAdminUser } from 'src/setupTests';

import { useResourceListPage } from '../hooks';

// `query` is not a Patient search parameter: the default mapping can not use it, getSearchParams has to
const queryColumn: SearchBarStringColumn = { id: 'query', type: SearchBarColumnType.STRING, placeholder: 'Query' };

async function createTestPatients() {
    const family = `GetSearchParams${Date.now()}`;
    const alpha = await createPatient({ name: [{ given: ['Alpha'], family }] });
    const beta = await createPatient({ name: [{ given: ['Beta'], family }] });

    return { alpha, beta };
}

function renderList(filterValues: ColumnFilterValue[], searchParams: SearchParams, getSearchParams?: any) {
    return renderHook(() =>
        useResourceListPage<Patient>(
            'Patient',
            undefined,
            undefined,
            filterValues,
            searchParams,
            null,
            getSearchParams,
        ),
    );
}

function patientIds(result: ReturnType<typeof renderList>['result']) {
    const response = result.current.recordResponse;

    return isSuccess(response) ? response.data.map((record) => record.resource.id) : undefined;
}

describe('useResourceListPage getSearchParams', () => {
    beforeEach(async () => {
        await loginAdminUser();
    });

    it('builds the search params from the filter values instead of the default mapping', async () => {
        const { alpha, beta } = await createTestPatients();
        const filterValues: ColumnFilterValue[] = [{ column: queryColumn, value: 'Beta' }];
        const getSearchParams = vi.fn((values: ColumnFilterValue[]) => {
            const value = values.find((filterValue) => filterValue.column.id === 'query')?.value as string;

            return value ? { 'name:contains': value } : {};
        });

        const { result } = renderList(filterValues, { _id: [alpha.id, beta.id].join(',') }, getSearchParams);

        await waitFor(() => expect(patientIds(result)).toEqual([beta.id]));
        expect(getSearchParams).toHaveBeenCalledWith(filterValues);
    });

    it('keeps the default search params when getSearchParams returns nothing for the filters', async () => {
        const { alpha, beta } = await createTestPatients();
        const filterValues: ColumnFilterValue[] = [{ column: queryColumn, value: undefined }];

        const { result } = renderList(filterValues, { _id: [alpha.id, beta.id].join(',') }, () => ({}));

        await waitFor(() => expect(patientIds(result)?.sort()).toEqual([alpha.id, beta.id].sort()));
    });
});
