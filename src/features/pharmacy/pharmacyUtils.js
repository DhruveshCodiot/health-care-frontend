import { toInputDate } from '@/utils/formatDate';
import { STOCK_TARGET_MULTIPLIER } from './pharmacyConstants';

/** Stock meter: colour falls from green to red as stock approaches the reorder level. */
export const getStockMeter = (medicine) => {
  const reorderLevel = Math.max(Number(medicine.reorderLevel) || 0, 1);
  const stock = Math.max(Number(medicine.stock) || 0, 0);
  const variant =
    stock <= reorderLevel ? 'danger' : stock <= reorderLevel * 2 ? 'warning' : 'success';
  return { value: stock, max: reorderLevel * STOCK_TARGET_MULTIPLIER, variant };
};

export const formatStrengthAndForm = (medicine) =>
  [medicine.form, medicine.strength && medicine.strength !== '—' ? medicine.strength : null]
    .filter(Boolean)
    .join(' · ');

/** Medicine form values -> API payload (numbers coerced, strings trimmed). */
export const buildMedicinePayload = (values) => ({
  name: values.name.trim(),
  genericName: values.genericName.trim(),
  category: values.category,
  form: values.form,
  strength: values.strength.trim(),
  manufacturer: values.manufacturer.trim() || null,
  supplierId: values.supplierId || null,
  batchNumber: values.batchNumber.trim() || null,
  stock: Number(values.stock),
  reorderLevel: Number(values.reorderLevel),
  unitPrice: Number(values.unitPrice),
  expiryDate: values.expiryDate,
  location: values.location.trim() || null,
  requiresPrescription: Boolean(values.requiresPrescription),
});

export const medicineToFormValues = (medicine) => ({
  name: medicine?.name ?? '',
  genericName: medicine?.genericName ?? '',
  category: medicine?.category ?? '',
  form: medicine?.form ?? '',
  strength: medicine?.strength ?? '',
  manufacturer: medicine?.manufacturer ?? '',
  supplierId: medicine?.supplierId ?? '',
  batchNumber: medicine?.batchNumber ?? '',
  stock: medicine?.stock ?? '',
  reorderLevel: medicine?.reorderLevel ?? '',
  unitPrice: medicine?.unitPrice ?? '',
  expiryDate: medicine?.expiryDate ? toInputDate(medicine.expiryDate) : '',
  location: medicine?.location ?? '',
  requiresPrescription: medicine?.requiresPrescription ?? true,
});

/** Default order size: top stock back up to twice the reorder level (at least one reorder level). */
export const suggestedRestockQuantity = (medicine) => {
  const reorderLevel = Number(medicine.reorderLevel) || 0;
  const usable = medicine.isExpired ? 0 : Number(medicine.stock) || 0;
  return Math.max(reorderLevel * 2 - usable, reorderLevel, 1);
};

export const buildRestockPayload = (values) => ({
  quantity: Number(values.quantity),
  batchNumber: values.batchNumber.trim(),
  expiryDate: values.expiryDate,
  supplierId: values.supplierId || null,
});

export const prescriptionItemsSummary = (items = []) =>
  items.map((item) => item.medicineName).join(', ');
