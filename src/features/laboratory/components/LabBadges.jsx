import { Badge } from '@/components/common';
import { humanize } from '@/utils/helpers';
import { LAB_PRIORITY_META, RESULT_FLAG_META } from '../laboratoryConstants';
import styles from './Laboratory.module.css';

export const PriorityBadge = ({ priority }) => {
  if (!priority) return null;
  const meta = LAB_PRIORITY_META[priority] ?? { label: humanize(priority), variant: 'neutral' };
  return (
    <Badge variant={meta.variant} size="sm">
      {meta.label}
    </Badge>
  );
};

/** Result flag with icon + label (never colour alone). */
export const ResultFlagBadge = ({ flag, children }) => {
  if (!flag) return null;
  const meta = RESULT_FLAG_META[flag] ?? { label: humanize(flag), variant: 'neutral' };
  const Icon = meta.icon;
  return (
    <Badge variant={meta.variant} size="sm">
      <span className={styles.flag}>
        {Icon && <Icon size={12} aria-hidden="true" />}
        {children ?? meta.label}
      </span>
    </Badge>
  );
};
