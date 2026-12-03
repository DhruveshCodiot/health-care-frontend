import { Users } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import { ListRows } from '../index';

/**
 * Doctors and nurses involved in the patient's care.
 * @param {{ team: object[] }} props
 */
const CareTeamCard = ({ team = [] }) => (
  <Card title="Care Team">
    <ListRows
      label="Care team"
      items={team.map((member) => ({
        id: member.id,
        avatarName: member.name,
        title: member.name,
        subtitle: [member.detail, member.departmentName].filter(Boolean).join(' · '),
        trailing: (
          <Badge variant={member.role === 'Primary physician' ? 'primary' : 'neutral'} size="sm">
            {member.role}
          </Badge>
        ),
      }))}
      empty={{ icon: Users, title: 'No care team assigned' }}
    />
  </Card>
);

export default CareTeamCard;
