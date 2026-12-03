import * as Yup from 'yup';
import { requiredSelect } from './commonValidation';

const MAX_LINE_ITEMS = 30;
const MAX_UNIT_PRICE = 1_000_000;

const money = (label) =>
  Yup.number()
    .typeError(`${label} must be a number`)
    .min(0, `${label} cannot be negative`)
    .max(MAX_UNIT_PRICE, `${label} is too large`)
    .required(`${label} is required`);

export const invoiceLineItemSchema = Yup.object({
  description: Yup.string()
    .trim()
    .max(160, 'Description must be at most 160 characters')
    .required('Description is required'),
  quantity: Yup.number()
    .typeError('Quantity must be a number')
    .integer('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(999, 'Quantity must be at most 999')
    .required('Quantity is required'),
  unitPrice: money('Unit price'),
});

export const invoiceSchema = Yup.object({
  patientId: requiredSelect('Patient'),
  departmentId: Yup.string(),
  issuedAt: Yup.date().typeError('Enter a valid issue date').required('Issue date is required'),
  dueDate: Yup.date()
    .typeError('Enter a valid due date')
    .required('Due date is required')
    .min(Yup.ref('issuedAt'), 'Due date cannot be before the issue date'),
  items: Yup.array()
    .of(invoiceLineItemSchema)
    .min(1, 'Add at least one line item')
    .max(MAX_LINE_ITEMS, `An invoice can have at most ${MAX_LINE_ITEMS} line items`),
  discountPercent: Yup.number()
    .typeError('Discount must be a number')
    .min(0, 'Discount cannot be negative')
    .max(100, 'Discount cannot exceed 100%'),
  taxRate: Yup.number()
    .typeError('Tax rate must be a number')
    .min(0, 'Tax rate cannot be negative')
    .max(50, 'Tax rate cannot exceed 50%'),
  notes: Yup.string().trim().max(500, 'Notes must be at most 500 characters'),
});

export const emptyLineItem = () => ({ description: '', quantity: 1, unitPrice: '' });

/**
 * @param {{ today: string, dueDate: string, taxRate: number, discountPercent: number }} defaults
 */
export const createInvoiceInitialValues = ({ today, dueDate, taxRate, discountPercent }) => ({
  patientId: '',
  departmentId: '',
  issuedAt: today,
  dueDate,
  items: [emptyLineItem()],
  discountPercent,
  taxRate,
  notes: '',
});

/** Payment schema depends on the invoice's outstanding balance. */
export const createPaymentSchema = (balance) =>
  Yup.object({
    amount: Yup.number()
      .typeError('Amount must be a number')
      .moreThan(0, 'Amount must be greater than zero')
      .max(balance, 'Amount cannot exceed the outstanding balance')
      .required('Amount is required'),
    method: requiredSelect('Payment method'),
    reference: Yup.string()
      .trim()
      .max(60, 'Reference must be at most 60 characters')
      .when('method', {
        is: (method) => method === 'card' || method === 'bank_transfer',
        then: (schema) => schema.required('Reference is required for card and bank transfers'),
      }),
    paidAt: Yup.date()
      .typeError('Enter a valid payment date')
      .required('Payment date is required')
      .max(new Date(Date.now() + 24 * 60 * 60 * 1000), 'Payment date cannot be in the future'),
    notes: Yup.string().trim().max(300, 'Notes must be at most 300 characters'),
  });

export const createPaymentInitialValues = ({ balance, today }) => ({
  amount: balance,
  method: '',
  reference: '',
  paidAt: today,
  notes: '',
});
