import { Card, Skeleton } from '@/components/common';

/** Placeholder for a form that is waiting for its record to load. */
const FormSkeleton = ({ sections = 2, fields = 6 }) => (
  <div className="stack" aria-busy="true" aria-label="Loading form">
    {Array.from({ length: sections }, (_, section) => (
      <Card key={section} title={<Skeleton width={180} height={16} />}>
        <div className="form-grid">
          {Array.from({ length: fields }, (__, field) => (
            <div key={field} className="stack" style={{ gap: 8 }}>
              <Skeleton width="35%" height={12} />
              <Skeleton height={40} radius="var(--radius-sm)" />
            </div>
          ))}
        </div>
      </Card>
    ))}
  </div>
);

export default FormSkeleton;
