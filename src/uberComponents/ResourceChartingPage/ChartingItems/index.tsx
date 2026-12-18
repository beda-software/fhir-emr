import { CaretDownFilled, CaretUpFilled, ExportOutlined } from '@ant-design/icons';
import { t, Trans } from '@lingui/macro';
import { Collapse, Tooltip } from 'antd';
import { SyntheticEvent, useState } from 'react';
import { Link } from 'react-router-dom';

import { formatError, RenderRemoteData } from '@beda.software/fhir-react';

import { Spinner } from 'src/components/Spinner';
import { Text } from 'src/components/Typography';

import { useChartingItem } from './hooks';
import { S } from './styles';
import { ChartingAction } from '../ChartingAction';
import { ChartingItem } from '../types';

interface ChartingItemsProps {
    items: ChartingItem[];
}

export function ChartingItems({ items }: ChartingItemsProps) {
    return (
        <>
            {items.map((item) => (
                <ChartingItemSection key={item.key} item={item} />
            ))}
        </>
    );
}

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

function ChartingItemSection({ item }: { item: ChartingItem }) {
    const { key, title, resourceType, getHeaderActions, emptyText, defaultOpen = false, to } = item;

    const [isOpen, setIsOpen] = useState(defaultOpen);
    const { recordsResponse, reload } = useChartingItem(item);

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
                        label: (
                            <S.Title>
                                {title}
                                {to !== undefined ? <OpenAllLink title={title} to={to} /> : null}
                            </S.Title>
                        ),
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
                            </S.Records>
                        ),
                    },
                ]}
            />
        </S.Section>
    );
}

function OpenAllLink({ title, to }: { title: string; to: string }) {
    const name = title.toLowerCase();
    const label = t`Open all ${name} in a tab`;

    return (
        <Tooltip title={label}>
            <Link to={to} aria-label={label} onClick={stopPropagation} onKeyDown={stopPropagation}>
                <ExportOutlined />
            </Link>
        </Tooltip>
    );
}
