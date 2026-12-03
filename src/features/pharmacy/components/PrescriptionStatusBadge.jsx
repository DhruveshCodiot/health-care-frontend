import { Badge } from '@/components/common';
import { humanize } from '@/utils/helpers';
import { PRESCRIPTION_STATUS_META } from '../pharmacyConstants';

const PrescriptionStatusBadge = ({ status }) => {
  if (!status) return null;
  const meta = PRESCRIPTION_STATUS_META[status] ?? { label: humanize(status), variant: 'neutral' };
  return (
    <Badge variant={meta.variant} dot>
      {meta.label}
    </Badge>
  );
};

export default PrescriptionStatusBadge;
