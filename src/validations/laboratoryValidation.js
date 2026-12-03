import * as Yup from 'yup';
import { LAB_PRIORITY } from '@/features/laboratory/laboratoryConstants';
import { optionalString, requiredSelect } from './commonValidation';

export const labOrderSchema = Yup.object({
  patientId: requiredSelect('Patient'),
  doctorId: requiredSelect('Requesting doctor'),
  testId: requiredSelect('Test'),
  priority: Yup.string()
    .oneOf(Object.values(LAB_PRIORITY), 'Select a valid priority')
    .required('Priority is required'),
  notes: optionalString('Clinical notes', 500),
});

/**
 * Result entry schema built from the test's parameters: every parameter needs a numeric value.
 * @param {Array<{ key: string, name: string }>} parameters
 */
export const createLabResultSchema = (parameters = []) =>
  Yup.object({
    ...Object.fromEntries(
      parameters.map((parameter) => [
        parameter.key,
        Yup.number()
          .typeError(`${parameter.name} must be a number`)
          .required(`${parameter.name} is required`),
      ]),
    ),
    critical: Yup.boolean(),
    notes: optionalString('Notes', 1000),
  });
