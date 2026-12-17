import { ReactNode } from 'react';

import { getFirstParameter, useClinicalContext } from '@beda.software/fhir-questionnaire';

import { S } from './styles';
import { ChartingAction } from '../ChartingAction';
import { ChartingActionType, ClinicalContextItem } from '../types';

interface ChartingSummaryProps {
    items: ClinicalContextItem[];
    actions: ChartingActionType[];
    reload: () => void;
    direction: 'column' | 'row';
}

export function ChartingSummary({ items, actions, reload, direction }: ChartingSummaryProps) {
    const { parameters } = useClinicalContext();

    return (
        <S.Summary $direction={direction}>
            {items.map(({ name, render }) => {
                const resource = getFirstParameter(parameters, name)?.resource;

                // The context might have a placeholder without an id, e.g. when there is no encounter
                return resource?.id ? (
                    <S.Item key={name} $direction={direction}>
                        {render(resource)}
                    </S.Item>
                ) : null;
            })}
            {actions.map((action, index) => (
                <S.Action key={index}>
                    <ChartingAction action={action} reload={reload} buttonProps={{ type: 'link', size: 'small' }} />
                </S.Action>
            ))}
        </S.Summary>
    );
}

interface ChartingDetailProps {
    icon?: ReactNode;
    children?: ReactNode;
}

/** A line of `clinicalContextItems`, for example the phone number. Renders nothing without a value. */
export function ChartingDetail({ icon, children }: ChartingDetailProps) {
    if (!children) {
        return null;
    }

    return (
        <S.Detail>
            {icon}
            <span>{children}</span>
        </S.Detail>
    );
}
