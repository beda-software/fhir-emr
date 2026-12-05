import { PlusOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { ParametersParameter, Reference } from 'fhir/r4b';
import { useState } from 'react';

import { parseFHIRReference } from '@beda.software/fhir-react';

import { Modal } from 'src/components/Modal';
import { inMemorySaveService, persistSaveService } from 'src/hooks/questionnaire-response-form-data';

import { questionnaireAction, QuestionnaireActionForm } from '../ResourceListPage/actions';

export interface QuestionnaireModalProps {
    questionnaire: Reference;
    subject?: Reference;
    launchContextParameters?: ParametersParameter[];
    onSuccess?: () => void;
}

export function QuestionanireModal({
    questionnaire,
    subject,
    launchContextParameters,
    onSuccess,
}: QuestionnaireModalProps) {
    const [isModalVisible, setIsModalVisible] = useState(false);
    const title = questionnaire.display ?? questionnaire.reference ?? 'N/A';
    const questionnaireId = parseFHIRReference(questionnaire).id!;

    const action = questionnaireAction(title, questionnaireId, {
        extra: {
            qrfProps: {
                initialQuestionnaireResponse: { questionnaire: questionnaireId, subject },
                questionnaireResponseSaveService:
                    typeof subject === 'undefined' ? inMemorySaveService : persistSaveService,
            },
        },
    });

    return (
        <>
            <Button icon={<PlusOutlined />} type="primary" onClick={() => setIsModalVisible(true)}>
                <span>{title}</span>
            </Button>
            <Modal
                title={title}
                open={isModalVisible}
                onCancel={() => setIsModalVisible(false)}
                footer={null}
                destroyOnClose
                maskClosable={false}
            >
                <QuestionnaireActionForm
                    action={action}
                    launchContextParameters={launchContextParameters ?? []}
                    reload={() => onSuccess?.()}
                    onClose={() => setIsModalVisible(false)}
                />
            </Modal>
        </>
    );
}
