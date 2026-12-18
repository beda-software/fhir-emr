import { Trans } from '@lingui/macro';
import { Patient } from 'fhir/r4b';
import { useNavigate, useParams } from 'react-router-dom';

import { WithId } from '@beda.software/fhir-react';

import { useCloseTab } from 'src/uberComponents/ResourceDetailPage';

import { useDocumentName } from './hooks';
import { PatientDocumentDetails } from '../PatientDocumentDetails';

interface PatientDocumentTabProps {
    patient: WithId<Patient>;
    reload: () => void;
}

/** Content of the `documents/:qrId` tab */
export function PatientDocumentTab({ patient, reload }: PatientDocumentTabProps) {
    const { qrId } = useParams<{ qrId: string }>();
    const navigate = useNavigate();
    const closeTab = useCloseTab();

    const openDocument = () => navigate('.', { replace: true });

    return (
        <PatientDocumentDetails
            patient={patient}
            onEditSuccess={() => {
                reload();
                openDocument();
            }}
            onEditCancel={openDocument}
            onDelete={() => {
                reload();
                closeTab(`documents/${qrId}`);
            }}
        />
    );
}

export function PatientDocumentTabLabel({ qrId }: { qrId: string }) {
    const name = useDocumentName(qrId);

    return <>{name ?? <Trans>Document</Trans>}</>;
}
