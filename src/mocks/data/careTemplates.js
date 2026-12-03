/**
 * Seed care templates for the mock API (a physical-therapy practice). Region codes are the
 * shared body-map codes; `patients` are the people on a running episode of the template.
 */
const both = (key, view = 'front') => [
  { code: `right_${key}`, view },
  { code: `left_${key}`, view },
];
const center = (code, view = 'back') => [{ code, view }];

const history = (...rows) =>
  rows.map(([version, publishedAt, note]) => ({
    version,
    publishedAt: `${publishedAt}T09:00:00.000Z`,
    publishedBy: 'A. Nwosu, PT',
    note,
  }));

const template = (id, code, name, version, rest) => ({
  id,
  code,
  name,
  version,
  status: 'active',
  description: null,
  owner: 'A. Nwosu, PT',
  patients: [],
  ...rest,
  updatedAt: rest.versions[0].publishedAt,
});

export const CARE_TEMPLATE_SEED = [
  template('TPL-1001', 'tpl.knee.tka-postop', 'Knee — post-arthroplasty', '3.2', {
    description: 'Beats the conservative knee template on the surgical flag.',
    matcher: {
      regions: both('knee'),
      dxFamilies: ['Z47.1', 'M17'],
      chronicity: 'recent_onset',
      surgical: 'yes',
    },
    measures: [
      { name: 'Knee AROM flexion', unit: '°' },
      { name: 'Extension lag', unit: '°' },
      { name: 'Quadriceps, % of other side', unit: '%' },
    ],
    outcome: { name: 'LEFS', cadenceDays: 10, maxScore: 80 },
    phases: [
      { name: 'Protection', timeframe: 'wk 0–2', gate: 'Effusion controlled · quad set present' },
      {
        name: 'Motion & activation',
        timeframe: 'wk 2–6',
        gate: 'Flexion > 90° · 10 SLR no lag · least restrictive device · minimal effusion',
      },
      { name: 'Strength', timeframe: 'wk 6–12', gate: 'Full extension · reciprocal stairs' },
      {
        name: 'Function',
        timeframe: 'wk 12+',
        gate: 'Quadriceps ≥ 90% of other side · goals met → discharge planning',
      },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97112', usage: 'phases I–III' },
      { code: '97530', usage: 'phase II onward' },
      { code: '97116', usage: 'as the device weans' },
    ],
    documentation: {
      subjectivePrompts: 'stairs, kneeling, swelling pattern, night pain, device',
      hepStartingSet: 'Quad sets · heel slides · SLR — revised at each gate',
      progressNoteEvery: 10,
    },
    patients: ['Margaret Chen', 'Tom Whitfield'],
    versions: history(
      ['3.2', '2026-06-10', 'Phase II gate: added "least restrictive device"'],
      ['3.1', '2026-02-03', 'LEFS cadence moved to every 10 days'],
      ['3.0', '2025-09-15', 'Four phases instead of three'],
    ),
  }),
  template('TPL-1002', 'tpl.knee.acl-postop', 'Knee — post-ACL reconstruction', '2.1', {
    description: 'Diagnosis-specific: wins over any generic knee template.',
    matcher: {
      regions: both('knee'),
      dxFamilies: ['S83.5'],
      chronicity: 'any',
      surgical: 'yes',
    },
    measures: [
      { name: 'Effusion (stroke test)', unit: null },
      { name: 'Knee extension', unit: '°' },
      { name: 'Quadriceps symmetry', unit: '%' },
      { name: 'Hamstring symmetry', unit: '%' },
      { name: 'Hop battery symmetry', unit: '%' },
    ],
    outcome: { name: 'LEFS', cadenceDays: 14, maxScore: 80 },
    phases: [
      { name: 'Protection', timeframe: 'wk 0–2', gate: 'Full extension · effusion ≤ trace' },
      { name: 'Motion', timeframe: 'wk 2–6', gate: 'Flexion ≥ 120° · normal gait, no device' },
      { name: 'Strength', timeframe: 'wk 6–16', gate: 'Quadriceps ≥ 80% of other side' },
      { name: 'Running', timeframe: 'mo 4–6', gate: 'Pain-free jog 15 min · no effusion after' },
      {
        name: 'Return to sport',
        timeframe: 'mo 6+',
        gate: 'Hop battery ≥ 90% · cleared by surgeon',
      },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97530', usage: 'phase III onward' },
      { code: '97116', usage: 'phases I–II' },
    ],
    documentation: {
      subjectivePrompts: 'giving way, swelling after load, confidence, sport goals',
      hepStartingSet: 'Quad sets · heel props · mini squats',
      progressNoteEvery: 10,
    },
    patients: ['Aisha Bello'],
    versions: history(
      ['2.1', '2026-03-22', 'Return-to-sport gate from month 6'],
      ['2.0', '2025-10-01', 'Added the hop battery'],
    ),
  }),
  template('TPL-1003', 'tpl.hip.tha-postop', 'Hip — post-arthroplasty', '2.4', {
    matcher: {
      regions: both('hip'),
      dxFamilies: ['Z47.1', 'M16'],
      chronicity: 'any',
      surgical: 'yes',
    },
    measures: [
      { name: 'Hip flexion AROM', unit: '°' },
      { name: 'Hip abduction strength', unit: '/5' },
      { name: 'Timed up and go', unit: 'sec' },
    ],
    outcome: { name: 'LEFS', cadenceDays: 10, maxScore: 80 },
    phases: [
      { name: 'Protection', timeframe: 'wk 0–3', gate: 'Precautions kept · walking with device' },
      { name: 'Gait & strength', timeframe: 'wk 3–8', gate: 'No Trendelenburg · TUG < 12 sec' },
      { name: 'Function', timeframe: 'wk 8+', gate: 'Stairs reciprocal · goals met' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97116', usage: 'phases I–II' },
      { code: '97530', usage: 'phase II onward' },
    ],
    documentation: {
      subjectivePrompts: 'precautions, sleep position, car transfers, device',
      hepStartingSet: 'Ankle pumps · glute sets · standing abduction',
      progressNoteEvery: 10,
    },
    patients: ['Robert Nkemelu'],
    versions: history(['2.4', '2026-04-18', 'TUG added to the objective set']),
  }),
  template('TPL-1004', 'tpl.lumbar.chronic', 'Low back — chronic', '4.0', {
    description: 'Chronicity splits it from the radiculopathy template.',
    matcher: {
      regions: [...center('lumbar'), ...center('lower_back')],
      dxFamilies: ['M54.5'],
      chronicity: 'chronic',
      surgical: 'any',
    },
    measures: [
      { name: 'Pain, worst in 24 h', unit: '/10' },
      { name: 'Sit-to-stand, 30 s', unit: 'reps' },
      { name: 'Lumbar flexion, fingertip to floor', unit: 'cm' },
    ],
    outcome: { name: 'ODI', cadenceDays: 14, maxScore: 100 },
    phases: [
      {
        name: 'Directional preference',
        timeframe: 'wk 0–2',
        gate: 'Centralisation found · pain ≤ 5/10',
      },
      {
        name: 'Graded loading',
        timeframe: 'wk 2–8',
        gate: 'Hip hinge with load · ODI down 10 points',
      },
      { name: 'Return to work', timeframe: 'wk 8+', gate: 'Job tasks rehearsed without flare' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97140', usage: 'phases I–II' },
      { code: '97530', usage: 'phase II onward' },
    ],
    documentation: {
      subjectivePrompts: 'sitting tolerance, morning stiffness, flare triggers, work tasks',
      hepStartingSet: 'Repeated movements in the preferred direction · walking programme',
      progressNoteEvery: 10,
    },
    patients: ['Sarah Whitfield', 'Joyce Adeyemi'],
    versions: history(
      ['4.0', '2026-05-06', 'Rebuilt around graded loading'],
      ['3.2', '2025-11-12', 'PROMIS PF replaced by ODI'],
    ),
  }),
  template('TPL-1005', 'tpl.lumbar.radic', 'Low back — with radiculopathy', '2.2', {
    matcher: {
      regions: [...center('lumbar'), ...center('lower_back')],
      dxFamilies: ['M54.1', 'M51'],
      chronicity: 'any',
      surgical: 'no',
    },
    measures: [
      { name: 'Leg pain', unit: '/10' },
      { name: 'Straight leg raise', unit: '°' },
      { name: 'Myotome strength, weakest', unit: '/5' },
    ],
    outcome: { name: 'ODI', cadenceDays: 14, maxScore: 100 },
    phases: [
      { name: 'Calm', timeframe: 'wk 0–2', gate: 'Leg pain centralising · no progressing deficit' },
      { name: 'Restore', timeframe: 'wk 2–6', gate: 'SLR within 10° of other side' },
      { name: 'Load', timeframe: 'wk 6+', gate: 'Lifting from floor pain-free' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97112', usage: 'phases I–II' },
      { code: '97140', usage: 'as needed' },
    ],
    documentation: {
      subjectivePrompts: 'leg symptoms, numbness, cough or sneeze, bladder or bowel changes',
      hepStartingSet: 'Nerve glides · prone press-ups if centralising',
      progressNoteEvery: 10,
    },
    patients: ['Daniel Okonkwo'],
    versions: history(['2.2', '2026-01-20', 'Red-flag prompts added']),
  }),
  template('TPL-1006', 'tpl.cervical.hnp', 'Neck — with headache', '1.3', {
    matcher: {
      regions: [{ code: 'neck', view: 'back' }],
      dxFamilies: ['M54.2', 'G44.86'],
      chronicity: 'any',
      surgical: 'any',
    },
    measures: [
      { name: 'Cervical rotation, right', unit: '°' },
      { name: 'Cervical rotation, left', unit: '°' },
      { name: 'Headache days per week', unit: 'days' },
    ],
    outcome: { name: 'NDI', cadenceDays: 14, maxScore: 50 },
    phases: [
      { name: 'Settle', timeframe: 'wk 0–2', gate: 'Headache ≤ 3 days a week' },
      { name: 'Control', timeframe: 'wk 2–6', gate: 'Deep neck flexor hold 26 mmHg × 10' },
      { name: 'Endurance', timeframe: 'wk 6+', gate: 'Full desk day without symptoms' },
    ],
    codes: [
      { code: '97140', usage: 'phases I–II' },
      { code: '97112', usage: 'core, every phase' },
      { code: '97110', usage: 'phase II onward' },
    ],
    documentation: {
      subjectivePrompts: 'headache pattern, screen time, sleep position, dizziness',
      hepStartingSet: 'Chin tucks · scapular setting · hourly posture break',
      progressNoteEvery: 10,
    },
    patients: ['Elena Vasquez'],
    versions: history(['1.3', '2026-02-27', 'NDI every 14 days']),
  }),
  template('TPL-1007', 'tpl.shoulder.cuff-postop', 'Shoulder — post cuff repair', '2.0', {
    description: 'Protection phases keyed to the repair date.',
    matcher: {
      regions: both('shoulder'),
      dxFamilies: ['M75.1'],
      chronicity: 'any',
      surgical: 'yes',
    },
    measures: [
      { name: 'PROM elevation', unit: '°' },
      { name: 'AROM elevation', unit: '°' },
      { name: 'External rotation at side', unit: '°' },
    ],
    outcome: { name: 'QuickDASH', cadenceDays: 14, maxScore: 100 },
    phases: [
      {
        name: 'Passive protection',
        timeframe: 'wk 0–6',
        gate: 'PROM elevation 140° · sling weaned',
      },
      { name: 'Active-assisted', timeframe: 'wk 6–10', gate: 'AROM elevation 120° without hike' },
      { name: 'Strength', timeframe: 'wk 10–16', gate: 'ER strength 4/5 · pain-free ADLs' },
      { name: 'Function', timeframe: 'wk 16+', gate: 'Overhead tasks at work pain-free' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97140', usage: 'phases I–II' },
      { code: '97530', usage: 'phase III onward' },
    ],
    documentation: {
      subjectivePrompts: 'sling use, sleep, reaching, pain at night',
      hepStartingSet: 'Pendulums · table slides · scapular setting',
      progressNoteEvery: 10,
    },
    patients: ['Priya Raman'],
    versions: history(['2.0', '2025-12-08', 'Protection extended to 6 weeks']),
  }),
  template('TPL-1008', 'tpl.shoulder.frozen', 'Shoulder — adhesive capsulitis', '1.1', {
    matcher: {
      regions: both('shoulder'),
      dxFamilies: ['M75.0'],
      chronicity: 'any',
      surgical: 'no',
    },
    measures: [
      { name: 'External rotation at side', unit: '°' },
      { name: 'Elevation AROM', unit: '°' },
      { name: 'Hand behind back, vertebral level', unit: null },
    ],
    outcome: { name: 'QuickDASH', cadenceDays: 14, maxScore: 100 },
    phases: [
      { name: 'Freezing', timeframe: 'pain-led', gate: 'Night pain ≤ 3/10' },
      { name: 'Frozen', timeframe: 'stiffness-led', gate: 'ER gains ≥ 10° in 4 weeks' },
      {
        name: 'Thawing',
        timeframe: 'function-led',
        gate: 'Elevation ≥ 150° · dressing independent',
      },
    ],
    codes: [
      { code: '97140', usage: 'core, every phase' },
      { code: '97110', usage: 'phase II onward' },
    ],
    documentation: {
      subjectivePrompts: 'night pain, dressing, reaching behind, diabetes history',
      hepStartingSet: 'Pulleys · ER with stick · sleeper stretch when tolerated',
      progressNoteEvery: 10,
    },
    patients: ['Hannah Ito'],
    versions: history(['1.1', '2026-01-05', 'Phases renamed to the three stages']),
  }),
  template('TPL-1009', 'tpl.elbow.lateral', 'Elbow — lateral epicondylalgia', '1.2', {
    matcher: {
      regions: both('elbow'),
      dxFamilies: ['M77.1'],
      chronicity: 'any',
      surgical: 'any',
    },
    measures: [
      { name: 'Pain-free grip', unit: 'kg' },
      { name: 'Pain with resisted wrist extension', unit: '/10' },
    ],
    outcome: { name: 'QuickDASH', cadenceDays: 14, maxScore: 100 },
    phases: [
      { name: 'Isometric', timeframe: 'wk 0–2', gate: 'Pain ≤ 3/10 with daily tasks' },
      { name: 'Loading', timeframe: 'wk 2–8', gate: 'Pain-free grip ≥ 80% of other side' },
      { name: 'Return to task', timeframe: 'wk 8+', gate: 'Work or sport load tolerated 2 weeks' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97140', usage: 'phases I–II' },
    ],
    documentation: {
      subjectivePrompts: 'gripping, lifting, keyboard and mouse time, racquet sports',
      hepStartingSet: 'Isometric wrist extension holds · load management',
      progressNoteEvery: 10,
    },
    patients: ['Nina Petrova'],
    versions: history(['1.2', '2026-03-03', 'Pain-free grip is the lead measure']),
  }),
  template('TPL-1010', 'tpl.vestibular.bppv', 'Vestibular — BPPV', '1.4', {
    description: 'The one template with a same-day discharge path.',
    matcher: {
      regions: [{ code: 'head', view: 'front' }],
      dxFamilies: ['H81.1'],
      chronicity: 'any',
      surgical: 'any',
    },
    measures: [
      { name: 'Dix-Hallpike, right', unit: null },
      { name: 'Dix-Hallpike, left', unit: null },
      { name: 'Episodes per day', unit: 'count' },
    ],
    outcome: { name: 'DHI', cadenceDays: 7, maxScore: 100 },
    phases: [
      { name: 'Reposition', timeframe: 'visit 1', gate: 'Negative Dix-Hallpike after manoeuvre' },
      { name: 'Habituate', timeframe: 'visits 2–4', gate: 'No positional vertigo for 7 days' },
      {
        name: 'Discharge',
        timeframe: 'visit 6 at most',
        gate: 'DHI ≤ 16 · self-management taught',
      },
    ],
    codes: [
      { code: '97112', usage: 'core, every phase' },
      { code: '97116', usage: 'as needed' },
    ],
    documentation: {
      subjectivePrompts: 'rolling in bed, looking up, falls, nausea',
      hepStartingSet: 'Brandt-Daroff if residual symptoms',
      progressNoteEvery: 6,
    },
    patients: ['Grace Lindqvist'],
    versions: history(
      ['1.4', '2026-05-19', 'Same-day discharge path added'],
      ['1.3', '2025-12-01', 'DHI every 7 days'],
    ),
  }),
  template('TPL-1011', 'tpl.foot.plantar', 'Heel — plantar fasciitis', '1.0', {
    matcher: {
      regions: [...both('ankle'), ...both('foot')],
      dxFamilies: ['M72.2'],
      chronicity: 'any',
      surgical: 'any',
    },
    measures: [
      { name: 'First-step pain', unit: '/10' },
      { name: 'Ankle dorsiflexion, knee to wall', unit: 'cm' },
      { name: 'Single-leg heel raises', unit: 'reps' },
    ],
    outcome: { name: 'FAAM', cadenceDays: 14, maxScore: 84 },
    phases: [
      { name: 'Unload', timeframe: 'wk 0–2', gate: 'First-step pain ≤ 4/10' },
      { name: 'Load', timeframe: 'wk 2–8', gate: '20 single-leg heel raises with toe wedge' },
      { name: 'Return to impact', timeframe: 'wk 8+', gate: 'Walk 30 min pain-free' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97140', usage: 'phases I–II' },
    ],
    documentation: {
      subjectivePrompts: 'first steps, footwear, standing hours, running volume',
      hepStartingSet: 'Plantar fascia stretch · calf raises with toe wedge',
      progressNoteEvery: 10,
    },
    patients: ['Marco Silva'],
    versions: history(['1.0', '2025-08-11', 'Initial version']),
  }),
  template('TPL-1012', 'tpl.ankle.postop', 'Ankle — post-op or post-immobilisation', '1.5', {
    matcher: {
      regions: both('ankle'),
      dxFamilies: ['S82', 'S93'],
      chronicity: 'any',
      surgical: 'yes',
    },
    measures: [
      { name: 'Ankle dorsiflexion, knee to wall', unit: 'cm' },
      { name: 'Figure-of-eight swelling', unit: 'cm' },
      { name: 'Single-leg balance', unit: 'sec' },
    ],
    outcome: { name: 'LEFS', cadenceDays: 14, maxScore: 80 },
    phases: [
      { name: 'Protected motion', timeframe: 'wk 0–4', gate: 'Swelling within 1 cm · boot weaned' },
      { name: 'Strength & balance', timeframe: 'wk 4–10', gate: 'Single-leg balance 30 sec' },
      { name: 'Impact', timeframe: 'wk 10+', gate: 'Hop symmetry ≥ 90%' },
    ],
    codes: [
      { code: '97110', usage: 'core, every phase' },
      { code: '97116', usage: 'phases I–II' },
      { code: '97112', usage: 'phase II onward' },
    ],
    documentation: {
      subjectivePrompts: 'weight-bearing status, swelling by evening, stairs, driving',
      hepStartingSet: 'Ankle alphabet · towel stretch · seated heel raises',
      progressNoteEvery: 10,
    },
    patients: ['Ruth Abara'],
    versions: history(['1.5', '2026-04-02', 'Balance gate moved to phase II']),
  }),
  {
    ...template('TPL-1013', 'tpl.wrist.stiffness', 'Wrist — post-immobilisation stiffness', null, {
      matcher: {
        regions: both('wrist'),
        dxFamilies: ['M25.63'],
        chronicity: 'any',
        surgical: 'any',
      },
      measures: [
        { name: 'Wrist extension AROM', unit: '°' },
        { name: 'Grip strength', unit: 'kg' },
      ],
      outcome: null,
      phases: [{ name: 'Motion', timeframe: 'wk 0–4', gate: 'Extension ≥ 45°' }],
      codes: [{ code: '97110', usage: 'core, every phase' }],
      documentation: {
        subjectivePrompts: null,
        hepStartingSet: null,
        progressNoteEvery: 10,
      },
      versions: [{ publishedAt: '2026-08-12T14:20:00.000Z' }],
    }),
    status: 'draft',
    owner: 'J. Park, PT',
    versions: [],
  },
];
