import { UserPlus } from 'lucide-react';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatRelativeTime } from '@/utils/formatDate';
import { capitalize } from '@/utils/helpers';
import { ListRows } from '../index';

/**
 * Newest patient registrations.
 * @param {{ patients: object[] }} props
 */
const RecentRegistrations = ({ patients = [] }) => (
  <Card
    title="Recent Registrations"
    actions={
      <Button size="sm" variant="ghost" to={ROUTES.PATIENTS}>
        All patients
      </Button>
    }
  >
    <ListRows
      label="Recent registrations"
      items={patients.map((patient) => ({
        id: patient.id,
        avatarName: patient.name,
        title: patient.name,
        subtitle: [
          patient.id,
          capitalize(patient.gender),
          `${patient.age} yrs`,
          patient.insuranceProvider,
        ]
          .filter(Boolean)
          .join(' · '),
        meta: formatRelativeTime(patient.createdAt),
        to: buildPath(ROUTES.PATIENT_DETAILS, { id: patient.id }),
      }))}
      empty={{ icon: UserPlus, title: 'No registrations yet' }}
    />
  </Card>
);

export default RecentRegistrations;
