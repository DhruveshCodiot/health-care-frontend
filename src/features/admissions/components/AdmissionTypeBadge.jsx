import { Badge } from '@/components/common';
import { humanize } from '@/utils/helpers';
import { ADMISSION_TYPE_META } from '../admissionConstants';

const AdmissionTypeBadge = ({ type, size = 'sm' }) => {
  if (!type) return null;
  const meta = ADMISSION_TYPE_META[type] ?? { label: humanize(type), variant: 'neutral' };
  return (
    <Badge variant={meta.variant} size={size}>
      {meta.label}
    </Badge>
  );
};

export default AdmissionTypeBadge;
