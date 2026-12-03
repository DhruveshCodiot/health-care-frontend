import { FlaskConical, TriangleAlert } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatRelativeTime } from '@/utils/formatDate';
import { LAB_SEVERITY_META, formatLabHeadline } from '../../utils/doctor';
import { ListRows } from '../index';

const MAX_ITEMS = 6;

/**
 * Resulted labs awaiting the doctor's sign-off, critical first.
 * @param {{ reviews: object[] }} props
 */
const LabReviewList = ({ reviews = [] }) => {
  const items = reviews.slice(0, MAX_ITEMS).map((review) => {
    const meta = LAB_SEVERITY_META[review.severity] ?? LAB_SEVERITY_META.normal;
    return {
      id: review.id,
      title: review.patientName,
      subtitle: [review.testName, formatLabHeadline(review.headline)].filter(Boolean).join(' · '),
      meta: formatRelativeTime(review.completedAt),
      icon: review.severity === 'critical' ? TriangleAlert : FlaskConical,
      tone: meta.tone,
      to: buildPath(ROUTES.PATIENT_DETAILS, { id: review.patientId }),
      trailing: (
        <Badge variant={meta.variant} size="sm" dot>
          {meta.label}
        </Badge>
      ),
    };
  });

  return (
    <Card
      title="Lab Results to Review"
      subtitle={
        reviews.length > MAX_ITEMS
          ? `Showing ${MAX_ITEMS} of ${reviews.length}`
          : `${reviews.length} awaiting review`
      }
      actions={
        <Button size="sm" variant="ghost" to={ROUTES.LABORATORY}>
          Laboratory
        </Button>
      }
    >
      <ListRows
        items={items}
        label="Lab results awaiting review"
        empty={{
          icon: FlaskConical,
          title: 'All caught up',
          description: 'No resulted labs are waiting for your review.',
        }}
      />
    </Card>
  );
};

export default LabReviewList;
