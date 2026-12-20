import styled, { css } from 'styled-components';

type Direction = 'column' | 'row';

const layout = css<{ $direction: Direction }>`
    display: flex;
    flex-direction: ${({ $direction }) => $direction};
    ${({ $direction }) =>
        $direction === 'row' &&
        css`
            flex-wrap: wrap;
            align-items: center;
        `}
`;

export const S = {
    Summary: styled.div<{ $direction: Direction }>`
        ${layout}
        gap: 8px 24px;
    `,
    Item: styled.div<{ $direction: Direction }>`
        ${layout}
        gap: 8px 16px;
    `,
    Detail: styled.div`
        display: flex;
        align-items: baseline;
        gap: 8px;
        overflow-wrap: anywhere;

        .anticon {
            color: ${({ theme }) => theme.neutral.secondaryText};
        }
    `,
    Action: styled.div`
        .ant-btn-link {
            padding: 0;
        }
    `,
};
