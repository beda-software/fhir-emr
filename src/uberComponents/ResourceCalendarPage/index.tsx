import { Spin } from 'antd';
import { ParametersParameter, Resource } from 'fhir/r4b';
import React from 'react';

import { mergeLaunchContextParameters } from '@beda.software/fhir-questionnaire';
import { RenderRemoteData, WithId } from '@beda.software/fhir-react';
import { isLoading } from '@beda.software/remote-data';

import { PageContainer } from 'src/components/BaseLayout/PageContainer';
import { Calendar } from 'src/components/Calendar';
import { SearchBar } from 'src/components/SearchBar';
import { useSearchBar } from 'src/components/SearchBar/hooks';

import { CalendarEventQuestionnaireAction } from './actions';
import { EventContent } from './EventContent';
import { useCalendarPage } from './hooks';
import { ResourceCalendarPageProps } from './types';
import { getSelectionLaunchContext } from './utils';
import {
    HeaderNavigationAction,
    HeaderQuestionnaireAction,
    isNavigationAction,
    isQuestionnaireAction,
} from '../ResourceListPage/actions';
import { getRecordClinicalContextDefault } from '../ResourceListPage/utils';
import { ResourceContext } from '../types';
export { customAction, navigationAction, questionnaireAction } from '../ResourceListPage/actions';

export function ResourceCalendarPage<R extends WithId<Resource>>(props: ResourceCalendarPageProps<R>) {
    const { headerTitle: title, getHeaderActions, getFilters, getClinicalContext, calendarOptions } = props;
    const defaultLaunchContext = props.defaultLaunchContext ?? [];
    const { columnsFilterValues, onChangeColumnFilter, onResetFilters } = useSearchBar(
        getFilters ? { getFilters } : { columns: [] },
    );

    const {
        calendarResponse,
        lastCalendarData,
        filtersLaunchContext,
        selection,
        setSelection,
        reload,
        eventCreate,
        eventShow,
        eventEdit,
        questionnaireActions,
    } = useCalendarPage(props, columnsFilterValues);

    const withDefaults = (...contexts: ParametersParameter[][]) =>
        contexts.reduce((merged, context) => mergeLaunchContextParameters(merged, context), defaultLaunchContext);
    const getRecordLaunchContext = (record: ResourceContext<R>) =>
        withDefaults(getClinicalContext?.(record) ?? getRecordClinicalContextDefault(record), [filtersLaunchContext]);

    return (
        <PageContainer
            title={title}
            titleRightElement={(getHeaderActions?.() ?? []).map((action, index) => {
                if (isQuestionnaireAction(action)) {
                    return (
                        <React.Fragment key={index}>
                            <HeaderQuestionnaireAction
                                action={action}
                                reload={reload}
                                defaultLaunchContext={withDefaults([filtersLaunchContext])}
                            />
                        </React.Fragment>
                    );
                } else if (isNavigationAction(action)) {
                    return (
                        <React.Fragment key={index}>
                            <HeaderNavigationAction action={action} />
                        </React.Fragment>
                    );
                } else {
                    const a: never = action;
                    console.log('Unknown action ', a);
                }
            })}
            headerContent={
                columnsFilterValues.length ? (
                    <SearchBar
                        columnsFilterValues={columnsFilterValues}
                        onChangeColumnFilter={onChangeColumnFilter}
                        onResetFilters={onResetFilters}
                    />
                ) : null
            }
        >
            {lastCalendarData ? (
                <Spin spinning={isLoading(calendarResponse)}>
                    <Calendar
                        events={lastCalendarData.events}
                        eventContent={EventContent}
                        eventClick={eventShow.modalOpen}
                        select={eventCreate.modalOpen}
                        datesSet={(arg) => setSelection({ start: arg.start, end: arg.end })}
                        initialDate={selection.start}
                        {...calendarOptions}
                        {...lastCalendarData.options}
                    />
                </Spin>
            ) : (
                <RenderRemoteData remoteData={calendarResponse}>{() => <></>}</RenderRemoteData>
            )}
            {eventShow.data && (
                <CalendarEventQuestionnaireAction
                    key="show-details-questionnaire-action"
                    action={questionnaireActions.show}
                    launchContext={getRecordLaunchContext(eventShow.data)}
                    reload={reload}
                    readOnly
                />
            )}
            {eventCreate.data && (
                <CalendarEventQuestionnaireAction
                    key="create-questionnaire-action"
                    action={questionnaireActions.create}
                    launchContext={withDefaults(getClinicalContext?.(undefined) ?? [], [
                        filtersLaunchContext,
                        getSelectionLaunchContext(eventCreate.data),
                    ])}
                    reload={reload}
                    onSuccess={eventCreate.modalClose}
                />
            )}
            {eventEdit.data && (
                <CalendarEventQuestionnaireAction
                    key="edit-questionnaire-action"
                    action={questionnaireActions.edit}
                    launchContext={getRecordLaunchContext(eventEdit.data)}
                    reload={reload}
                    onSuccess={eventEdit.modalClose}
                />
            )}
        </PageContainer>
    );
}
