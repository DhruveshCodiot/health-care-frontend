import { createCrudSlice } from '@/app/createCrudSlice';
import { doctorService } from './doctorService';

export const doctorCrud = createCrudSlice({ name: 'doctors', service: doctorService });

export const {
  fetchList: fetchDoctors,
  fetchById: fetchDoctorById,
  createItem: createDoctor,
  updateItem: updateDoctor,
  deleteItem: deleteDoctor,
} = doctorCrud.thunks;

export const { selectState: selectDoctorsState } = doctorCrud.selectors;

export default doctorCrud.reducer;
