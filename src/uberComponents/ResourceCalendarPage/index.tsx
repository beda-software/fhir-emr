import { t } from '@lingui/macro';
import { Button, Spin } from 'antd';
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
import { S } from './styles';
import { ResourceCalendarPageContentProps, ResourceCalendarPageProps } from './types';
import { getSelectionLaunchContext } from './utils';
import {
    HeaderNavigationAction,
    HeaderQuestionnaireAction,
    isNavigationAction,
    isQuestionnaireAction,
    RecordAction,
} from '../ResourceListPage/actions';
import { RecordType } from '../ResourceListPage/types';
import { getRecordClinicalContextDefault } from '../ResourceListPage/utils';
export { customAction, navigationAction, questionnaireAction } from '../ResourceListPage/actions';

/** A calendar page: the title, header actions and filters go to the page header */
export function ResourceCalendarPage<R extends WithId<Resource>>(props: ResourceCalendarPageProps<R>) {
    const { headerTitle: title } = props;
    const { searchBar, headerActions, body } = useResourceCalendar(props);

    return (
        <PageContainer title={title} titleRightElement={headerActions} headerContent={searchBar}>
            {body}
        </PageContainer>
    );
}

/** The calendar without a page around it, e.g. for a tab of a details page */
export function ResourceCalendarPageContent<R extends WithId<Resource>>(props: ResourceCalendarPageContentProps<R>) {
    const { searchBar, headerActions, body } = useResourceCalendar(props);

    return (
        <>
            {searchBar || headerActions.length ? (
                <S.Header>
                    <div>{searchBar}</div>
                    <div>{headerActions}</div>
                </S.Header>
            ) : null}
            {body}
        </>
    );
}

function useResourceCalendar<R extends WithId<Resource>>(props: ResourceCalendarPageContentProps<R>) {
    const { getHeaderActions, getRecordActions, getFilters, getClinicalContext, calendarOptions } = props;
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
    const getRecordLaunchContext = (record: RecordType<R>) =>
        withDefaults(getClinicalContext?.(record) ?? getRecordClinicalContextDefault(record), [filtersLaunchContext]);

    const reloadAndCloseDetails = () => {
        reload();
        eventShow.modalClose();
    };

    const renderDetailsFooter = (record: RecordType<R>) => {
        if (getRecordActions) {
            return getRecordActions(record, { reload: reloadAndCloseDetails }).map((action, index) => (
                <RecordAction
                    key={index}
                    action={action}
                    resource={record.resource}
                    reload={reloadAndCloseDetails}
                    defaultLaunchContext={getRecordLaunchContext(record)}
                />
            ));
        }

        if (questionnaireActions.edit) {
            return (
                <Button type="primary" onClick={() => eventEdit.modalOpen(record)}>
                    {t`Edit`}
                </Button>
            );
        }

        return null;
    };

    const searchBar = columnsFilterValues.length ? (
        <SearchBar
            columnsFilterValues={columnsFilterValues}
            onChangeColumnFilter={onChangeColumnFilter}
            onResetFilters={onResetFilters}
        />
    ) : null;

    const headerActions = (getHeaderActions?.() ?? []).map((action, index) => {
        if (isQuestionnaireAction(action)) {
            return (
                <React.Fragment key={index}>
                    <HeaderQuestionnaireAction
                        action={action}
                        reload={reload}
                        defaultLaunchContext={withDefaults(getClinicalContext?.(undefined) ?? [], [
                            filtersLaunchContext,
                        ])}
                    />
                </React.Fragment>
            );
        }

        if (isNavigationAction(action)) {
            return (
                <React.Fragment key={index}>
                    <HeaderNavigationAction action={action} />
                </React.Fragment>
            );
        }

        const unsupportedAction: never = action;
        console.error('Unsupported header action', unsupportedAction);

        return null;
    });

    const body = (
        <>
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
                    footer={renderDetailsFooter(eventShow.data)}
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
                />
            )}
            {eventEdit.data && questionnaireActions.edit && (
                <CalendarEventQuestionnaireAction
                    key="edit-questionnaire-action"
                    action={questionnaireActions.edit}
                    launchContext={getRecordLaunchContext(eventEdit.data)}
                    reload={reload}
                />
            )}
        </>
    );

    return { searchBar, headerActions, body };
}
