import { Spin } from 'antd';
import { FhirResource, ParametersParameter, Resource } from 'fhir/r4b';
import React from 'react';

import { RenderRemoteData, WithId } from '@beda.software/fhir-react';
import { isLoading, success } from '@beda.software/remote-data';

import { PageContainer } from 'src/components/BaseLayout/PageContainer';
import { Calendar } from 'src/components/Calendar';
import { SearchBar } from 'src/components/SearchBar';
import { useSearchBar } from 'src/components/SearchBar/hooks';

import { CalendarEventQuestionnaireAction, CreateEventQuestionnaireAction } from './actions';
import { EventContent } from './EventContent';
import { useCalendarPage } from './hooks';
import { RecordActionKind, ResourceCalendarPageProps } from './types';
import {
    HeaderNavigationAction,
    HeaderQuestionnaireAction,
    isNavigationAction,
    isQuestionnaireAction,
} from '../ResourceListPage/actions';
import { ResourceContext } from '../types';
export { customAction, navigationAction, questionnaireAction } from '../ResourceListPage/actions';

export function ResourceCalendarPage<R extends WithId<Resource>>(props: ResourceCalendarPageProps<R>) {
    const { headerTitle: title, getHeaderActions, getFilters, event, calendarOptions } = props;
    const defaultLaunchContext = props.defaultLaunchContext ?? [];
    const { columnsFilterValues, onChangeColumnFilter, onResetFilters } = useSearchBar(
        getFilters ? { getFilters } : { columns: [] },
    );

    const {
        calendarResponse,
        lastCalendarData,
        filters,
        selection,
        setSelection,
        reload,
        eventCreate,
        eventShow,
        eventEdit,
        questionnaireActions,
    } = useCalendarPage(props, columnsFilterValues);

    const getRecordLaunchContext = (record: ResourceContext<R>, kind: RecordActionKind): ParametersParameter[] => [
        ...defaultLaunchContext,
        ...(event.getRecordLaunchContext?.(record, kind) ?? [
            { name: record.resource.resourceType, resource: record.resource as FhirResource },
        ]),
    ];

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
                                defaultLaunchContext={defaultLaunchContext}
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
                    launchContext={success(getRecordLaunchContext(eventShow.data, 'show'))}
                    reload={reload}
                    readOnly
                />
            )}
            {eventCreate.data && (
                <CreateEventQuestionnaireAction
                    key="create-questionnaire-action"
                    action={questionnaireActions.create}
                    selection={eventCreate.data}
                    filters={filters}
                    defaultLaunchContext={defaultLaunchContext}
                    getCreateLaunchContext={event.getCreateLaunchContext}
                    reload={reload}
                    onSuccess={eventCreate.modalClose}
                />
            )}
            {eventEdit.data && (
                <CalendarEventQuestionnaireAction
                    key="edit-questionnaire-action"
                    action={questionnaireActions.edit}
                    launchContext={success(getRecordLaunchContext(eventEdit.data, 'edit'))}
                    reload={reload}
                    onSuccess={eventEdit.modalClose}
                />
            )}
        </PageContainer>
    );
}
