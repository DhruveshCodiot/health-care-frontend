import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { Mail, Save, User } from 'lucide-react';
import { Button, Input } from '@/components/common';
import { FormAlert, FormInput, FormPhoneInput } from '@/components/form';
import { createProfileSchema } from '@/validations/settingsValidation';
import { AVATAR_RULES } from '../settingsConstants';
import { getAccountSummary, toProfileFormValues } from '../settingsUtils';
import ProfilePhotoField from './ProfilePhotoField';

const profileSchema = createProfileSchema(AVATAR_RULES);

/** Editable profile fields. Role and status are displayed read-only. */
const ProfileForm = ({ profile, onSubmit }) => {
  const initialValues = useMemo(() => toProfileFormValues(profile), [profile]);
  const { name, roleLabel, statusLabel } = getAccountSummary(profile);

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={profileSchema}
      onSubmit={onSubmit}
      enableReinitialize
    >
      {({ isSubmitting, status, dirty, resetForm }) => (
        <Form noValidate className="stack">
          <ProfilePhotoField name={name} currentPhoto={profile.avatar} />

          <div className="form-grid">
            <FormInput
              name="firstName"
              label="First name"
              autoComplete="given-name"
              icon={User}
              required
            />
            <FormInput name="lastName" label="Last name" autoComplete="family-name" required />
            <FormInput
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              icon={Mail}
              required
            />
            <FormPhoneInput name="phone" label="Phone" />
            <FormInput name="department" label="Department" autoComplete="organization-title" />
            <Input
              id="profile-role"
              label="Role"
              value={roleLabel}
              readOnly
              disabled
              helperText="Assigned by an administrator"
            />
            <Input id="profile-status" label="Status" value={statusLabel} readOnly disabled />
          </div>

          <FormAlert>{status?.error}</FormAlert>

          <div className="form-actions">
            <Button variant="outline" onClick={() => resetForm()} disabled={!dirty || isSubmitting}>
              Discard changes
            </Button>
            <Button type="submit" icon={Save} loading={isSubmitting} disabled={!dirty}>
              Save Profile
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  );
};

export default ProfileForm;
