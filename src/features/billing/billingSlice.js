import { createCrudSlice } from '@/app/createCrudSlice';
import { invoiceService } from './billingService';

/** Invoices are cached globally because the dashboard, patient profile and billing pages share them. */
export const invoiceCrud = createCrudSlice({ name: 'billing', service: invoiceService });

export const {
  fetchList: fetchInvoices,
  fetchById: fetchInvoiceById,
  createItem: createInvoice,
  updateItem: updateInvoice,
  deleteItem: deleteInvoice,
} = invoiceCrud.thunks;

export const { selectState: selectBillingState } = invoiceCrud.selectors;

export default invoiceCrud.reducer;
