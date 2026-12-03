import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';

const base = ENDPOINTS.PATIENTS;

export const patientService = {
  ...createCrudService(base),
  getMedicalHistory: (id) => apiClient.get(`${base}/${id}/history`),
  getAppointments: (id, params) => apiClient.get(`${base}/${id}/appointments`, { params }),
  getBilling: (id) => apiClient.get(`${base}/${id}/billing`),
  getDocuments: (id) => apiClient.get(`${base}/${id}/documents`),
};

// Named exports matching the conventional service shape.
export const {
  list: getPatients,
  getById: getPatientById,
  create: createPatient,
  update: updatePatient,
  remove: deletePatient,
} = patientService;
