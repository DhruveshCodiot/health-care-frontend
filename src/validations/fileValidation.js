import * as Yup from 'yup';
import { fileProblem } from '@/constants/files';
import { isNewFile } from '@/services/fileService';

/**
 * A file field of `folder` (see `FILE_FOLDERS`): empty, the id of a saved file, or a newly
 * picked `File` that fits the folder's type and size rules.
 */
export const fileRule = (folder, { required = false, label = 'File' } = {}) =>
  Yup.mixed()
    .nullable()
    .test('file-required', `${label} is required`, (value) => !required || Boolean(value))
    .test('file-fits', function validateFile(value) {
      if (!isNewFile(value)) return true;
      const problem = fileProblem(value, folder);
      return problem ? this.createError({ message: problem }) : true;
    });
