import styled from 'styled-components';

export const S = {
    Section: styled.div`
        border-top: 1px solid ${({ theme }) => theme.neutral.dividers};

        .ant-collapse > .ant-collapse-item > .ant-collapse-header {
            padding: 16px 0;
            align-items: center;
        }

        .ant-collapse-header-text {
            font-weight: 600;
        }

        .ant-collapse > .ant-collapse-item > .ant-collapse-content > .ant-collapse-content-box {
            padding: 0 0 16px;
        }
    `,
    Title: styled.span`
        display: inline-flex;
        align-items: center;
        gap: 8px;
    `,
    Actions: styled.div`
        display: flex;
        gap: 8px;

        .ant-btn-link {
            padding: 0;
        }
    `,
    Records: styled.div`
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        overflow-wrap: anywhere;
    `,
};
