import clsx from 'clsx';
import {
  Activity,
  ClipboardList,
  FileHeart,
  FlaskConical,
  HeartPulse,
  History,
  Pill,
  Ruler,
  Scan,
  Scissors,
  Syringe,
  Thermometer,
  Weight,
  Wind,
} from 'lucide-react';
import { Card, EmptyState, Skeleton, SkeletonCard } from '@/components/common';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import { humanize } from '@/utils/helpers';
import { usePatientHistory } from '../../patientHooks';
import AsyncContent from '../AsyncContent';
import styles from './PatientTabs.module.css';

const RECORD_META = {
  diagnosis: { icon: FileHeart, tone: 'danger' },
  procedure: { icon: Scissors, tone: 'purple' },
  lab: { icon: FlaskConical, tone: 'info' },
  prescription: { icon: Pill, tone: 'success' },
  vitals: { icon: Activity, tone: 'primary' },
  imaging: { icon: Scan, tone: 'warning' },
  vaccination: { icon: Syringe, tone: 'success' },
  note: { icon: ClipboardList, tone: 'neutral' },
};

const getVitals = (vitals) => [
  {
    key: 'bp',
    label: 'Blood pressure',
    value: vitals.bloodPressure,
    unit: 'mmHg',
    icon: HeartPulse,
    tone: 'danger',
  },
  {
    key: 'hr',
    label: 'Heart rate',
    value: vitals.heartRate,
    unit: 'bpm',
    icon: Activity,
    tone: 'primary',
  },
  {
    key: 'temp',
    label: 'Temperature',
    value: vitals.temperature,
    unit: '°C',
    icon: Thermometer,
    tone: 'warning',
  },
  {
    key: 'spo2',
    label: 'SpO₂',
    value: vitals.oxygenSaturation,
    unit: '%',
    icon: Wind,
    tone: 'info',
  },
  {
    key: 'weight',
    label: 'Weight',
    value: vitals.weight,
    unit: 'kg',
    icon: Weight,
    tone: 'success',
  },
  { key: 'height', label: 'Height', value: vitals.height, unit: 'cm', icon: Ruler, tone: 'purple' },
];

const HistorySkeleton = () => (
  <div className="stack">
    <div className="grid grid-2">
      <SkeletonCard lines={3} />
      <SkeletonCard lines={3} />
    </div>
    <div className="stack" aria-hidden="true">
      <Skeleton height={64} count={3} />
    </div>
  </div>
);

/** Vitals, active medications and a chronological clinical timeline. */
const PatientHistoryTab = ({ patientId }) => {
  const { data, loading, error, reload } = usePatientHistory(patientId);
  const records = data?.records ?? [];
  const medications = data?.medications ?? [];

  return (
    <AsyncContent
      loading={loading}
      error={error}
      onRetry={reload}
      hasData={Boolean(data)}
      errorTitle="Unable to load medical history"
      skeleton={<HistorySkeleton />}
    >
      {data && (
        <div className="stack">
          <div className="grid grid-2">
            <Card
              title="Latest vitals"
              subtitle={`Recorded ${formatDateTime(data.vitals?.recordedAt)}`}
            >
              {data.vitals ? (
                <div className={styles.vitals}>
                  {getVitals(data.vitals).map(({ key, label, value, unit, icon: Icon, tone }) => (
                    <div key={key} className={styles.vital}>
                      <span className={clsx(styles.vitalIcon, styles[tone])} aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div>
                        <div className={styles.vitalValue}>
                          {value ?? '—'}
                          <span className={styles.vitalUnit}>{unit}</span>
                        </div>
                        <div className={styles.vitalLabel}>{label}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState compact icon={Activity} title="No vitals recorded" />
              )}
            </Card>

            <Card
              title="Current medications"
              subtitle={`${medications.length} active prescription(s)`}
            >
              {medications.length ? (
                <ul className={styles.list}>
                  {medications.map((medication) => (
                    <li key={medication.id} className={styles.listItem}>
                      <span className={clsx(styles.vitalIcon, styles.success)} aria-hidden="true">
                        <Pill size={16} />
                      </span>
                      <div className={styles.listBody}>
                        <div className={styles.listTitle}>
                          {medication.name} <span className="text-muted">{medication.dosage}</span>
                        </div>
                        <div className={styles.listMeta}>{medication.frequency}</div>
                      </div>
                      <div className={styles.listAside}>
                        <span>Since {formatDate(medication.startedAt)}</span>
                        <span>{medication.prescribedBy}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={Pill} title="No active medications" />
              )}
            </Card>
          </div>

          <Card
            title="Clinical timeline"
            subtitle="Diagnoses, procedures, results and notes, newest first."
          >
            {records.length ? (
              <ol className={styles.timeline}>
                {records.map((record) => {
                  const meta = RECORD_META[record.type] ?? RECORD_META.note;
                  const Icon = meta.icon;
                  return (
                    <li key={record.id} className={styles.timelineItem}>
                      <span
                        className={clsx(styles.timelineIcon, styles[meta.tone])}
                        aria-hidden="true"
                      >
                        <Icon size={15} />
                      </span>
                      <div className={styles.timelineBody}>
                        <div className={styles.timelineHeader}>
                          <h3 className={styles.timelineTitle}>{record.title}</h3>
                          <time className={styles.timelineDate} dateTime={record.date}>
                            {formatDate(record.date)}
                          </time>
                        </div>
                        <p className={styles.timelineDetails}>{record.details}</p>
                        <p className={styles.timelineMeta}>
                          {humanize(record.type)} · {record.doctorName} · {record.departmentName}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <EmptyState
                compact
                icon={History}
                title="No medical history"
                description="Clinical events will appear here once recorded."
              />
            )}
          </Card>
        </div>
      )}
    </AsyncContent>
  );
};

export default PatientHistoryTab;
