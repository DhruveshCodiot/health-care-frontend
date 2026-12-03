import { useId, useState } from 'react';
import { ClipboardList, MessageSquare } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import Tabs, { TabPanel } from '@/components/common/Tabs';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatRelativeTime } from '@/utils/formatDate';
import { ListRows } from '../index';
import styles from './Doctor.module.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'task', label: 'Tasks' },
  { key: 'message', label: 'Messages' },
];

/**
 * Doctor's to-do list and ward messages, urgent first.
 * @param {{ tasks: object[] }} props
 */
const TaskList = ({ tasks = [] }) => {
  const idPrefix = useId();
  const [filter, setFilter] = useState('all');
  const visible = filter === 'all' ? tasks : tasks.filter((task) => task.kind === filter);

  const items = visible.map((task) => ({
    id: task.id,
    title: task.title,
    subtitle: task.kind === 'message' ? `${task.from}: ${task.detail}` : task.detail,
    meta: formatRelativeTime(task.at),
    icon: task.kind === 'message' ? MessageSquare : ClipboardList,
    tone: task.priority === 'high' ? 'danger' : task.kind === 'message' ? 'info' : 'primary',
    to: task.patientId ? buildPath(ROUTES.PATIENT_DETAILS, { id: task.patientId }) : undefined,
    trailing:
      task.priority === 'high' ? (
        <Badge variant="danger" size="sm">
          Urgent
        </Badge>
      ) : null,
  }));

  return (
    <Card title="Tasks & Messages" subtitle={`${tasks.length} open items`}>
      <Tabs
        idPrefix={idPrefix}
        tabs={FILTERS.map((item) => ({
          ...item,
          count:
            item.key === 'all'
              ? tasks.length
              : tasks.filter((task) => task.kind === item.key).length,
        }))}
        active={filter}
        onChange={setFilter}
        variant="pills"
        label="Filter tasks and messages"
      />
      <TabPanel idPrefix={idPrefix} tabKey={filter} className={styles.tabPanel}>
        <ListRows
          items={items}
          label="Tasks and messages"
          empty={{ icon: ClipboardList, title: 'Nothing pending', description: 'You are all set.' }}
        />
      </TabPanel>
    </Card>
  );
};

export default TaskList;
