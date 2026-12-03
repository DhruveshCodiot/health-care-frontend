import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = ENDPOINTS.PHARMACY;
const medicinesBase = `${base}/medicines`;
const prescriptionsBase = `${base}/prescriptions`;
const suppliersBase = `${base}/suppliers`;

export const pharmacyService = {
  getSummary: () => apiClient.get(`${base}/summary`),

  medicines: {
    ...createCrudService(medicinesBase),
    restock: (id, payload) => apiClient.post(`${medicinesBase}/${id}/restock`, payload),
  },

  prescriptions: {
    list: (params = {}) => apiClient.get(prescriptionsBase, { params: compactObject(params) }),
    getById: (id) => apiClient.get(`${prescriptionsBase}/${id}`),
    dispense: (id) => apiClient.post(`${prescriptionsBase}/${id}/dispense`),
  },

  suppliers: createCrudService(suppliersBase),
};
