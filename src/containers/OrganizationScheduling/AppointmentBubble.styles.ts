import styled from 'styled-components';

export const S = {
    Event: styled.div`
        padding: 0 16px;
        display: flex;
        flex-direction: column;
    `,
    EventName: styled.div`
        white-space: nowrap;
        text-overflow: ellipsis;
        overflow: hidden;
    `,
};
