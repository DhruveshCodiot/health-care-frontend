import * as Yup from 'yup';
import {
  emailRule,
  integerRange,
  nameRule,
  optionalEmailRule,
  optionalPhoneRule,
  optionalString,
  requiredSelect,
  requiredString,
} from './commonValidation';

const BYTES_PER_MB = 1024 * 1024;

export const hospitalSettingsSchema = Yup.object({
  hospitalName: requiredString('Hospital name', 120).min(
    2,
    'Hospital name must be at least 2 characters',
  ),
  contactEmail: optionalEmailRule(),
  contactPhone: optionalPhoneRule(),
  address: optionalString('Address', 200),
  timezone: requiredSelect('Timezone'),
  currency: requiredSelect('Currency'),
  dateFormat: requiredSelect('Date format'),
  defaultAppointmentDuration: integerRange('Default appointment duration', 5, 240),
});

/**
 * Optional image upload validated by type and size.
 * @param {{ types: string[], maxSizeMb: number }} rules
 */
export const imageFileRule = ({ types, maxSizeMb }) =>
  Yup.mixed()
    .nullable()
    .test(
      'fileType',
      'Upload a PNG, JPG or WebP image',
      (file) => !file || types.includes(file.type),
    )
    .test(
      'fileSize',
      `Image must be smaller than ${maxSizeMb} MB`,
      (file) => !file || file.size <= maxSizeMb * BYTES_PER_MB,
    );

/** @param {{ types: string[], maxSizeMb: number }} avatarRules */
export const createProfileSchema = (avatarRules) =>
  Yup.object({
    firstName: nameRule('First name'),
    lastName: nameRule('Last name'),
    email: emailRule(),
    phone: optionalPhoneRule(),
    department: optionalString('Department', 80),
    avatar: imageFileRule(avatarRules),
    removeAvatar: Yup.boolean(),
  });
