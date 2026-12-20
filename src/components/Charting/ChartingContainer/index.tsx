import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Layout } from 'antd';

import { PageContainerProps } from 'src/components';
import { S as LayoutStyle } from 'src/components/BaseLayout/PageContainer/styles';

import { usePageChartingContainer } from './hooks';
import { S } from './styles';

interface PageChartingContainerProps extends PageContainerProps {
    chartingHeader?: React.ReactNode;
    chartingContent?: React.ReactNode;

    /* With `collapsed`, the title row is shown only while the charting panel is not visible */
    titleVisibility?: 'always' | 'collapsed';
}

export function PageChartingContainer(props: PageChartingContainerProps) {
    const {
        layoutVariant = 'default',
        title,
        headerContent,
        children,
        maxWidth,
        titleLeftElement,
        titleRightElement,
        chartingContent,
        chartingHeader,
        titleVisibility = 'always',
    } = props;

    const { chartingPanelActive, toggleChartingPanel } = usePageChartingContainer();

    return (
        <Layout>
            {chartingContent ? (
                <S.ChartingPanel>
                    <S.Sider width={chartingPanelActive ? '240' : '8'}>
                        <S.ChartingPanelContent $chartingPanelActive={chartingPanelActive}>
                            {chartingHeader ? chartingHeader : null}
                            {chartingContent}
                        </S.ChartingPanelContent>
                    </S.Sider>

                    <S.ChartingPanelTogglerWrapper $chartingPanelActive={chartingPanelActive}>
                        <S.ChartingPanelToggler
                            $chartingPanelActive={chartingPanelActive}
                            onClick={toggleChartingPanel}
                        >
                            {chartingPanelActive ? <LeftOutlined /> : <RightOutlined />}
                        </S.ChartingPanelToggler>
                    </S.ChartingPanelTogglerWrapper>
                </S.ChartingPanel>
            ) : null}

            <Layout>
                <LayoutStyle.HeaderContainer maxWidth={maxWidth} $variant={layoutVariant}>
                    <S.TitleRow $hidden={titleVisibility === 'collapsed' && chartingPanelActive}>
                        <LayoutStyle.HeaderLeftColumn>
                            {titleLeftElement ? (
                                titleLeftElement
                            ) : (
                                <>{title && <PageContainerTitle>{title}</PageContainerTitle>}</>
                            )}
                        </LayoutStyle.HeaderLeftColumn>
                        {titleRightElement && (
                            <LayoutStyle.HeaderRightColumn>{titleRightElement}</LayoutStyle.HeaderRightColumn>
                        )}
                    </S.TitleRow>
                    {headerContent}
                </LayoutStyle.HeaderContainer>

                <LayoutStyle.ContentContainer $variant={layoutVariant} maxWidth={maxWidth}>
                    {children}
                </LayoutStyle.ContentContainer>
            </Layout>
        </Layout>
    );
}

export function PageContainerTitle(props: React.HTMLAttributes<HTMLHeadingElement>) {
    return <LayoutStyle.Title level={3} {...props} />;
}
