import { Pill } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import { getRefillMeta } from '../../utils/patientPortal';
import { ListRows } from '../index';

/**
 * Active medications with dose, frequency and remaining refills.
 * @param {{ medications: object[] }} props
 */
const MedicationsCard = ({ medications = [] }) => {
  const items = medications.map((medication) => {
    const refill = getRefillMeta(medication.refillsLeft);
    return {
      id: medication.id,
      title: medication.name,
      subtitle: `${medication.dosage} · ${medication.frequency} · ${medication.prescribedBy}`,
      icon: Pill,
      tone: 'purple',
      trailing: (
        <Badge variant={refill.variant} size="sm">
          {refill.label}
        </Badge>
      ),
    };
  });

  return (
    <Card title="Active Medications" subtitle={`${medications.length} current`}>
      <ListRows
        items={items}
        label="Active medications"
        empty={{
          icon: Pill,
          title: 'No active medications',
          description: 'Prescriptions from your care team will appear here.',
        }}
      />
    </Card>
  );
};

export default MedicationsCard;
