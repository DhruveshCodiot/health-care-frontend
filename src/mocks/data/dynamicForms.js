/**
 * Seed dynamic forms for the mock API (a physical-therapy practice). Each form is stored the
 * way the builder saves it: ordered fields with a label, a type, a required flag and options.
 */
const options = (...labels) =>
  labels.map((label, order) => ({
    id: `opt_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    label,
    value: label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, ''),
    order,
  }));

const fields = (prefix, rows) =>
  rows.map(([type, label, rest = {}], order) => ({
    id: `fld_${prefix}_${order + 1}`,
    order,
    type,
    label,
    description: null,
    required: false,
    ...rest,
  }));

/** One question of every type, so each control can be tried in the builder's preview. */
const SHOWCASE = [
  ['section', 'Text', { description: 'Typed answers.' }],
  ['short_text', 'Preferred name', { placeholder: 'e.g. Sam' }],
  ['paragraph', 'Tell us about your goals', { placeholder: null }],
  ['email', 'Email address', { required: true, placeholder: 'you@example.com' }],
  ['phone', 'Mobile number', { placeholder: null }],
  ['url', 'Link to your imaging report', { placeholder: null }],
  ['section', 'Choices', { description: null }],
  ['single_choice', 'Dominant hand', { options: options('Left', 'Right', 'Both') }],
  [
    'multi_choice',
    'Activities you do weekly',
    { options: options('Running', 'Cycling', 'Swimming', 'Gym') },
  ],
  [
    'dropdown',
    'How did you hear about us?',
    { options: options('Doctor referral', 'Friend or family', 'Online search') },
  ],
  [
    'multi_select',
    'Areas that hurt',
    { required: true, options: options('Neck', 'Shoulder', 'Low back', 'Hip', 'Knee', 'Ankle') },
  ],
  ['toggle', 'I agree to be contacted by text message', {}],
  ['section', 'Numbers and scales', { description: null }],
  ['number', 'Age', { placeholder: null, validation: { min: 0, max: 120 } }],
  ['range', 'How far can you bend your knee?', { range: { min: 0, max: 150, step: 5 } }],
  ['scale', 'Pain at rest', { scale: { min: 0, max: 10, minLabel: 'None', maxLabel: 'Worst' } }],
  ['rating', 'Rate your last visit', { rating: { max: 5 } }],
  ['section', 'Date and time', { description: null }],
  ['date', 'Date of injury', {}],
  ['time', 'Best time to call', {}],
  ['datetime', 'When did you last take pain medication?', {}],
  ['section', 'Media', { description: null }],
  ['color', 'Pick the color of your resistance band', {}],
  ['image', 'Photo of the area', { upload: { folder: 'images', maxFiles: 2 } }],
  ['file', 'Referral letter', { upload: { folder: 'documents', maxFiles: 1 } }],
];

export const DYNAMIC_FORM_SEED = [
  {
    id: 'FRM-1001',
    title: 'New patient intake',
    description: 'Filled in before the first evaluation.',
    status: 'published',
    owner: 'A. Nwosu, PT',
    responseCount: 48,
    updatedAt: '2026-11-18T09:00:00.000Z',
    fields: fields('intake', [
      ['section', 'About your complaint', { description: 'Tell us what brings you in.' }],
      [
        'short_text',
        'What is the main problem?',
        { required: true, placeholder: 'e.g. right knee pain on stairs' },
      ],
      ['date', 'When did it start?', { required: true }],
      [
        'single_choice',
        'How did it start?',
        {
          required: true,
          options: options('Suddenly', 'Gradually', 'After an injury', 'After surgery'),
        },
      ],
      [
        'scale',
        'Pain right now',
        { required: true, scale: { min: 0, max: 10, minLabel: 'No pain', maxLabel: 'Worst pain' } },
      ],
      [
        'multi_choice',
        'What makes it worse?',
        { options: options('Sitting', 'Standing', 'Walking', 'Stairs', 'Lifting', 'Sleeping') },
      ],
      ['section', 'Your health', { description: null }],
      [
        'dropdown',
        'Have you had physical therapy for this before?',
        { options: options('No', 'Yes, it helped', 'Yes, it did not help') },
      ],
      [
        'number',
        'Hours of sleep on a typical night',
        { placeholder: null, validation: { min: 0, max: 24 } },
      ],
      [
        'paragraph',
        'Anything else we should know?',
        { placeholder: 'Medication, allergies, goals…' },
      ],
      [
        'image',
        'Photos of the affected area',
        {
          description: 'Optional — a photo helps us prepare for your visit.',
          upload: { folder: 'images', maxFiles: 3 },
        },
      ],
    ]),
  },
  {
    id: 'FRM-1002',
    title: 'Home exercise check-in',
    description: 'Sent between visits to see how the home programme is going.',
    status: 'published',
    owner: 'Grace Lindqvist',
    responseCount: 131,
    updatedAt: '2026-11-22T09:00:00.000Z',
    fields: fields('hep', [
      [
        'single_choice',
        'Did you do your exercises this week?',
        { required: true, options: options('Every day', 'Most days', 'A few times', 'Not at all') },
      ],
      [
        'scale',
        'How hard were they?',
        { required: true, scale: { min: 1, max: 5, minLabel: 'Easy', maxLabel: 'Too hard' } },
      ],
      ['paragraph', 'Which exercise gave you trouble?', { placeholder: null }],
    ]),
  },
  {
    id: 'FRM-1003',
    title: 'Discharge satisfaction',
    description: null,
    status: 'draft',
    owner: 'A. Nwosu, PT',
    responseCount: 0,
    updatedAt: '2026-11-25T09:00:00.000Z',
    fields: fields('discharge', [
      [
        'scale',
        'How likely are you to recommend us?',
        {
          required: true,
          scale: { min: 0, max: 10, minLabel: 'Not likely', maxLabel: 'Very likely' },
        },
      ],
      ['paragraph', 'What could we do better?', { placeholder: null }],
    ]),
  },
  {
    id: 'FRM-1004',
    title: 'All field types',
    description: 'A sample with one question of every type the builder offers.',
    status: 'draft',
    owner: 'A. Nwosu, PT',
    responseCount: 0,
    updatedAt: '2026-11-27T09:00:00.000Z',
    fields: fields('all', SHOWCASE),
  },
];
