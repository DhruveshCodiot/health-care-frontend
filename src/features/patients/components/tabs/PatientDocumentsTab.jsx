import clsx from 'clsx';
import { FileImage, FileText, FolderOpen } from 'lucide-react';
import { Badge, Card, Skeleton } from '@/components/common';
import { formatDate } from '@/utils/formatDate';
import { usePatientDocuments } from '../../patientHooks';
import { formatFileSize } from '../../patientUtils';
import AsyncContent from '../AsyncContent';
import styles from './PatientTabs.module.css';

const IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'dicom'];

const DocumentsSkeleton = () => (
  <Card title={<Skeleton width={140} height={16} />}>
    <div className="stack" aria-busy="true" aria-label="Loading documents">
      <Skeleton height={44} count={4} />
    </div>
  </Card>
);

/** Clinical documents on file (reports, imaging, consent forms). */
const PatientDocumentsTab = ({ patientId }) => {
  const { data, meta, loading, error, reload } = usePatientDocuments(patientId);
  const documents = data ?? [];

  return (
    <AsyncContent
      loading={loading}
      error={error}
      onRetry={reload}
      hasData={Boolean(data)}
      isEmpty={Boolean(data) && documents.length === 0}
      errorTitle="Unable to load documents"
      skeleton={<DocumentsSkeleton />}
      empty={{
        icon: FolderOpen,
        title: 'No documents on file',
        description: 'Lab reports, imaging and signed forms will appear here once uploaded.',
      }}
    >
      <Card title="Documents" subtitle={`${meta?.total ?? documents.length} file(s) on record`}>
        <ul className={styles.list}>
          {documents.map((document) => {
            const isImage = IMAGE_TYPES.includes(document.fileType);
            const Icon = isImage ? FileImage : FileText;
            return (
              <li key={document.id} className={styles.listItem}>
                <span
                  className={clsx(styles.vitalIcon, isImage ? styles.purple : styles.primary)}
                  aria-hidden="true"
                >
                  <Icon size={16} />
                </span>
                <div className={styles.listBody}>
                  <div className={styles.listTitle}>{document.name}</div>
                  <div className={styles.listMeta}>
                    {document.fileType.toUpperCase()} · {formatFileSize(document.size)} · Uploaded
                    by {document.uploadedBy}
                  </div>
                </div>
                <div className={styles.listAside}>
                  <Badge variant="neutral" size="sm">
                    {document.category}
                  </Badge>
                  <time dateTime={document.uploadedAt}>{formatDate(document.uploadedAt)}</time>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </AsyncContent>
  );
};

export default PatientDocumentsTab;
