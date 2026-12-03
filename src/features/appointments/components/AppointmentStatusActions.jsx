import { CalendarCheck, CheckCircle2, UserX, XCircle } from 'lucide-react';
import { Button } from '@/components/common';
import { getStatusActions } from '../appointmentUtils';

const ICONS = {
  confirm: CheckCircle2,
  complete: CalendarCheck,
  no_show: UserX,
  cancel: XCircle,
};

/**
 * Buttons for the status transitions allowed from the current status.
 * Actions with a `confirm` config are routed through `onConfirmRequest`.
 */
const AppointmentStatusActions = ({ status, pendingStatus, onChange, onConfirmRequest }) => {
  const actions = getStatusActions(status);
  if (actions.length === 0) return null;

  return actions.map((action) => (
    <Button
      key={action.key}
      variant={action.variant}
      icon={ICONS[action.key]}
      loading={pendingStatus === action.status}
      disabled={Boolean(pendingStatus) && pendingStatus !== action.status}
      onClick={() => (action.confirm ? onConfirmRequest(action) : onChange(action.status))}
    >
      {action.label}
    </Button>
  ));
};

export default AppointmentStatusActions;
