import { API_CONFIG, ENDPOINTS } from '@/config/api.config';
import { FILE_RULES, fileProblem } from '@/constants/files';
import apiClient from './apiClient';

const files = ENDPOINTS.FILES;

/**
 * The shared file API (`/files`), used by every screen that stores an image or document.
 *
 * A form keeps one value per file field:
 *   - `null`        no file
 *   - a string      the id of the file already saved on the record
 *   - a `File`      a file the user just picked (not uploaded yet)
 * On save, `resolveFileId` uploads a picked `File` and returns its new id; an existing id is
 * returned as it is, without any upload. Files never change: replacing one = a new id.
 */

/** File -> plain base64 (no `data:...;base64,` prefix). */
export const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** Base64 + content type -> Blob (for private files). */
export const base64ToBlob = (data, contentType) => {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: contentType });
};

export const isNewFile = (value) => typeof Blob !== 'undefined' && value instanceof Blob;

/** Error for a file the folder can't take, in the app's error shape. */
const invalidFile = (message) => ({
  status: 400,
  code: 'invalid_file',
  message,
  fieldErrors: {},
  details: [],
});

export const fileService = {
  /**
   * Uploads `file` into `folder` (see `FILE_FOLDERS`). Resolves to the file:
   * `{ id, link, folder, contentType, sizeBytes, fileName, public, createdAt }`.
   */
  upload: async (file, folder) => {
    const problem = fileProblem(file, folder);
    if (problem) throw invalidFile(problem);
    const response = await apiClient.post(files, {
      folder,
      contentType: file.type,
      data: await fileToBase64(file),
      ...(file.name ? { fileName: file.name.slice(0, 255) } : {}),
    });
    return response.data;
  },

  /**
   * The id to send in an add / edit request: uploads a newly picked `File` and returns the new
   * id; returns an existing id (or null) untouched.
   */
  resolveFileId: async (value, folder) => {
    if (!isNewFile(value)) return value || null;
    const uploaded = await fileService.upload(value, folder);
    return uploaded.id;
  },

  /** Image URL of a public file (`org-logos`, `user-avatars`) - works in `<img>`, no sign-in. */
  publicUrl: (id) => (id ? `${API_CONFIG.baseURL}${files}/public/${encodeURIComponent(id)}` : null),

  /** A private file (`images`, `documents`, `attachments`) as a Blob. */
  getBlob: async (id) => {
    const { data } = await apiClient.get(`${files}/${encodeURIComponent(id)}/content`);
    return Object.assign(base64ToBlob(data.data, data.contentType), { fileName: data.fileName });
  },

  isPublicFolder: (folder) => Boolean(FILE_RULES[folder]?.public),
};
