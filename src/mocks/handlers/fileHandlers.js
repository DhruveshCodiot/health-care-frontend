import { http, HttpResponse } from 'msw';
import { db } from '../db';
import { apiError, apiUrl, badRequest, isAuthorized, latency, ok, unauthorized } from '../utils';

/**
 * The shared file API (`/files`) in the real API's shapes. Used by tests and the offline
 * mock-auth mode; with the real API these routes are not registered.
 */
db.files = db.files ?? [];

const KB = 1024;
const IMAGES = ['image/png', 'image/jpeg', 'image/webp'];
const FOLDERS = {
  'org-logos': { types: IMAGES, maxBytes: 512 * KB, public: true },
  'user-avatars': { types: IMAGES, maxBytes: 512 * KB, public: true },
  images: { types: IMAGES, maxBytes: 5 * KB * KB, public: false },
  documents: { types: [...IMAGES, 'application/pdf'], maxBytes: 5 * KB * KB, public: false },
  attachments: { types: [...IMAGES, 'application/pdf'], maxBytes: 5 * KB * KB, public: false },
};
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const newId = () =>
  Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

const fileView = ({ data: _data, ...file }) => ({
  ...file,
  link: file.public ? `/api/v1/files/public/${file.id}` : `/api/v1/files/${file.id}/content`,
});

const notFound = () => apiError(404, 'not_found', 'File not found');

export const fileHandlers = [
  http.post(apiUrl('/files'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const { folder, contentType, data, fileName, ...unknown } = await request.json();
    const rules = FOLDERS[folder];
    const details = [
      ...Object.keys(unknown).map((key) => `${key} should not exist`),
      ...(rules ? [] : ['folder must be one of the upload folders']),
      ...(typeof contentType === 'string' ? [] : ['contentType should not be empty']),
      ...(typeof data === 'string' && BASE64.test(data) ? [] : ['data must be base64 encoded']),
      ...(fileName === undefined || (typeof fileName === 'string' && fileName.length <= 255)
        ? []
        : ['fileName must be shorter than or equal to 255 characters']),
    ];
    if (details.length) return badRequest(details);
    const sizeBytes = Math.floor((data.length * 3) / 4) - (data.match(/=+$/)?.[0].length ?? 0);
    if (!rules.types.includes(contentType))
      return apiError(400, 'invalid_file', 'This file type is not allowed in this folder');
    if (sizeBytes === 0) return apiError(400, 'invalid_file', 'The file is empty');
    if (sizeBytes > rules.maxBytes) return apiError(400, 'invalid_file', 'The file is too large');
    const file = {
      id: newId(),
      folder,
      contentType,
      sizeBytes,
      ...(fileName ? { fileName } : {}),
      public: rules.public,
      createdAt: new Date().toISOString(),
      data,
    };
    db.files.push(file);
    return ok(fileView(file), { status: 201, message: 'File uploaded' });
  }),

  // Public image bytes (logos, avatars): no sign-in.
  http.get(apiUrl('/files/public/:id'), ({ params }) => {
    const file = db.files.find((item) => item.id === params.id && item.public);
    if (!file) return notFound();
    const bytes = Uint8Array.from(atob(file.data), (char) => char.charCodeAt(0));
    return new HttpResponse(bytes, { headers: { 'Content-Type': file.contentType } });
  }),

  http.get(apiUrl('/files/:id/content'), async ({ params, request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const file = db.files.find((item) => item.id === params.id && !item.public);
    if (!file) return notFound();
    const { id, contentType, fileName, data } = file;
    return ok({ id, contentType, ...(fileName ? { fileName } : {}), data }, { message: 'File' });
  }),
];
