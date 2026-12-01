import { Trans, t } from '@lingui/macro';
import { Alert, Button, Card, Flex, Form, Input, Typography, theme } from 'antd';
import { Link, useLocation } from 'react-router-dom';

import logo from 'src/images/logo.svg';

import { usePasswordResetConfirmation, usePasswordResetRequest } from './hooks';

export function ForgetPassword() {
    const { token: themeToken } = theme.useToken();
    const { pathname, search, hash } = useLocation();
    const resetToken = new URLSearchParams(hash.slice(1)).get('token');
    const clientId = new URLSearchParams(search).get('client_id') || undefined;

    return (
        <Flex
            component="main"
            align="start"
            justify="center"
            style={{
                minHeight: '100vh',
                background: themeToken.colorBgLayout,
                padding: `${themeToken.paddingXL}px ${themeToken.padding}px`,
            }}
        >
            <Card style={{ width: '100%', maxWidth: 420 }}>
                <Flex vertical gap="middle" align="start">
                    <img src={logo} width={148} alt="Beda EMR" />
                    <Typography.Title level={1} style={{ margin: 0, fontSize: themeToken.fontSizeHeading3 }}>
                        <Trans>Reset your password</Trans>
                    </Typography.Title>
                    {resetToken ? (
                        <ConfirmPasswordReset
                            key={resetToken}
                            token={resetToken}
                            requestPath={`${pathname}${search}`}
                        />
                    ) : (
                        <RequestPasswordReset clientId={clientId} />
                    )}
                    <Link to="/signin" replace>
                        <Trans>Back to sign in</Trans>
                    </Link>
                </Flex>
            </Card>
        </Flex>
    );
}

function RequestPasswordReset({ clientId }: { clientId?: string }) {
    const { state, requestPasswordReset } = usePasswordResetRequest(clientId);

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
            <Form layout="vertical" requiredMark={false} onFinish={requestPasswordReset} style={{ width: '100%' }}>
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
            </Form>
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
