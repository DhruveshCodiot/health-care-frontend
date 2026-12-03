import { useFormikContext } from 'formik';
import { Trash2 } from 'lucide-react';
import { Avatar, Button } from '@/components/common';
import { FormFileUpload } from '@/components/form';
import { AVATAR_RULES } from '../settingsConstants';
import { useObjectUrl } from '../settingsHooks';
import styles from './Settings.module.css';

/** Avatar preview + upload. Shows the newly selected file, else the saved photo (unless removed). */
const ProfilePhotoField = ({ name, currentPhoto }) => {
  const { values, setFieldValue, isSubmitting } = useFormikContext();
  const previewUrl = useObjectUrl(values.avatar);
  const shownPhoto = previewUrl ?? (values.removeAvatar ? null : currentPhoto);
  const canRemove = Boolean(values.avatar || (currentPhoto && !values.removeAvatar));

  const handleRemove = () => {
    setFieldValue('avatar', null);
    setFieldValue('removeAvatar', true);
  };

  return (
    <div className={styles.photoRow}>
      <div className={styles.photoPreview}>
        <Avatar name={name} src={shownPhoto ?? undefined} size="xl" />
        {canRemove && (
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            onClick={handleRemove}
            disabled={isSubmitting}
          >
            Remove photo
          </Button>
        )}
      </div>
      <FormFileUpload
        name="avatar"
        label="Profile photo"
        accept={AVATAR_RULES.accept}
        maxSizeMb={AVATAR_RULES.maxSizeMb}
        helperText={`PNG, JPG or WebP up to ${AVATAR_RULES.maxSizeMb} MB`}
      />
    </div>
  );
};

export default ProfilePhotoField;
