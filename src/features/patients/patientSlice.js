import { createCrudSlice } from '@/app/createCrudSlice';
import { patientService } from './patientService';

export const patientCrud = createCrudSlice({ name: 'patients', service: patientService });

export const {
  fetchList: fetchPatients,
  fetchById: fetchPatientById,
  createItem: createPatient,
  updateItem: updatePatient,
  deleteItem: deletePatient,
} = patientCrud.thunks;

export const { clearSelected: clearSelectedPatient } = patientCrud.actions;
export const { selectState: selectPatientsState } = patientCrud.selectors;

export default patientCrud.reducer;
