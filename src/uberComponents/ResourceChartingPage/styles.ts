import styled from 'styled-components';

import { Title } from 'src/components/Typography';

export const S = {
    Panel: styled.div`
        position: sticky;
        top: 0;
        display: flex;
        flex-direction: column;
        max-height: 100vh;
        min-height: min(100%, 100vh);
        padding: 24px 16px 16px;
        gap: 16px;
    `,
    PanelTitle: styled(Title)`
        margin: 0 !important;
    `,
    PanelItems: styled.div`
        flex: 1;
        min-height: 120px;
        overflow-y: auto;
        margin-right: -16px;
        padding-right: 16px;
    `,
    PanelFooter: styled.div`
        display: flex;
        flex-direction: column;
        gap: 8px;
    `,
};
