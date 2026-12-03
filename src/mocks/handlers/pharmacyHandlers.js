import { http } from 'msw';
import { STOCK_STATUS } from '@/constants/status';
import { isSameDay } from '@/utils/formatDate';
import { createCrudHandlers } from '../crud';
import { decorateMedicine, medicines, prescriptions, suppliers } from '../data/pharmacy';
import { findById } from '../db';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  notFound,
  ok,
  queryCollection,
  unauthorized,
  validationError,
} from '../utils';

const BASE = '/pharmacy';
const MEDICINES = `${BASE}/medicines`;
const PRESCRIPTIONS = `${BASE}/prescriptions`;
const SUPPLIERS = `${BASE}/suppliers`;

const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const isValidDate = (value) => Boolean(value) && !Number.isNaN(new Date(value).getTime());
const todayIso = () => new Date().toISOString().slice(0, 10);

/** Inventory "views" used by the Low Stock / Expired tabs. */
const VIEW_FILTERS = {
  low_stock: (medicine) => medicine.isLowStock && !medicine.isExpired,
  expired: (medicine) => medicine.isExpired,
  expiring_soon: (medicine) => medicine.isExpiringSoon,
};

const validateMedicine = (payload = {}) => {
  const errors = [];
  const required = [
    ['name', 'Medicine name'],
    ['genericName', 'Generic name'],
    ['category', 'Category'],
    ['form', 'Dosage form'],
    ['strength', 'Strength'],
  ];
  required.forEach(([field, label]) => {
    if (!String(payload[field] ?? '').trim())
      errors.push({ field, message: `${label} is required` });
  });
  const name = String(payload.name ?? '')
    .trim()
    .toLowerCase();
  const strength = String(payload.strength ?? '')
    .trim()
    .toLowerCase();
  const duplicate = medicines.find(
    (medicine) =>
      medicine.id !== payload.id &&
      medicine.name.toLowerCase() === name &&
      medicine.strength.toLowerCase() === strength,
  );
  if (name && duplicate)
    errors.push({
      field: 'name',
      message: 'A medicine with this name and strength already exists',
    });
  if (!Number.isInteger(Number(payload.stock)) || Number(payload.stock) < 0) {
    errors.push({ field: 'stock', message: 'Stock must be a whole number of 0 or more' });
  }
  if (!Number.isInteger(Number(payload.reorderLevel)) || Number(payload.reorderLevel) < 0) {
    errors.push({
      field: 'reorderLevel',
      message: 'Reorder level must be a whole number of 0 or more',
    });
  }
  if (!(Number(payload.unitPrice) > 0))
    errors.push({ field: 'unitPrice', message: 'Unit price must be greater than 0' });
  if (!isValidDate(payload.expiryDate))
    errors.push({ field: 'expiryDate', message: 'Expiry date is required' });
  if (payload.supplierId && !findById('suppliers', payload.supplierId)) {
    errors.push({ field: 'supplierId', message: 'Selected supplier does not exist' });
  }
  return errors;
};

const prepareMedicine = (payload) => {
  const supplier = payload.supplierId ? findById('suppliers', payload.supplierId) : null;
  return {
    ...payload,
    name: String(payload.name).trim(),
    genericName: String(payload.genericName).trim(),
    strength: String(payload.strength).trim(),
    stock: Number(payload.stock),
    reorderLevel: Number(payload.reorderLevel),
    unitPrice: Number(payload.unitPrice),
    supplierName: supplier?.name ?? null,
  };
};

const buildSummary = () => {
  const now = Date.now();
  const decorated = medicines.map((medicine) => decorateMedicine(medicine, now));
  return {
    totalMedicines: decorated.length,
    lowStock: decorated.filter(VIEW_FILTERS.low_stock).length,
    outOfStock: decorated.filter((medicine) => medicine.stockStatus === STOCK_STATUS.OUT_OF_STOCK)
      .length,
    expiringSoon: decorated.filter(VIEW_FILTERS.expiring_soon).length,
    expired: decorated.filter(VIEW_FILTERS.expired).length,
    inventoryValue:
      Math.round(decorated.reduce((sum, medicine) => sum + medicine.stockValue, 0) * 100) / 100,
    todaysPrescriptions: prescriptions.filter((rx) => isSameDay(rx.prescribedAt, now)).length,
    pendingPrescriptions: prescriptions.filter((rx) => rx.status === 'pending').length,
    activeSuppliers: suppliers.filter((supplier) => supplier.status === 'active').length,
  };
};

const withSupplierStats = (supplier) => ({
  ...supplier,
  medicinesCount: medicines.filter((medicine) => medicine.supplierId === supplier.id).length,
});

export const pharmacyHandlers = [
  http.get(apiUrl(`${BASE}/summary`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    return ok(buildSummary(), { message: 'Pharmacy summary fetched' });
  }),

  // ---------- Medicines ----------
  http.get(apiUrl(MEDICINES), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const now = Date.now();
    let items = medicines.map((medicine) => decorateMedicine(medicine, now));
    const view = VIEW_FILTERS[searchParams.get('view')];
    if (view) items = items.filter(view);
    const { data, meta } = queryCollection(items, searchParams, {
      searchFields: ['name', 'genericName', 'id', 'batchNumber', 'manufacturer', 'category'],
      filterFields: ['category', 'form', 'stockStatus', 'supplierId'],
      defaultSort: { field: 'name', order: 'asc' },
    });
    return ok(data, { meta, message: 'Medicine list fetched successfully' });
  }),

  http.post(apiUrl(`${MEDICINES}/:id/restock`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const medicine = findById('medicines', params.id);
    if (!medicine) return notFound('Medicine');
    const payload = await request.json();
    const errors = [];
    const quantity = Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
      errors.push({
        field: 'quantity',
        message: 'Quantity must be a whole number between 1 and 100,000',
      });
    }
    if (!String(payload.batchNumber ?? '').trim())
      errors.push({ field: 'batchNumber', message: 'Batch number is required' });
    if (!isValidDate(payload.expiryDate))
      errors.push({ field: 'expiryDate', message: 'Expiry date is required' });
    else if (payload.expiryDate <= todayIso()) {
      errors.push({ field: 'expiryDate', message: 'Expiry date must be in the future' });
    }
    if (payload.supplierId && !findById('suppliers', payload.supplierId)) {
      errors.push({ field: 'supplierId', message: 'Selected supplier does not exist' });
    }
    if (errors.length) return validationError(errors);

    const supplier = payload.supplierId ? findById('suppliers', payload.supplierId) : null;
    // Expired stock is written off when a fresh batch arrives.
    const carriedOver = new Date(medicine.expiryDate) < new Date() ? 0 : medicine.stock;
    Object.assign(medicine, {
      stock: carriedOver + quantity,
      batchNumber: payload.batchNumber.trim(),
      expiryDate: payload.expiryDate,
      ...(supplier ? { supplierId: supplier.id, supplierName: supplier.name } : {}),
      lastRestockedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return ok(decorateMedicine(medicine), { message: 'Medicine restocked successfully' });
  }),

  http.get(apiUrl(`${MEDICINES}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const medicine = findById('medicines', params.id);
    return medicine
      ? ok(decorateMedicine(medicine), { message: 'Medicine fetched successfully' })
      : notFound('Medicine');
  }),

  http.delete(apiUrl(`${MEDICINES}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const index = medicines.findIndex((medicine) => medicine.id === params.id);
    if (index < 0) return notFound('Medicine');
    const inUse = prescriptions.some(
      (rx) => rx.status === 'pending' && rx.items.some((item) => item.medicineId === params.id),
    );
    if (inUse)
      return fail(409, 'This medicine is on a pending prescription and cannot be deleted.');
    medicines.splice(index, 1);
    return ok({ id: params.id }, { message: 'Medicine deleted successfully' });
  }),

  // ---------- Prescriptions ----------
  http.get(apiUrl(PRESCRIPTIONS), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const { data, meta } = queryCollection(prescriptions, searchParams, {
      searchFields: ['id', 'patientName', 'doctorName', 'patientId'],
      filterFields: ['status', 'doctorId', 'patientId'],
      dateField: 'prescribedAt',
      defaultSort: { field: 'prescribedAt', order: 'desc' },
    });
    return ok(data, { meta, message: 'Prescriptions fetched successfully' });
  }),

  http.post(apiUrl(`${PRESCRIPTIONS}/:id/dispense`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const prescription = findById('prescriptions', params.id);
    if (!prescription) return notFound('Prescription');
    if (prescription.status !== 'pending')
      return fail(409, 'Only pending prescriptions can be dispensed.');

    const now = new Date();
    for (const item of prescription.items) {
      const medicine = findById('medicines', item.medicineId);
      if (!medicine) return fail(409, `${item.medicineName} is no longer in the formulary.`);
      if (new Date(medicine.expiryDate) < now) {
        return fail(409, `${item.medicineName} stock has expired. Restock before dispensing.`);
      }
      if (medicine.stock < item.quantity) {
        return fail(
          409,
          `Insufficient stock for ${item.medicineName} (needs ${item.quantity}, ${medicine.stock} available).`,
        );
      }
    }
    prescription.items.forEach((item) => {
      const medicine = findById('medicines', item.medicineId);
      medicine.stock -= item.quantity;
      medicine.updatedAt = now.toISOString();
    });
    Object.assign(prescription, {
      status: 'dispensed',
      dispensedAt: now.toISOString(),
      dispensedBy: 'Pharmacy Desk',
    });
    return ok(prescription, { message: 'Prescription dispensed successfully' });
  }),

  http.get(apiUrl(`${PRESCRIPTIONS}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const prescription = findById('prescriptions', params.id);
    return prescription
      ? ok(prescription, { message: 'Prescription fetched successfully' })
      : notFound('Prescription');
  }),

  // ---------- Suppliers ----------
  http.get(apiUrl(SUPPLIERS), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const { data, meta } = queryCollection(suppliers.map(withSupplierStats), searchParams, {
      searchFields: ['name', 'contactPerson', 'city', 'email', 'id'],
      filterFields: ['status'],
      defaultSort: { field: 'name', order: 'asc' },
    });
    return ok(data, { meta, message: 'Suppliers fetched successfully' });
  }),

  ...createCrudHandlers(SUPPLIERS, suppliers, {
    entity: 'Supplier',
    idPrefix: 'SUP-',
    idBase: 100,
    validate: (payload) =>
      String(payload.name ?? '').trim()
        ? []
        : [{ field: 'name', message: 'Supplier name is required' }],
  }),

  // Medicine create / update (list, details, restock and delete are handled above).
  ...createCrudHandlers(MEDICINES, medicines, {
    entity: 'Medicine',
    idPrefix: 'MED-',
    idBase: 1000,
    validate: (payload, existing) =>
      validateMedicine(existing ? { ...existing, ...payload, id: existing.id } : payload),
    prepare: prepareMedicine,
  }),
];
