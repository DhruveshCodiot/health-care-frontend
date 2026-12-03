/**
 * File upload rules of the API (`POST /files`). The folder decides what is accepted, how large
 * it may be and whether the file is public (usable in `<img>`) or private (signed-in call).
 */
export const FILE_FOLDERS = Object.freeze({
  ORG_LOGOS: 'org-logos',
  USER_AVATARS: 'user-avatars',
  DOCUMENTS: 'documents',
  IMAGES: 'images',
  ATTACHMENTS: 'attachments',
});

const KB = 1024;
const MB = 1024 * KB;
const IMAGE_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
const DOCUMENT_TYPES = Object.freeze([...IMAGE_TYPES, 'application/pdf']);

const rule = (types, maxBytes, isPublic) => Object.freeze({ types, maxBytes, public: isPublic });

/** `{ types, maxBytes, public }` per folder. */
export const FILE_RULES = Object.freeze({
  [FILE_FOLDERS.ORG_LOGOS]: rule(IMAGE_TYPES, 512 * KB, true),
  [FILE_FOLDERS.USER_AVATARS]: rule(IMAGE_TYPES, 512 * KB, true),
  [FILE_FOLDERS.IMAGES]: rule(IMAGE_TYPES, 5 * MB, false),
  [FILE_FOLDERS.DOCUMENTS]: rule(DOCUMENT_TYPES, 5 * MB, false),
  [FILE_FOLDERS.ATTACHMENTS]: rule(DOCUMENT_TYPES, 5 * MB, false),
});

const TYPE_LABELS = Object.freeze({
  'image/png': 'PNG',
  'image/jpeg': 'JPG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
});

/** 524288 -> "512 KB", 5242880 -> "5 MB". */
export const formatFileSize = (bytes) =>
  bytes < MB ? `${Math.round(bytes / KB)} KB` : `${Number((bytes / MB).toFixed(1))} MB`;

/** `accept` attribute for a file input of the folder. */
export const fileAccept = (folder) => FILE_RULES[folder].types.join(',');

/** "PNG, JPG or WebP up to 512 KB" */
export const fileHint = (folder) => {
  const { types, maxBytes } = FILE_RULES[folder];
  const labels = types.map((type) => TYPE_LABELS[type]);
  const list = `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`;
  return `${list} up to ${formatFileSize(maxBytes)}`;
};

/** Why `file` can't go into `folder`, or null when it fits. */
export const fileProblem = (file, folder) => {
  const { types, maxBytes } = FILE_RULES[folder];
  if (!types.includes(file.type)) return `Upload a ${fileHint(folder).split(' up to ')[0]} file`;
  if (file.size === 0) return 'The file is empty';
  if (file.size > maxBytes) return `The file must be ${formatFileSize(maxBytes)} or smaller`;
  return null;
};
