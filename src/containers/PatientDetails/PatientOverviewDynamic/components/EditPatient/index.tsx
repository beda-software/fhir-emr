import { t, Trans } from '@lingui/macro';
import { notification } from 'antd';
import { useCallback } from 'react';

import { questionnaireIdLoader } from '@beda.software/fhir-questionnaire';
import { FormWrapperProps } from '@beda.software/fhir-questionnaire/components';

import { QuestionnaireResponseForm } from 'src/components';
import { FormWrapper } from 'src/components/FormWrapper';
import { ModalTrigger } from 'src/components/ModalTrigger';
import { usePatientReload } from 'src/containers/PatientDetails/Dashboard/contexts';
import { S } from 'src/containers/PatientDetails/PatientOverviewDynamic/PatientOverview.styles';
import { getCurrentLocale } from 'src/services/i18n';

export function EditPatient(props: { reload?: () => void }) {
    const patientReload = usePatientReload();
    const reload = props.reload ?? patientReload;

    return (
        <ModalTrigger
            title={t`Edit patient`}
            trigger={
                <S.EditButton type="link">
                    <Trans>Edit</Trans>
                </S.EditButton>
            }
        >
            {({ closeModal }) => <EditPatientForm reload={reload} closeModal={closeModal} />}
        </ModalTrigger>
    );
}

function EditPatientForm(props: { reload: () => void; closeModal: () => void }) {
    const { reload, closeModal } = props;

    const formWrapper = useCallback(
        (wrapperProps: FormWrapperProps) => <FormWrapper {...wrapperProps} onCancel={closeModal} />,
        [closeModal],
    );

    return (
        <QuestionnaireResponseForm
            language={getCurrentLocale()}
            questionnaireLoader={questionnaireIdLoader('patient-edit')}
            onSuccess={() => {
                notification.success({ message: t`Patient saved` });
                reload();
                closeModal();
            }}
            FormWrapper={formWrapper}
        />
    );
}
