import { CaretDownFilled, CaretUpFilled } from '@ant-design/icons';
import { t, Trans } from '@lingui/macro';
import { Button, Collapse } from 'antd';
import { Bundle } from 'fhir/r4b';
import { SyntheticEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { formatError, RenderRemoteData } from '@beda.software/fhir-react';

import { Spinner } from 'src/components/Spinner';
import { Text } from 'src/components/Typography';

import { useChartingItem } from './hooks';
import { S } from './styles';
import { ChartingAction } from '../ChartingAction';
import { ChartingItem } from '../types';

interface ChartingItemsProps {
    items: ChartingItem[];
    pageBundle: Bundle;
}

export function ChartingItems({ items, pageBundle }: ChartingItemsProps) {
    return (
        <>
            {items.map((item) => (
                <ChartingItemSection key={item.key} item={item} pageBundle={pageBundle} />
            ))}
        </>
    );
}

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

function ChartingItemSection({ item, pageBundle }: { item: ChartingItem; pageBundle: Bundle }) {
    const { key, title, resourceType, getHeaderActions, emptyText, defaultOpen = false, to } = item;

    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const { recordsResponse, reload } = useChartingItem(item, pageBundle);

    const actions = isOpen ? getHeaderActions?.() ?? [] : [];

    return (
        <S.Section>
            <Collapse
                ghost
                activeKey={isOpen ? [key] : []}
                onChange={(activeKeys) => setIsOpen(activeKeys.length > 0)}
                expandIcon={({ isActive }) => (isActive ? <CaretUpFilled /> : <CaretDownFilled />)}
                items={[
                    {
                        key,
                        label: title,
                        // Events from the action's modal bubble here too and would toggle the section
                        extra: actions.length ? (
                            <S.Actions onClick={stopPropagation} onKeyDown={stopPropagation}>
                                {actions.map((action, index) => (
                                    <ChartingAction
                                        key={index}
                                        action={action}
                                        reload={reload}
                                        buttonProps={{ type: 'link', size: 'small' }}
                                    />
                                ))}
                            </S.Actions>
                        ) : null,
                        children: (
                            <S.Records>
                                <RenderRemoteData
                                    remoteData={recordsResponse}
                                    renderLoading={Spinner}
                                    renderFailure={(error) => (
                                        <Text type="danger">
                                            {t`Unable to load ${resourceType}`}: {formatError(error)}
                                        </Text>
                                    )}
                                >
                                    {(records) =>
                                        records.length ? (
                                            <>
                                                {records.map((record) => (
                                                    <div key={record.resource.id}>{item.renderItem(record)}</div>
                                                ))}
                                            </>
                                        ) : (
                                            <Text type="secondary">{emptyText ?? <Trans>None recorded</Trans>}</Text>
                                        )
                                    }
                                </RenderRemoteData>
                                {to !== undefined ? (
                                    <Button size="small" onClick={() => navigate(to)}>
                                        <span>
                                            <Trans>See all</Trans>
                                        </span>
                                    </Button>
                                ) : null}
                            </S.Records>
                        ),
                    },
                ]}
            />
        </S.Section>
    );
}
