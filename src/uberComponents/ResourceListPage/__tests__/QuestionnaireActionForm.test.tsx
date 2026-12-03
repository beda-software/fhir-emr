import { render } from '@testing-library/react';
import { notification } from 'antd';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { QRFProps } from 'src/components/QuestionnaireResponseForm';

import { QuestionnaireActionForm, questionnaireAction } from '../actions';

type CapturedFormProps = Partial<QRFProps> & { readOnly?: boolean };

const formProps = vi.hoisted(() => ({ current: {} as CapturedFormProps }));

vi.mock('src/components/QuestionnaireResponseForm', () => ({
    QuestionnaireResponseForm: (props: CapturedFormProps) => {
        formProps.current = props;
        return null;
    },
    ReadonlyQuestionnaireResponseForm: (props: CapturedFormProps) => {
        formProps.current = { ...props, readOnly: true };
        return null;
    },
}));

const response = {} as Parameters<NonNullable<QRFProps['onSuccess']>>[0];

describe('QuestionnaireActionForm', () => {
    beforeEach(() => {
        formProps.current = {};
        vi.restoreAllMocks();
    });

    test('notifies, reloads and closes after a submit', () => {
        const notify = vi.spyOn(notification, 'success').mockImplementation(() => undefined);
        const reload = vi.fn();
        const onClose = vi.fn();

        render(
            <QuestionnaireActionForm
                action={questionnaireAction('New', 'q1')}
                launchContextParameters={[]}
                reload={reload}
                onClose={onClose}
            />,
        );
        formProps.current.onSuccess!(response);

        expect(notify).toHaveBeenCalledTimes(1);
        expect(reload).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("a caller's onSuccess replaces only the notification", () => {
        const notify = vi.spyOn(notification, 'success').mockImplementation(() => undefined);
        const onSuccess = vi.fn();
        const reload = vi.fn();
        const onClose = vi.fn();

        render(
            <QuestionnaireActionForm
                action={questionnaireAction('New', 'q1', { extra: { qrfProps: { onSuccess } } })}
                launchContextParameters={[]}
                reload={reload}
                onClose={onClose}
            />,
        );
        formProps.current.onSuccess!(response);

        expect(notify).not.toHaveBeenCalled();
        expect(onSuccess).toHaveBeenCalledWith(response);
        expect(reload).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("cancel calls the caller's onCancel and closes", () => {
        const onCancel = vi.fn();
        const onClose = vi.fn();

        render(
            <QuestionnaireActionForm
                action={questionnaireAction('New', 'q1', { extra: { qrfProps: { onCancel } } })}
                launchContextParameters={[]}
                reload={vi.fn()}
                onClose={onClose}
            />,
        );
        formProps.current.onCancel!();

        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('passes the launch context through without a warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        render(
            <QuestionnaireActionForm
                action={questionnaireAction('New', 'q1')}
                launchContextParameters={[{ name: 'Author', valueString: 'page' }]}
                reload={vi.fn()}
                onClose={vi.fn()}
            />,
        );

        expect(formProps.current.launchContextParameters).toEqual([{ name: 'Author', valueString: 'page' }]);
        expect(warn).not.toHaveBeenCalled();
    });

    test("warns about the action's deprecated launch context and puts it under the given one", () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        render(
            <QuestionnaireActionForm
                action={questionnaireAction('Batch', 'q1', {
                    extra: {
                        qrfProps: {
                            launchContextParameters: [
                                { name: 'Extra', valueString: 'action' },
                                { name: 'Bundle', valueString: 'action' },
                            ],
                        },
                    },
                })}
                launchContextParameters={[
                    { name: 'Author', valueString: 'page' },
                    { name: 'Bundle', valueString: 'selection' },
                ]}
                reload={vi.fn()}
                onClose={vi.fn()}
            />,
        );

        expect(formProps.current.launchContextParameters).toEqual([
            { name: 'Extra', valueString: 'action' },
            { name: 'Author', valueString: 'page' },
            { name: 'Bundle', valueString: 'selection' },
        ]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain('deprecated');
    });

    test('renders the read-only form', () => {
        render(
            <QuestionnaireActionForm
                action={questionnaireAction('Details', 'q1')}
                launchContextParameters={[]}
                reload={vi.fn()}
                onClose={vi.fn()}
                readOnly
            />,
        );

        expect(formProps.current.readOnly).toBe(true);
        expect(formProps.current.onSuccess).toBeUndefined();
    });
});
