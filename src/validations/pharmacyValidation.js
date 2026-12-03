import * as Yup from 'yup';
import { MEDICINE_CATEGORIES, MEDICINE_FORMS } from '@/features/pharmacy/pharmacyConstants';
import { optionalString, requiredString } from './commonValidation';

const todayInput = () => new Date().toISOString().slice(0, 10);

const wholeNumber = (label, { min = 0, max = 1000000 } = {}) =>
  Yup.number()
    .typeError(`${label} must be a number`)
    .integer(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max.toLocaleString('en-US')}`)
    .required(`${label} is required`);

const expiryRule = () =>
  Yup.string()
    .required('Expiry date is required')
    .test('future', 'Expiry date must be in the future', (value) => !value || value > todayInput());

export const medicineSchema = Yup.object({
  name: requiredString('Medicine name', 120).min(2, 'Medicine name must be at least 2 characters'),
  genericName: requiredString('Generic name', 120),
  category: Yup.string()
    .oneOf(MEDICINE_CATEGORIES, 'Select a valid category')
    .required('Category is required'),
  form: Yup.string()
    .oneOf(MEDICINE_FORMS, 'Select a valid dosage form')
    .required('Dosage form is required'),
  strength: requiredString('Strength', 40),
  manufacturer: optionalString('Manufacturer', 120),
  supplierId: Yup.string(),
  batchNumber: optionalString('Batch number', 40),
  stock: wholeNumber('Stock'),
  reorderLevel: wholeNumber('Reorder level', { max: 100000 }),
  unitPrice: Yup.number()
    .typeError('Unit price must be a number')
    .moreThan(0, 'Unit price must be greater than 0')
    .max(100000, 'Unit price must be at most 100,000')
    .required('Unit price is required'),
  expiryDate: Yup.string().required('Expiry date is required'),
  location: optionalString('Storage location', 40),
  requiresPrescription: Yup.boolean(),
});

/** Receiving a new batch must bring a future expiry date. */
export const restockSchema = Yup.object({
  quantity: wholeNumber('Quantity', { min: 1, max: 100000 }),
  batchNumber: requiredString('Batch number', 40),
  expiryDate: expiryRule(),
  supplierId: Yup.string(),
});
