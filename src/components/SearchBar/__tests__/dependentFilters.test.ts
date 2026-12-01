import { act, renderHook } from '@testing-library/react';
import { Reference } from 'fhir/r4b';

import {
    applyFilterChange,
    collectDependentIds,
    findDependsOnIssues,
    getColumnDefaultValue,
    resolveFilters,
} from '../filters';
import { useSearchBar } from '../hooks';
import { GetFilters, SearchBarColumn, SearchBarColumnType } from '../types';

const stringColumn = (id: string, extra: Partial<SearchBarColumn> = {}): SearchBarColumn =>
    ({ id, type: SearchBarColumnType.STRING, placeholder: id, ...extra }) as SearchBarColumn;

const referenceColumn = (id: string, extra: Partial<SearchBarColumn> = {}): SearchBarColumn =>
    ({
        id,
        type: SearchBarColumnType.REFERENCE,
        placeholder: id,
        expression: 'HealthcareService',
        path: 'id',
        ...extra,
    }) as SearchBarColumn;

const referenceOption = (reference: string) => ({ value: { Reference: { reference } } });

const serviceAndPractitioner: GetFilters = ({ values }) => [
    referenceColumn('service'),
    referenceColumn('practitioner', {
        dependsOn: ['service'],
        expression: `PractitionerRole?service=${values['service'] ?? ''}`,
    }),
];

const valuesOf = (getFilters: GetFilters, stored: Record<string, unknown>) =>
    resolveFilters(getFilters, stored as never).columnsFilterValues.map((fv) => [fv.column.id, fv.value]);

describe('Dependent filters: defaults', () => {
    test('default values have the shape of each column type', () => {
        const reference: Reference = { reference: 'Patient/1' };
        const coding = { code: 'a', display: 'A' };

        expect(getColumnDefaultValue(stringColumn('s'))).toBeUndefined();
        expect(getColumnDefaultValue(stringColumn('s', { defaultValue: 'x' } as never))).toEqual('x');
        expect(getColumnDefaultValue(referenceColumn('r'))).toBeNull();
        expect(getColumnDefaultValue(referenceColumn('r', { defaultValue: reference } as never))).toEqual({
            value: { Reference: reference },
        });
        expect(
            getColumnDefaultValue({
                id: 'c',
                type: SearchBarColumnType.SOLIDCHOICE,
                placeholder: 'c',
                options: [coding],
                defaultValue: coding,
            }),
        ).toEqual([coding]);
        expect(
            getColumnDefaultValue({
                id: 'split',
                type: SearchBarColumnType.SPLITSTRING,
                placeholder: 'split',
                searchBehavior: 'AND',
                defaultValue: 'a b',
            }),
        ).toEqual('a b');
    });

    test('a chain of columns appearing one after another is resolved at once', () => {
        const getFilters: GetFilters = ({ values }) => [
            stringColumn('a', { defaultValue: 'a-default' } as never),
            ...(values['a'] ? [stringColumn('b', { defaultValue: 'b-default' } as never)] : []),
            ...(values['b'] ? [stringColumn('c', { defaultValue: 'c-default' } as never)] : []),
        ];

        expect(valuesOf(getFilters, {})).toEqual([
            ['a', 'a-default'],
            ['b', 'b-default'],
            ['c', 'c-default'],
        ]);
    });

    test('a column that appears after mount gets its default value', () => {
        const getFilters: GetFilters = ({ values }) => [
            stringColumn('a'),
            ...(values['a'] ? [stringColumn('b', { defaultValue: 'b-default' } as never)] : []),
        ];

        const stored = applyFilterChange(getFilters, resolveFilters(getFilters, {}).values, 'a', 'x');

        expect(stored).toEqual({ a: 'x', b: 'b-default' });
    });
});

describe('Dependent filters: clearing through dependsOn', () => {
    test('changing the parent resets the dependent filter', () => {
        let stored = resolveFilters(serviceAndPractitioner, {}).values;
        stored = applyFilterChange(serviceAndPractitioner, stored, 'service', referenceOption('HealthcareService/1'));
        stored = applyFilterChange(
            serviceAndPractitioner,
            stored,
            'practitioner',
            referenceOption('PractitionerRole/1'),
        );

        expect(stored['practitioner']).toEqual(referenceOption('PractitionerRole/1'));

        stored = applyFilterChange(serviceAndPractitioner, stored, 'service', referenceOption('HealthcareService/2'));

        expect(stored['service']).toEqual(referenceOption('HealthcareService/2'));
        expect(stored['practitioner']).toBeNull();
    });

    test('the dependent column sees the parent value', () => {
        const stored = applyFilterChange(serviceAndPractitioner, {}, 'service', referenceOption('HealthcareService/1'));
        const practitioner = resolveFilters(serviceAndPractitioner, stored).columnsFilterValues[1]!;

        expect(practitioner.column).toMatchObject({ expression: 'PractitionerRole?service=HealthcareService/1' });
    });

    test('clearing cascades through a chain A -> B -> C', () => {
        const getFilters: GetFilters = () => [
            stringColumn('a'),
            stringColumn('b', { dependsOn: ['a'] }),
            stringColumn('c', { dependsOn: ['b'] }),
            stringColumn('independent'),
        ];
        const stored = { a: '1', b: '2', c: '3', independent: '4' };

        expect(applyFilterChange(getFilters, stored, 'a', 'changed')).toEqual({
            a: 'changed',
            b: undefined,
            c: undefined,
            independent: '4',
        });
    });

    test('dependents are not cleared when the resolved value does not change', () => {
        const stored = {
            service: referenceOption('HealthcareService/1'),
            practitioner: referenceOption('PractitionerRole/1'),
        };
        // Same reference, different option object (e.g. re-selected with another display)
        const next = applyFilterChange(serviceAndPractitioner, stored, 'service', {
            value: { Reference: { reference: 'HealthcareService/1', display: 'Other display' } },
        });

        expect(next['practitioner']).toEqual(referenceOption('PractitionerRole/1'));
    });

    test('a dependent default is calculated from the new parent value', () => {
        const getFilters: GetFilters = ({ values }) => [
            stringColumn('parent'),
            stringColumn('child', { dependsOn: ['parent'], defaultValue: `default-for-${values['parent']}` } as never),
        ];
        let stored = applyFilterChange(getFilters, {}, 'parent', 'one');
        stored = applyFilterChange(getFilters, stored, 'child', 'user value');
        stored = applyFilterChange(getFilters, stored, 'parent', 'two');

        expect(stored['child']).toEqual('default-for-two');
    });
});

describe('Dependent filters: columns that disappear (drop on disappear, default on reappear)', () => {
    const getFilters: GetFilters = ({ values }) => [
        stringColumn('mode'),
        ...(values['mode'] === 'show' ? [stringColumn('extra', { defaultValue: 'extra-default' } as never)] : []),
    ];

    test('a hidden value is dropped and the column comes back with its default', () => {
        let stored = applyFilterChange(getFilters, {}, 'mode', 'show');
        stored = applyFilterChange(getFilters, stored, 'extra', 'user value');
        expect(stored['extra']).toEqual('user value');

        stored = applyFilterChange(getFilters, stored, 'mode', 'hide');
        expect(stored).toEqual({ mode: 'hide' });

        stored = applyFilterChange(getFilters, stored, 'mode', 'show');
        expect(stored['extra']).toEqual('extra-default');
    });

    test('a stored value of another type is replaced by the default', () => {
        const asReference: GetFilters = () => [referenceColumn('subject')];

        expect(valuesOf(asReference, { subject: 'plain string' })).toEqual([['subject', null]]);
    });
});

describe('Dependent filters: validation and dependsOn mistakes', () => {
    test('an invalid value leaves the state unchanged', () => {
        const getFilters: GetFilters = () => [stringColumn('a')];
        const stored = { a: 'x' };

        expect(applyFilterChange(getFilters, stored, 'a', 42 as never)).toBe(stored);
    });

    test('unknown ids and loops are reported', () => {
        const issues = findDependsOnIssues([
            stringColumn('a', { dependsOn: ['b'] }),
            stringColumn('b', { dependsOn: ['a'] }),
            stringColumn('c', { dependsOn: ['missing'] }),
        ]);

        expect(issues).toEqual([
            'SearchBar: filter "a" is part of a dependency loop',
            'SearchBar: filter "b" is part of a dependency loop',
            'SearchBar: filter "c" depends on unknown filter "missing"',
        ]);
    });

    test('clearing does not hang on a loop', () => {
        const columns = [stringColumn('a', { dependsOn: ['b'] }), stringColumn('b', { dependsOn: ['a'] })];

        expect(collectDependentIds('a', columns)).toEqual(['b']);
    });
});

describe('useSearchBar', () => {
    test('static columns behave as before', () => {
        const { result } = renderHook(() =>
            useSearchBar({ columns: [stringColumn('name', { defaultValue: 'Alec' } as never)] }),
        );

        expect(result.current.columnsFilterValues[0]!.value).toEqual('Alec');

        act(() => result.current.onChangeColumnFilter('Bob', 'name'));
        expect(result.current.columnsFilterValues[0]!.value).toEqual('Bob');

        act(() => result.current.onResetFilters());
        expect(result.current.columnsFilterValues[0]!.value).toEqual('Alec');
    });

    test('throws on a value of the wrong type, as before', () => {
        const { result } = renderHook(() => useSearchBar({ columns: [stringColumn('name')] }));

        expect(() => result.current.onChangeColumnFilter(42 as never, 'name')).toThrow();
    });

    test('dependent filters: change, clear and reset', () => {
        const { result } = renderHook(() => useSearchBar({ getFilters: serviceAndPractitioner }));
        const value = (id: string) => result.current.columnsFilterValues.find((fv) => fv.column.id === id)?.value;

        act(() => result.current.onChangeColumnFilter(referenceOption('HealthcareService/1'), 'service'));
        act(() => result.current.onChangeColumnFilter(referenceOption('PractitionerRole/1'), 'practitioner'));
        expect(value('practitioner')).toEqual(referenceOption('PractitionerRole/1'));

        act(() => result.current.onChangeColumnFilter(referenceOption('HealthcareService/2'), 'service'));
        expect(value('practitioner')).toBeNull();

        act(() => result.current.onResetFilters());
        expect(value('service')).toBeNull();
    });

    test('a column hidden by an outside condition loses its value', () => {
        const getFilters = (visible: boolean): GetFilters => {
            return () => [stringColumn('always'), ...(visible ? [stringColumn('optional')] : [])];
        };
        const { result, rerender } = renderHook(({ visible }) => useSearchBar({ getFilters: getFilters(visible) }), {
            initialProps: { visible: true },
        });

        act(() => result.current.onChangeColumnFilter('kept?', 'optional'));
        rerender({ visible: false });
        rerender({ visible: true });

        expect(result.current.columnsFilterValues.find((fv) => fv.column.id === 'optional')?.value).toBeUndefined();
    });
});
