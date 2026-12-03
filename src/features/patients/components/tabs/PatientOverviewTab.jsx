import { Badge, Card } from '@/components/common';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import { formatAddress, formatAge, formatGender } from '../../patientUtils';
import styles from './PatientTabs.module.css';

const DetailList = ({ items }) => (
  <dl className="detail-list">
    {items.map(({ label, value, mono, wide }) => (
      <div key={label} className={wide ? styles.wide : undefined}>
        <dt>{label}</dt>
        <dd className={mono ? 'mono' : undefined}>{value || '—'}</dd>
      </div>
    ))}
  </dl>
);

const TagGroup = ({ items, variant, emptyLabel }) =>
  items?.length ? (
    <div className={styles.tags}>
      {items.map((item) => (
        <Badge key={item} variant={variant}>
          {item}
        </Badge>
      ))}
    </div>
  ) : (
    <p className="text-muted">{emptyLabel}</p>
  );

/** Demographics, contact, care team, insurance and medical summary. */
const PatientOverviewTab = ({ patient }) => (
  <div className="grid grid-2">
    <Card title="Personal information">
      <DetailList
        items={[
          { label: 'First name', value: patient.firstName },
          { label: 'Last name', value: patient.lastName },
          { label: 'Gender', value: formatGender(patient.gender) },
          { label: 'Age', value: formatAge(patient.age) },
          { label: 'Date of birth', value: formatDate(patient.dateOfBirth) },
          { label: 'Blood group', value: patient.bloodGroup },
        ]}
      />
    </Card>

    <Card title="Contact details">
      <DetailList
        items={[
          { label: 'Phone', value: patient.phone, mono: true },
          { label: 'Email', value: patient.email },
          { label: 'Address', value: formatAddress(patient.address), wide: true },
        ]}
      />
    </Card>

    <Card title="Care team">
      <DetailList
        items={[
          { label: 'Assigned doctor', value: patient.doctorName },
          { label: 'Department', value: patient.departmentName },
          {
            label: 'Admitted',
            value: patient.admittedAt ? formatDateTime(patient.admittedAt) : 'Not admitted',
          },
          { label: 'Last visit', value: formatDate(patient.lastVisit) },
          { label: 'Registered', value: formatDate(patient.createdAt) },
          { label: 'Last updated', value: formatDateTime(patient.updatedAt) },
        ]}
      />
    </Card>

    <Card title="Emergency contact">
      <DetailList
        items={[
          { label: 'Name', value: patient.emergencyContact?.name },
          { label: 'Relationship', value: patient.emergencyContact?.relation },
          { label: 'Phone', value: patient.emergencyContact?.phone, mono: true },
        ]}
      />
    </Card>

    <Card title="Medical summary">
      <div className={styles.summary}>
        <div>
          <h3 className={styles.label}>Allergies</h3>
          <TagGroup items={patient.allergies} variant="danger" emptyLabel="No known allergies" />
        </div>
        <div>
          <h3 className={styles.label}>Chronic conditions</h3>
          <TagGroup
            items={patient.conditions}
            variant="warning"
            emptyLabel="No chronic conditions recorded"
          />
        </div>
      </div>
    </Card>

    <Card title="Insurance">
      <DetailList
        items={[
          { label: 'Provider', value: patient.insuranceProvider },
          { label: 'Policy number', value: patient.insuranceNumber, mono: true },
        ]}
      />
    </Card>
  </div>
);

export default PatientOverviewTab;
