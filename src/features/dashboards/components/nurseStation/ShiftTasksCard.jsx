import { useMemo, useState } from 'react';
import clsx from 'clsx';
import Card from '@/components/common/Card';
import { Checkbox } from '@/components/common/Input';
import ProgressBar from '@/components/common/ProgressBar';
import { toTaskItems } from '../../utils/nurseStation';
import styles from './NurseStation.module.css';

/** Shift checklist; ticks are kept locally for this session. */
const ShiftTasksCard = ({ tasks, shiftLabel }) => {
  const [toggled, setToggled] = useState({});
  const { items, completed, total } = useMemo(() => toTaskItems(tasks, toggled), [tasks, toggled]);

  const toggle = (task) => setToggled((current) => ({ ...current, [task.id]: !task.done }));

  return (
    <Card title="Shift Checklist" subtitle={shiftLabel}>
      <ProgressBar
        value={completed}
        max={total || 1}
        variant="success"
        label={`${completed} of ${total} complete`}
        showValue
      />
      <ul className={styles.taskList} aria-label="Shift tasks">
        {items.map((task) => (
          <li key={task.id} className={clsx(styles.task, task.done && styles.taskDone)}>
            <Checkbox label={task.label} checked={task.done} onChange={() => toggle(task)} />
            <span className={styles.taskDue}>{task.due}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default ShiftTasksCard;
