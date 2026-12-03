import {
  AlignLeft,
  AtSign,
  Calendar,
  CalendarClock,
  CircleDot,
  Clock,
  Hash,
  Heading,
  ImagePlus,
  Link2,
  ListChecks,
  ListPlus,
  Palette,
  Paperclip,
  Phone,
  SlidersHorizontal,
  SquareChevronDown,
  Star,
  ToggleLeft,
  Type,
  Waypoints,
} from 'lucide-react';
import { FILE_FOLDERS } from '@/constants/files';

/**
 * Dynamic forms ("form sets"): questionnaires the clinic builds itself, Google-Forms style.
 * A form is stored as data - an ordered list of fields, each with a label, a type, a
 * "required" flag and (for choice questions) its options - and is rendered from that data.
 */

export const FORM_STATUS = Object.freeze({ DRAFT: 'draft', PUBLISHED: 'published' });

export const FORM_STATUS_META = Object.freeze({
  draft: { label: 'Draft', variant: 'warning' },
  published: { label: 'Published', variant: 'success' },
});

export const FORM_STATUS_OPTIONS = Object.freeze([
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
]);

/** Field types (API values). */
export const FIELD_TYPES = Object.freeze({
  SHORT_TEXT: 'short_text',
  PARAGRAPH: 'paragraph',
  EMAIL: 'email',
  PHONE: 'phone',
  URL: 'url',
  NUMBER: 'number',
  RANGE: 'range',
  SCALE: 'scale',
  RATING: 'rating',
  SINGLE_CHOICE: 'single_choice',
  MULTI_CHOICE: 'multi_choice',
  DROPDOWN: 'dropdown',
  MULTI_SELECT: 'multi_select',
  TOGGLE: 'toggle',
  DATE: 'date',
  TIME: 'time',
  DATETIME: 'datetime',
  COLOR: 'color',
  IMAGE: 'image',
  FILE: 'file',
  SECTION: 'section',
});

const T = FIELD_TYPES;

/** The palette's groups, in this order. */
export const FIELD_GROUPS = Object.freeze([
  { key: 'text', label: 'Text' },
  { key: 'choice', label: 'Choices' },
  { key: 'number', label: 'Numbers & scales' },
  { key: 'date', label: 'Date & time' },
  { key: 'media', label: 'Media & layout' },
]);

const type = (value, group, label, short, icon) => ({ value, group, label, short, icon });

/**
 * Every field type: `label` in the type picker and the outlines, `short` on the palette tile.
 * Listed group by group, in the order they are offered.
 */
export const FIELD_TYPE_OPTIONS = Object.freeze([
  type(T.SHORT_TEXT, 'text', 'Short answer', 'Short answer', Type),
  type(T.PARAGRAPH, 'text', 'Paragraph', 'Paragraph', AlignLeft),
  type(T.EMAIL, 'text', 'Email address', 'Email', AtSign),
  type(T.PHONE, 'text', 'Phone number', 'Phone', Phone),
  type(T.URL, 'text', 'Link (URL)', 'Link', Link2),
  type(T.SINGLE_CHOICE, 'choice', 'Radio buttons (pick one)', 'Radio buttons', CircleDot),
  type(T.MULTI_CHOICE, 'choice', 'Checkboxes (pick several)', 'Checkboxes', ListChecks),
  type(T.DROPDOWN, 'choice', 'Dropdown (single selection)', 'Dropdown', SquareChevronDown),
  type(T.MULTI_SELECT, 'choice', 'Dropdown (multi-selection)', 'Multi-select', ListPlus),
  type(T.TOGGLE, 'choice', 'Yes / No switch', 'Yes / No', ToggleLeft),
  type(T.NUMBER, 'number', 'Number', 'Number', Hash),
  type(T.RANGE, 'number', 'Range slider', 'Range slider', Waypoints),
  type(T.SCALE, 'number', 'Linear scale', 'Linear scale', SlidersHorizontal),
  type(T.RATING, 'number', 'Star rating', 'Star rating', Star),
  type(T.DATE, 'date', 'Date', 'Date', Calendar),
  type(T.TIME, 'date', 'Time', 'Time', Clock),
  type(T.DATETIME, 'date', 'Date and time', 'Date & time', CalendarClock),
  type(T.COLOR, 'media', 'Color picker', 'Color picker', Palette),
  type(T.IMAGE, 'media', 'Image upload', 'Image upload', ImagePlus),
  type(T.FILE, 'media', 'File upload', 'File upload', Paperclip),
  type(T.SECTION, 'media', 'Section heading', 'Section', Heading),
]);

export const fieldTypeMeta = (value) =>
  FIELD_TYPE_OPTIONS.find((option) => option.value === value) ?? FIELD_TYPE_OPTIONS[0];

/** Types answered by picking from a list of options. */
export const CHOICE_TYPES = Object.freeze([
  T.SINGLE_CHOICE,
  T.MULTI_CHOICE,
  T.DROPDOWN,
  T.MULTI_SELECT,
]);
export const isChoiceType = (value) => CHOICE_TYPES.includes(value);

/** Types with a placeholder. */
export const TEXT_TYPES = Object.freeze([
  T.SHORT_TEXT,
  T.PARAGRAPH,
  T.EMAIL,
  T.PHONE,
  T.URL,
  T.NUMBER,
]);

/** Types whose answer is a list (of option values, or of file ids). */
export const LIST_TYPES = Object.freeze([T.MULTI_CHOICE, T.MULTI_SELECT, T.IMAGE, T.FILE]);

/** A section heading only splits the form up; it collects no answer. */
export const isQuestion = (value) => value !== T.SECTION;

export const FORM_LIMITS = Object.freeze({
  TITLE: 120,
  DESCRIPTION: 500,
  LABEL: 200,
  HELP: 300,
  OPTION: 100,
  FIELDS: 60,
  OPTIONS: 30,
  SCALE_MAX: 10,
  UPLOADS: 5,
  RATING_MIN: 3,
  RATING_MAX: 10,
});

export const SCALE_MIN_OPTIONS = Object.freeze([
  { value: '0', label: '0' },
  { value: '1', label: '1' },
]);

export const SCALE_MAX_OPTIONS = Object.freeze(
  [2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => ({ value: String(value), label: String(value) })),
);

export const RATING_OPTIONS = Object.freeze(
  Array.from({ length: FORM_LIMITS.RATING_MAX - FORM_LIMITS.RATING_MIN + 1 }, (_, index) => {
    const stars = FORM_LIMITS.RATING_MIN + index;
    return { value: String(stars), label: `${stars} stars` };
  }),
);

/**
 * Upload answers go through the shared file API (`POST /files`). The folder sets the accepted
 * types and the size limit; the answer stores the ids of the uploaded files.
 */
export const FORM_IMAGE_FOLDER = FILE_FOLDERS.IMAGES;
export const FORM_FILE_FOLDER = FILE_FOLDERS.DOCUMENTS;

export const UPLOAD_TYPES = Object.freeze([T.IMAGE, T.FILE]);
export const isUploadType = (value) => UPLOAD_TYPES.includes(value);
export const uploadFolder = (value) => (value === T.FILE ? FORM_FILE_FOLDER : FORM_IMAGE_FOLDER);
/** 'image' / 'images', 'file' / 'files' */
export const uploadNoun = (value, count = 1) =>
  `${value === T.FILE ? 'file' : 'image'}${count === 1 ? '' : 's'}`;

/** How many images / files one question may collect. */
export const uploadCountOptions = (value) =>
  Array.from({ length: FORM_LIMITS.UPLOADS }, (_, index) => ({
    value: String(index + 1),
    label: index === 0 ? `1 ${uploadNoun(value)}` : `Up to ${index + 1} ${uploadNoun(value, 2)}`,
  }));

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const FORM_ERROR_CODES = Object.freeze({ NOT_FOUND: 'form_not_found' });
