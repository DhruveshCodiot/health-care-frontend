/**
 * Geometry for the anatomy pain map: a male and a female figure, front and back.
 *
 * Outlines, arm/torso split and landmarks are the classic male and female figures. Clickable
 * regions come from the classic `regionShapes` (same 42 region codes), with curved boundaries
 * in place of the straight cuts. On top we draw "seams" (thin lines in the card colour):
 * muscle groups on the male figure, softer body lines (bust, waist) on the female one, plus
 * hair - short for the male figure, long with a ponytail for the female one.
 *
 * Lines are written once for a reference body (the average of both figures) and moved to
 * each figure's landmarks (chest, waist, lumbar, gluteal fold) by `levelMap`.
 *
 * Coordinates: same 240 x 530 space as the classic map, midline x = 120.
 */
import {
  BODY_GENDERS,
  BODY_PARTS,
  BODY_SIDES,
  BODY_VIEWS,
  formatBodyPart,
  isAvailableInView,
} from '../BodyPainSelector/bodyParts.config';
import {
  FEMALE_LEVELS,
  FEMALE_OUTLINE,
  FEMALE_SPLIT,
  interpolate,
  MALE_LEVELS,
  MALE_OUTLINE,
  MALE_SPLIT,
  mirrored,
  openPath,
  place,
  polygonPath,
  regionShapes,
  round,
  screenSideOf,
  smoothClosedPath,
  splitEdge,
} from '../BodyPainSelector/anatomy';

/** Cropped to the figure (with room for the hair), so two figures fit side by side. */
export const FIGURE_VIEWBOX = { x: 44, y: 0, width: 152, height: 524 };

const PROFILES = {
  [BODY_GENDERS.MALE]: { outline: MALE_OUTLINE, split: MALE_SPLIT, levels: MALE_LEVELS },
  [BODY_GENDERS.FEMALE]: { outline: FEMALE_OUTLINE, split: FEMALE_SPLIT, levels: FEMALE_LEVELS },
};

/** Reference body the lines below are written for (average of both figures). */
const L = Object.fromEntries(
  Object.entries(MALE_LEVELS).map(([key, value]) => [key, (value + FEMALE_LEVELS[key]) / 2]),
);

/** Moves a reference-body y onto a figure, landmark by landmark (piecewise linear). */
const levelMap = (levels) => {
  const keys = ['neckBase', 'chestBottom', 'abdomenBottom', 'lumbar', 'gluteal', 'kneeTop'];
  const table = [[0, 0], ...keys.map((key) => [L[key], levels[key]]), [600, 600]];
  return (y) => interpolate(table, y);
};

/** Regions drawn in the lighter "head" tone (the image style: grey head, dark body). */
const HEAD_REGIONS = new Set(['head', 'forehead', 'face', 'left_ear', 'right_ear']);

/** Hair-coloured regions: the crown on the front figure, the back of the head on the back. */
const HAIR_REGIONS = new Set(['head']);

// ---------- curved region boundaries ----------

const FAR = 100;

/** Points along an open Catmull-Rom curve through `points` (keeps the end points). */
const smoothCurve = (points, steps = 5) => {
  const out = [points[0]];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(i - 1, 0)];
    const [p1, p2] = [points[i], points[i + 1]];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k) =>
        0.5 *
        (2 * p1[k] +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([at(0), at(1)]);
    }
  }
  return out;
};

const reversed = (points) => [...points].reverse();

/**
 * Replaces the classic straight cuts with lines that follow muscles: the lower edge of the
 * chest, the "V" of the lower abdomen, rounded kneecaps, the gluteal fold. Same region codes,
 * so selections are interchangeable with the classic map.
 */
const muscleShapes = (shapes, view, gender, profile) => {
  const { split, levels } = profile;
  const my = levelMap(levels);
  const S = (y) => interpolate(split, my(y));
  const edge = (y1, y2) => splitEdge(split, my(y1), my(y2));
  const at = (y) => [S(y), my(y)];
  const curve = (points, steps) =>
    smoothCurve(
      points.map(([dx, y]) => [dx, my(y)]),
      steps,
    );
  const female = gender === BODY_GENDERS.FEMALE;

  // knee: arched above and below the kneecap (both views)
  const kneeTop = [
    ...curve([
      [0, 353],
      [11, 349],
      [23.5, 345.5],
      [36, 349],
      [50, 352],
    ]),
    [FAR, 352],
  ];
  const kneeBottom = [
    ...curve([
      [0, 384],
      [11, 389],
      [23.5, 392],
      [36, 389],
      [50, 386],
    ]),
    [FAR, 386],
  ];
  const next = {
    ...shapes,
    knee: [...kneeTop, ...reversed(kneeBottom)],
    shin: [...kneeBottom, [FAR, levels.ankleTop], [0, levels.ankleTop]],
    calf: [...kneeBottom, [FAR, levels.ankleTop], [0, levels.ankleTop]],
  };
  const torsoTop = [
    [0, levels.neckBase],
    [14, levels.neckBase - 1],
    [20, 88],
    [30, 100],
  ];

  if (view === BODY_VIEWS.FRONT) {
    // lower edge of the pectorals, into the armpit
    const pec = [
      // female: the rounded underside of the bust; male: the pectorals
      ...curve(
        female
          ? [
              [0, 145],
              [6, 153],
              [16, 157],
              [26, 152],
              [31, 141],
            ]
          : [
              [0, 148],
              [9, 152],
              [18, 153.5],
              [26, 149],
              [31, 142],
            ],
      ),
      at(140),
    ];
    // waist line under the abdomen, and the "V" (iliac line) down to the groin
    const waist = curve([
      [0, 226],
      [14, 223],
      [24, 219.5],
      [33, 215.5],
    ]);
    const vLine = curve([
      [33, 215.5],
      [27, 229],
      [21, 246],
      [16, levels.thighTop - 2],
    ]);
    return {
      ...next,
      chest: [...torsoTop, ...edge(116, 140), ...reversed(pec)],
      abdomen: [...pec, ...edge(140, 214), at(214), ...reversed(waist)],
      pelvis: [...waist, ...vLine.slice(1), [0, levels.crotch]],
      hip: [at(214), ...edge(214, 264), [16, levels.thighTop - 2], ...reversed(vLine).slice(1)],
      thigh: [
        [0, levels.crotch],
        [16, levels.thighTop - 2],
        ...edge(264, 300),
        [FAR, 300],
        ...reversed(kneeTop),
      ],
    };
  }

  // back: shoulder-blade line, top of the glutes, gluteal fold
  const blades = [
    ...curve([
      [0, 166],
      [12, 164],
      [24, 159],
      [32, 153],
    ]),
    at(150),
  ];
  const gluteTop = [
    ...curve([
      [0, 236],
      [12, 238],
      [26, 240],
      [37, 243],
    ]),
    at(245),
  ];
  const gluteFold = [
    ...curve([
      [0, 271],
      [9, 279],
      [20, 282.5],
      [32, 279.5],
      [42, 273],
    ]),
    at(275),
  ];
  return {
    ...next,
    upper_back: [...torsoTop, ...edge(116, 150), ...reversed(blades)],
    lower_back: [...blades, ...edge(150, my(L.lowerBack)), [0, my(L.lowerBack)]],
    lumbar: [[0, my(L.lowerBack)], ...edge(my(L.lowerBack), 245), ...reversed(gluteTop)],
    hip: [...gluteTop, ...edge(245, 275), ...reversed(gluteFold)],
    thigh: [...gluteFold, ...edge(275, 300), [FAR, 300], ...reversed(kneeTop)],
  };
};

// ---------- muscle seams (half-space [dx, y]; `curve` = smoothed) ----------

const FRONT_SEAMS = {
  central: [
    // sternum and linea alba
    {
      male: true,
      d: [
        [0, 90],
        [0, 214],
      ],
    },
    // female: navel and a soft centre line
    {
      female: true,
      d: [
        [0, 168],
        [0, 196],
      ],
    },
    { female: true, ellipse: [0, 203, 0.8, 1.3] },
    // female: line between the breasts
    {
      female: true,
      d: [
        [0, 132],
        [0, 146],
      ],
    },
  ],
  paired: [
    // sternocleidomastoid
    {
      d: [
        [4, 83],
        [9, 75],
        [12.5, 66],
      ],
      curve: true,
    },
    // clavicle
    {
      d: [
        [4, 87],
        [17, 84.5],
        [29, 90],
      ],
      curve: true,
    },
    // deltoid front edge
    {
      d: [
        [27, 92],
        [33.5, 104],
        [38, 117],
      ],
      curve: true,
    },
    // pectoral split from the deltoid, into the armpit
    {
      d: [
        [31, 142],
        [34, 128],
      ],
      curve: true,
    },
    // rectus abdominis outer border
    {
      male: true,
      d: [
        [13.5, 153],
        [14.5, 182],
        [13.5, 206],
        [12, 223],
      ],
      curve: true,
    },
    // abdominal tendons
    {
      male: true,
      d: [
        [0, 172],
        [13.8, 170],
      ],
    },
    {
      male: true,
      d: [
        [0, 190],
        [14.3, 188],
      ],
    },
    {
      male: true,
      d: [
        [0, 207],
        [12.5, 206],
      ],
    },
    // serratus
    {
      male: true,
      d: [
        [29.5, 152],
        [22.5, 158],
      ],
    },
    {
      male: true,
      d: [
        [29.5, 162],
        [21, 168],
      ],
    },
    {
      male: true,
      d: [
        [28.5, 172],
        [19.5, 178],
      ],
    },
    // biceps
    {
      male: true,
      d: [
        [42, 122],
        [44.5, 140],
        [45.5, 160],
      ],
      curve: true,
    },
    // forearm flexors / brachioradialis
    {
      d: [
        [44, 188],
        [48.5, 204],
        [52.5, 226],
      ],
      curve: true,
    },
    // thumb
    {
      d: [
        [55, 250],
        [52, 262],
      ],
      curve: true,
    },
    // fingers
    {
      d: [
        [57, 274],
        [57, 290],
      ],
    },
    {
      d: [
        [61.5, 272],
        [61.5, 287],
      ],
    },
    // sartorius
    {
      d: [
        [37, 262],
        [25, 296],
        [14, 346],
      ],
      curve: true,
    },
    // vastus lateralis
    {
      male: true,
      d: [
        [37.5, 284],
        [33.5, 318],
        [29.5, 348],
      ],
      curve: true,
    },
    // vastus medialis teardrop
    {
      d: [
        [13, 324],
        [18.5, 338],
        [17, 352],
      ],
      curve: true,
    },
    // kneecap
    { ellipse: [23.5, 369, 6.2, 8.2] },
    // tibialis anterior / inner calf
    {
      d: [
        [24, 392],
        [24.5, 426],
        [21, 462],
      ],
      curve: true,
    },
    {
      d: [
        [17, 394],
        [16.5, 430],
        [16.5, 460],
      ],
      curve: true,
    },
    // toes
    {
      d: [
        [16, 504],
        [16, 513],
      ],
    },
    {
      d: [
        [21, 503],
        [21, 512],
      ],
    },
  ],
};

const BACK_SEAMS = {
  central: [
    // spine
    {
      d: [
        [0, 72],
        [0, L.lumbar],
      ],
    },
    // gluteal cleft
    {
      d: [
        [0, L.lumbar + 6],
        [0, L.gluteal - 2],
      ],
    },
  ],
  paired: [
    // trapezius
    {
      d: [
        [11, 70],
        [17, 82],
        [30, 91],
      ],
      curve: true,
    },
    {
      d: [
        [31, 96],
        [19, 118],
        [7, 148],
        [0, 164],
      ],
      curve: true,
    },
    // rear deltoid
    {
      d: [
        [27, 93],
        [35, 106],
        [39.5, 118],
      ],
      curve: true,
    },
    // shoulder blade / infraspinatus
    {
      d: [
        [15, 108],
        [27, 101],
        [33, 116],
        [24, 130],
        [13, 124],
      ],
      curve: true,
    },
    // latissimus dorsi
    {
      male: true,
      d: [
        [34, 124],
        [26, 158],
        [18, 186],
        [8, 204],
      ],
      curve: true,
    },
    // erector spinae
    {
      d: [
        [6.5, 168],
        [7.5, 200],
        [6.5, L.lumbar - 2],
      ],
      curve: true,
    },
    // triceps
    {
      male: true,
      d: [
        [44, 124],
        [46, 142],
        [45.5, 160],
      ],
      curve: true,
    },
    // forearm extensors
    {
      d: [
        [45, 190],
        [49, 206],
        [52.5, 226],
      ],
      curve: true,
    },
    // fingers
    {
      d: [
        [57, 274],
        [57, 290],
      ],
    },
    {
      d: [
        [61.5, 272],
        [61.5, 287],
      ],
    },
    // hamstrings
    {
      d: [
        [22, 286],
        [23, 318],
        [22.5, 350],
      ],
      curve: true,
    },
    {
      d: [
        [33, 292],
        [30, 322],
        [30, 350],
      ],
      curve: true,
    },
    // gluteus medius
    {
      d: [
        [30, 241],
        [36, 256],
        [41, 262],
      ],
      curve: true,
    },
    // knee crease
    {
      d: [
        [15, 371],
        [23.5, 374],
        [32, 370],
      ],
      curve: true,
    },
    // gastrocnemius heads
    {
      d: [
        [23, 392],
        [23, 414],
      ],
    },
    {
      d: [
        [13.5, 418],
        [22, 434],
        [31.5, 416],
      ],
      curve: true,
    },
    // Achilles tendon
    {
      d: [
        [18.5, 440],
        [19, 476],
      ],
    },
  ],
};

const toLine = (seam, screenSide, my) => {
  if (seam.ellipse) {
    const [dx, cy, rx, ry] = seam.ellipse;
    return { kind: 'ellipse', cx: round(120 + screenSide * dx), cy: round(my(cy)), rx, ry };
  }
  const d = seam.d.map(([dx, y]) => [dx, my(y)]);
  return { kind: 'path', d: openPath({ ...seam, d: place(d, screenSide) }) };
};

/** `male: true` lines (six-pack, serratus...) only on the male figure, `female: true` only on the female one. */
const seamLines = (view, gender, levels) => {
  const seams = view === BODY_VIEWS.FRONT ? FRONT_SEAMS : BACK_SEAMS;
  const female = gender === BODY_GENDERS.FEMALE;
  const keep = (seam) => (female ? !seam.male : !seam.female);
  const my = levelMap(levels);
  return [
    ...seams.central.filter(keep).map((seam) => toLine(seam, 1, my)),
    ...seams.paired.filter(keep).flatMap((seam) => [toLine(seam, -1, my), toLine(seam, 1, my)]),
  ];
};

// ---------- hair (absolute coordinates, decorative) ----------

const LONG_HAIR =
  'M95.5 58C91.5 41 92.5 16 106 6.5C112 2.5 128 2.5 134 6.5C147.5 16 148.5 41 144.5 58L120 56Z';

/**
 * `behind`: drawn under the body, so only the part outside the head shows (volume around the
 * head, the ponytail beside the neck). `over`: drawn on top (the ponytail down the back); it
 * never takes clicks, so the regions underneath stay selectable.
 */
const HAIR = {
  [BODY_GENDERS.MALE]: {
    [BODY_VIEWS.FRONT]: {
      behind: ['M98 32C96 16.5 105.5 4 120 4C134.5 4 144 16.5 142 32L120 28Z'],
      over: [],
    },
    [BODY_VIEWS.BACK]: {
      behind: ['M97.5 40C95.5 19 105 4 120 4C135 4 144.5 19 142.5 40L120 44Z'],
      over: [],
    },
  },
  [BODY_GENDERS.FEMALE]: {
    [BODY_VIEWS.FRONT]: {
      behind: [
        LONG_HAIR,
        // ponytail hanging behind, beside the neck
        'M103 14C86.5 18 82 42 86 66C89 84 95.5 97 100.5 92C103.5 88 98.5 74 99 60C99.5 44 102.5 30 108 20Z',
      ],
      over: [],
    },
    [BODY_VIEWS.BACK]: {
      behind: [LONG_HAIR],
      over: [
        // ponytail down the back of the neck, and its hair tie
        'M114.5 40C110.5 56 111 76 115.5 94C117.5 101 122.5 101 124.5 94C129 76 129.5 56 125.5 40Z',
      ],
      tie: 'M113 37.5H127V43.5H113Z',
    },
  },
};

// ---------- public API ----------

/**
 * Accessible name of a region on a figure. Both figures are on screen together, so a region
 * that exists on both (e.g. a knee) says which one it is on the back figure.
 */
export const regionLabel = (code, view) =>
  view === BODY_VIEWS.BACK && isAvailableInView(code, BODY_VIEWS.FRONT)
    ? `${formatBodyPart(code)} (back)`
    : formatBodyPart(code);

const cache = new Map();

/**
 * One figure: `{ silhouette, regions: [{ code, d, tone }], seams, hair: { behind, over, tie? },
 * sideLabels }`. `tone` is 'hair', 'head' or 'body'. Unknown genders draw the male figure.
 */
export const getMuscleAnatomy = (gender, view) => {
  const figure = PROFILES[gender] ? gender : BODY_GENDERS.MALE;
  const key = `${figure}|${view}`;
  if (cache.has(key)) return cache.get(key);

  const profile = PROFILES[figure];
  const silhouette = smoothClosedPath([
    ...place(profile.outline, 1),
    ...place(profile.outline.slice(1, -1).reverse(), -1),
  ]);
  const shapes = muscleShapes(
    regionShapes(profile.levels, profile.split, view),
    view,
    figure,
    profile,
  );
  const regions = Object.values(BODY_PARTS)
    .filter((part) => part.views.includes(view))
    .map((part) => {
      const half = shapes[part.code.replace(/^(left|right)_/, '')];
      const points =
        part.side === BODY_SIDES.CENTER
          ? mirrored(half)
          : place(half, screenSideOf(part.side, view));
      return {
        code: part.code,
        d: polygonPath(points),
        tone: HAIR_REGIONS.has(part.code) ? 'hair' : HEAD_REGIONS.has(part.code) ? 'head' : 'body',
      };
    })
    // ears last: they overlap the head regions
    .sort((a, b) => Number(a.code.endsWith('_ear')) - Number(b.code.endsWith('_ear')));

  const anatomy = {
    silhouette,
    regions,
    seams: seamLines(view, figure, profile.levels),
    hair: HAIR[figure][view],
    sideLabels: view === BODY_VIEWS.FRONT ? { left: 'R', right: 'L' } : { left: 'L', right: 'R' },
  };
  cache.set(key, anatomy);
  return anatomy;
};
