import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Form, Formik } from 'formik';
import * as Yup from 'yup';
import { Mail, Save, User } from 'lucide-react';
import { Avatar, Badge, Button, Card, ImageViewer, Input, StatusBadge } from '@/components/common';
import { FormAlert, FormImageUpload, FormInput } from '@/components/form';
import { FILE_FOLDERS } from '@/constants/files';
import { hasOrgPermission, ORG_PERMISSIONS } from '@/constants/orgPermissions';
import { selectAuth, updateProfile } from '@/features/auth/authSlice';
import { organizationService } from '@/features/organization/organizationService';
import { useToast } from '@/hooks/useToast';
import { fileService } from '@/services/fileService';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { requiredString } from '@/validations/commonValidation';
import { fileRule } from '@/validations/fileValidation';
import { SETTINGS_MESSAGES } from '../settingsConstants';
import { toSessionProfile } from '../settingsUtils';
import styles from './Settings.module.css';

/** Names of the clinics the signed-in user works at (when they may read the clinic list). */
const useClinicNames = (user, clinicIds) => {
  const [names, setNames] = useState(null);
  const canRead = hasOrgPermission(user, ORG_PERMISSIONS.ORG_READ);
  const key = clinicIds.join(',');
  useEffect(() => {
    if (!canRead || !key) return undefined;
    let active = true;
    const ids = key.split(',');
    organizationService
      .listClinics()
      .then(({ data }) => {
        if (!active) return;
        const found = data.filter((clinic) => ids.includes(clinic.id)).map((clinic) => clinic.name);
        if (found.length === ids.length) setNames(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [canRead, key]);
  return names;
};

const profileSchema = Yup.object({
  name: requiredString('Full name', 120).min(2, 'Full name must be at least 2 characters'),
  image: fileRule(FILE_FOLDERS.USER_AVATARS, { label: 'Photo' }),
});

/**
 * "My profile" for a signed-in API session: the current user's own data from the session.
 * Everyone can change their own name and photo (`PATCH /auth/profile`); email, role,
 * organization and clinics are managed by an administrator and shown read-only. The photo
 * belongs to the membership in the selected organization, so it needs one.
 */
const SessionProfile = () => {
  const dispatch = useDispatch();
  const toast = useToast();
  const { user, organization } = useSelector(selectAuth);
  const profile = toSessionProfile(user, organization);
  const clinicNames = useClinicNames(user, profile.clinicIds);
  const clinics = clinicNames?.join(', ') ?? profile.clinicsLabel;
  const hasPhoto = Boolean(organization);
  const savedImageId = user?.imageId ?? null;

  const initialValues = useMemo(
    () => ({ name: profile.name, image: savedImageId }),
    [profile.name, savedImageId],
  );

  const submit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      const changes = {};
      const fullName = values.name.trim();
      if (fullName !== profile.name) changes.fullName = fullName;
      if (hasPhoto) {
        let imageId;
        try {
          // Uploads only a newly picked file; an unchanged photo keeps its id.
          imageId = await fileService.resolveFileId(values.image, FILE_FOLDERS.USER_AVATARS);
        } catch (error) {
          helpers.setFieldError('image', normalizeError(error).message);
          return;
        }
        if (imageId !== savedImageId) changes.imageId = imageId;
      }
      if (Object.keys(changes).length > 0) await dispatch(updateProfile(changes)).unwrap();
      toast.success(SETTINGS_MESSAGES.PROFILE_SAVED);
    } catch (error) {
      applyApiErrorsToForm(error, helpers, { fullName: 'name', imageId: 'image' });
    }
  };

  const facts = [
    ['Email', profile.email],
    ['Role', profile.roleLabel],
    [profile.isPlatform ? 'Account' : 'Organization', profile.organizationName],
    ...(profile.workspace ? [['Workspace', profile.workspace]] : []),
    ...(clinics ? [['Clinics', clinics]] : []),
    ...(profile.credentialLabel ? [['Credential', profile.credentialLabel]] : []),
  ];

  return (
    <div className={styles.twoColumn}>
      <Card>
        <div className={styles.profileCard}>
          <ImageViewer src={profile.avatar} title={profile.name}>
            <Avatar name={profile.name} src={profile.avatar ?? undefined} size="xl" />
          </ImageViewer>
          <p className={styles.profileName}>{profile.name}</p>
          <div className={styles.profileBadges}>
            <Badge variant="primary">{profile.roleLabel}</Badge>
            <StatusBadge status="active" />
          </div>
          <dl className={styles.profileFacts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      <Card
        framed
        title="Personal information"
        subtitle="You can change your name and photo. Your email, role and clinics are managed by an administrator."
      >
        <Formik
          initialValues={initialValues}
          validationSchema={profileSchema}
          onSubmit={submit}
          enableReinitialize
        >
          {({ isSubmitting, status, dirty, resetForm }) => (
            <Form noValidate className="stack" aria-label="My profile">
              {hasPhoto && (
                <FormImageUpload
                  name="image"
                  label="Profile photo"
                  folder={FILE_FOLDERS.USER_AVATARS}
                  shape="circle"
                />
              )}
              <div className="form-grid">
                <FormInput name="name" label="Full name" icon={User} autoComplete="name" required />
                <Input
                  id="profile-email"
                  label="Email"
                  value={profile.email}
                  icon={Mail}
                  readOnly
                  disabled
                />
                <Input id="profile-role" label="Role" value={profile.roleLabel} readOnly disabled />
                <Input
                  id="profile-organization"
                  label={profile.isPlatform ? 'Account' : 'Organization'}
                  value={profile.organizationName}
                  readOnly
                  disabled
                />
                {clinics && (
                  <Input id="profile-clinics" label="Clinics" value={clinics} readOnly disabled />
                )}
                {profile.credentialLabel && (
                  <Input
                    id="profile-credential"
                    label="Clinical credential"
                    value={profile.credentialLabel}
                    readOnly
                    disabled
                  />
                )}
              </div>

              <FormAlert>{status?.error}</FormAlert>

              <div className="form-actions">
                <Button
                  variant="outline"
                  onClick={() => resetForm()}
                  disabled={!dirty || isSubmitting}
                >
                  Discard changes
                </Button>
                <Button type="submit" icon={Save} loading={isSubmitting} disabled={!dirty}>
                  Save Profile
                </Button>
              </div>
            </Form>
          )}
        </Formik>
      </Card>
    </div>
  );
};

export default SessionProfile;
