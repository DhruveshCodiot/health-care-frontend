import { useEffect, useState } from 'react';
import { fileService, isNewFile } from '@/services/fileService';

const canObjectUrl = () => typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';

/**
 * A URL to show a file field's value: a just-picked `File`, or the id of a saved file.
 * Public folders give the public image link; private folders are fetched (signed-in) and
 * shown through a temporary object URL, revoked automatically.
 *
 * @param {File|string|null} value
 * @param {string} folder one of `FILE_FOLDERS`
 * @returns {{ url: string|null, loading: boolean }}
 */
export const useFilePreview = (value, folder) => {
  const isPublic = fileService.isPublicFolder(folder);
  const picked = isNewFile(value);
  const savedId = !picked && value ? value : null;
  const needsFetch = Boolean(savedId) && !isPublic;
  const [state, setState] = useState({ url: null, loading: false });

  useEffect(() => {
    if (!canObjectUrl() || (!picked && !needsFetch)) {
      setState({ url: null, loading: false });
      return undefined;
    }
    let objectUrl = null;
    let active = true;
    if (picked) {
      objectUrl = URL.createObjectURL(value);
      setState({ url: objectUrl, loading: false });
    } else {
      setState({ url: null, loading: true });
      fileService
        .getBlob(savedId)
        .then((blob) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setState({ url: objectUrl, loading: false });
        })
        .catch(() => active && setState({ url: null, loading: false }));
    }
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [value, picked, needsFetch, savedId]);

  if (savedId && isPublic) return { url: fileService.publicUrl(savedId), loading: false };
  return state;
};
