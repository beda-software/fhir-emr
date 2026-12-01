import { Trans, t } from '@lingui/macro';
import { Alert, Button, Flex, Form, Input, Typography } from 'antd';
import { Link, useLocation } from 'react-router-dom';

import logo from 'src/images/logo.svg';

import { S } from './ForgetPassword.styles';
import { usePasswordResetConfirmation, usePasswordResetRequest } from './hooks';

export function ForgetPassword() {
    const { pathname, hash } = useLocation();
    const resetToken = new URLSearchParams(hash.slice(1)).get('token');

    return (
        <S.Container>
            <S.Card>
                <Flex vertical gap="middle" align="start">
                    <img src={logo} width={148} alt="Beda EMR" />
                    <S.Title level={1}>
                        <Trans>Reset your password</Trans>
                    </S.Title>
                    {resetToken ? (
                        <ConfirmPasswordReset key={resetToken} token={resetToken} requestPath={pathname} />
                    ) : (
                        <RequestPasswordReset />
                    )}
                    <Link to="/signin" replace>
                        <Trans>Back to sign in</Trans>
                    </Link>
                </Flex>
            </S.Card>
        </S.Container>
    );
}

function RequestPasswordReset() {
    const { state, requestPasswordReset } = usePasswordResetRequest();

    if (state === 'sent') {
        return (
            <Alert
                type="success"
                showIcon
                message={t`If an account exists for that email address, you’ll receive a password reset link.`}
            />
        );
    }

    return (
        <>
            <Typography.Text>
                <Trans>Enter the email address you use to sign in.</Trans>
            </Typography.Text>
            <S.Form layout="vertical" requiredMark={false} onFinish={requestPasswordReset}>
                <Form.Item
                    name="email"
                    label={t`Email`}
                    rules={[{ type: 'email', required: true, message: t`Enter a valid email address.` }]}
                >
                    <Input type="email" autoComplete="email" disabled={state === 'submitting'} />
                </Form.Item>
                <Flex vertical gap="middle">
                    {state === 'error' && (
                        <Alert type="error" showIcon message={t`Couldn’t request a reset link. Please try again.`} />
                    )}
                    <Button type="primary" htmlType="submit" loading={state === 'submitting'}>
                        <Trans>Send reset link</Trans>
                    </Button>
                </Flex>
            </S.Form>
        </>
    );
}

function ConfirmPasswordReset({ token, requestPath }: { token: string; requestPath: string }) {
    const { state, confirmPasswordReset } = usePasswordResetConfirmation(token);

    return (
        <>
            {state === 'invalid' ? (
                <Alert type="error" showIcon message={t`This reset link is invalid or has expired.`} />
            ) : (
                <>
                    <Typography.Text>
                        <Trans>Continue to choose a new password.</Trans>
                    </Typography.Text>
                    {state === 'error' && (
                        <Alert type="error" showIcon message={t`Couldn’t open the reset page. Please try again.`} />
                    )}
                    <Button type="primary" block loading={state === 'submitting'} onClick={confirmPasswordReset}>
                        <Trans>Continue</Trans>
                    </Button>
                </>
            )}
            <Link to={requestPath} replace>
                <Trans>Request a new link</Trans>
            </Link>
        </>
    );
}
