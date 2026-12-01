import { Card, Form, Typography } from 'antd';
import styled from 'styled-components';

export const S = {
    Container: styled.main`
        min-height: 100vh;
        display: flex;
        align-items: start;
        justify-content: center;
        background-color: ${({ theme }) => theme.antdTheme?.colorBgLayout};
        padding: ${({ theme }) => theme.antdTheme?.paddingXL}px ${({ theme }) => theme.antdTheme?.padding}px;
    `,
    Card: styled(Card)`
        width: 100%;
        max-width: 420px;
    `,
    Title: styled(Typography.Title)`
        && {
            margin: 0;
            font-size: ${({ theme }) => theme.antdTheme?.fontSizeHeading3}px;
        }
    `,
    Form: styled(Form<{ email: string }>)`
        width: 100%;
    `,
};
