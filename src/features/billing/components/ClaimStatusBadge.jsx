import { Badge, StatusBadge } from '@/components/common';
import { CLAIM_STATUS_META } from '../billingConstants';

/** Insurance claim statuses (submitted / pending / approved / rejected). */
const ClaimStatusBadge = ({ status }) => {
  const meta = CLAIM_STATUS_META[status];
  if (!meta) return <StatusBadge status={status} />;
  return (
    <Badge variant={meta.variant} dot>
      {meta.label}
    </Badge>
  );
};

export default ClaimStatusBadge;
