import styled from 'styled-components';

import { Title } from 'src/components/Typography';

export const S = {
    Title: styled(Title)`
        &.ant-typography {
            margin: 0 0 16px;
            font-weight: 700;
        }
    `,
};
