import { Button, ButtonProps } from 'antd';
import { useNavigate } from 'react-router-dom';

import { ModalTrigger } from 'src/components/ModalTrigger';

import { QuestionnaireActionForm } from '../../ResourceListPage/actions';
import { isCustomAction, isQuestionnaireAction } from '../../ResourceListPage/types';
import { ChartingActionType } from '../types';

interface Props {
    action: ChartingActionType;
    reload: () => void;
    buttonProps?: Pick<ButtonProps, 'type' | 'size' | 'ghost' | 'block'>;
}

export function ChartingAction({ action, reload, buttonProps }: Props) {
    const navigate = useNavigate();

    if (isCustomAction(action)) {
        return <>{action.control}</>;
    }

    const button = (
        <Button {...buttonProps} icon={action.icon}>
            <span>{action.title}</span>
        </Button>
    );

    if (isQuestionnaireAction(action)) {
        return (
            <ModalTrigger title={action.title} trigger={button} modalProps={action.extra?.modalProps}>
                {({ closeModal }) => (
                    <QuestionnaireActionForm
                        action={action}
                        launchContextParameters={[]}
                        reload={reload}
                        onClose={closeModal}
                    />
                )}
            </ModalTrigger>
        );
    }

    return (
        <Button {...buttonProps} icon={action.icon} onClick={() => navigate(action.link)}>
            <span>{action.title}</span>
        </Button>
    );
}
