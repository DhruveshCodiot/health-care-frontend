/**
 * Anatomy geometry for the pain map (male / female, front / back).
 *
 * Each figure is an anatomical outline described for one half of the body as `[dx, y]`
 * points (dx = distance from the midline), mirrored and smoothed into the silhouette path.
 * Clickable regions are simple polygons in the same half-space, cut to the silhouette with a
 * clip path, so every region follows the body contour exactly. Region boundaries between the
 * arm and the torso follow the gap between them (`split`).
 *
 * Coordinates: viewBox 0 0 240 530, midline x = 120. Front view shows the patient's right
 * side on the viewer's left; the back view mirrors that.
 */
import { BODY_GENDERS, BODY_PARTS, BODY_SIDES, BODY_VIEWS } from './bodyParts.config';

export const VIEWBOX = { width: 240, height: 530 };
export const CX = VIEWBOX.width / 2;
const FAR = 100; // beyond the widest point of the figure; the clip path trims it

/** Shift the arm (and hand) outward: points between two indices, inclusive. */
const shiftOut = (points, from, to, amount) =>
  points.map(([dx, y], index) => (index >= from && index <= to ? [dx + amount, y] : [dx, y]));

/**
 * Enlarge the head (the first `count` points) around its centre so it is about 1/7.5 of the
 * standing height, as in an adult.
 */
const scaleHead = (points, count, cy, sx, sy) =>
  points.map(([dx, y], index) => (index < count ? [dx * sx, cy + (y - cy) * sy] : [dx, y]));

export const MALE_OUTLINE = scaleHead(
  [
    // head and neck (ear bump at y 36-50)
    [0, 12],
    [9, 13.5],
    [15.5, 18.5],
    [18.8, 27],
    [19.4, 34],
    [22, 36],
    [23, 42],
    [21.6, 49],
    [18.4, 52],
    [16.5, 57],
    [12.5, 63],
    [9.8, 67],
    [9.6, 74],
    [11, 79],
    // trapezius and deltoid
    [20, 83],
    [33, 87],
    [44, 92],
    [50.5, 100],
    [53.5, 112],
    // outer arm to the wrist
    [55, 128],
    [56.5, 146],
    [58, 166],
    [60, 186],
    [62, 208],
    [63.5, 230],
    [64.5, 242],
    // hand
    [67.5, 254],
    [68.5, 268],
    [67, 282],
    [63.5, 292],
    [58.5, 295],
    [54, 290],
    [52, 278],
    [51, 262],
    [50, 248],
    // inner arm up to the armpit
    [48.5, 232],
    [46.5, 210],
    [44, 188],
    [42, 170],
    [41, 150],
    [39.5, 132],
    [37, 116],
    // torso: ribcage, waist, iliac crest, hip
    [35.5, 124],
    [34.5, 142],
    [33, 162],
    [31, 184],
    [31.5, 202],
    [35, 220],
    [39.5, 238],
    [42, 256],
    // outer leg: thigh, knee, calf, ankle
    [42.5, 276],
    [41, 300],
    [38.5, 326],
    [35.5, 350],
    [34.5, 366],
    [34.5, 382],
    [35.5, 400],
    [33.5, 424],
    [28.5, 452],
    [25, 470],
    [25.5, 484],
    // foot
    [28, 496],
    [27.5, 507],
    [22, 513],
    [14, 514.5],
    [9.5, 511],
    [9, 500],
    [10, 486],
    // inner leg up to the crotch
    [11, 470],
    [12.5, 448],
    [14, 424],
    [14.5, 404],
    [13.5, 384],
    [13, 366],
    [11.5, 344],
    [8.5, 316],
    [5, 292],
    [2, 274],
    [0, 271],
  ],
  12,
  38,
  1.12,
  1.16,
);

export const FEMALE_OUTLINE = scaleHead(
  shiftOut(
    [
      // head and neck
      [0, 14],
      [8.5, 15.5],
      [14.8, 20],
      [18, 28.5],
      [18.6, 35],
      [21, 37.5],
      [21.8, 43],
      [20.6, 49.5],
      [17.6, 52.5],
      [15.6, 57.5],
      [11.8, 63],
      [9, 67],
      [8.6, 74],
      [10, 79],
      // narrower shoulders
      [18, 83],
      [29, 87],
      [38, 92],
      [44, 100],
      [47, 112],
      // outer arm
      [48.5, 128],
      [50, 146],
      [51.5, 166],
      [53.5, 186],
      [55.5, 208],
      [57, 230],
      [58, 241],
      // hand
      [61, 252],
      [62, 266],
      [60.5, 280],
      [57, 289],
      [52.5, 292],
      [48.5, 287],
      [46.5, 275],
      [45.8, 260],
      [45, 247],
      // inner arm
      [43.8, 231],
      [42, 210],
      [40, 189],
      [38.4, 170],
      [37.5, 150],
      [36, 132],
      [33.5, 116],
      // torso: bust, defined waist, wider hips
      [32.6, 124],
      [33.2, 136],
      [32.4, 148],
      [29.5, 160],
      [26.5, 176],
      [25.8, 190],
      [28, 206],
      [33, 224],
      [38.5, 242],
      [42, 260],
      // outer leg
      [42.5, 278],
      [40.5, 302],
      [37.5, 328],
      [34, 350],
      [32.5, 366],
      [32.5, 382],
      [33.5, 400],
      [31.5, 424],
      [26.5, 452],
      [22.8, 470],
      [23.3, 484],
      // foot
      [25.5, 495],
      [25, 506],
      [20, 512],
      [12.5, 513.5],
      [8.5, 510],
      [8, 499],
      [9, 486],
      // inner leg
      [10, 470],
      [11.5, 448],
      [13, 424],
      [13.5, 404],
      [12.5, 384],
      [12, 366],
      [10.5, 344],
      [7.5, 316],
      [4.5, 292],
      [2, 276],
      [0, 273],
    ],
    // the arm hangs a little further from the torso so the bust and arm stay apart
    18,
    41,
    2,
  ),
  12,
  39,
  1.1,
  1.15,
);

/** Midline of the gap between arm and torso / thigh, as `[y, dx]` (linear in between). */
export const MALE_SPLIT = [
  [80, 30],
  [116, 36.5],
  [132, 37.3],
  [150, 37.7],
  [170, 37.3],
  [188, 37.5],
  [210, 39.7],
  [232, 43],
  [248, 45.8],
  [262, 46.6],
  [278, 47.2],
  [300, 47],
  [600, 47],
];
export const FEMALE_SPLIT = [
  [80, 28],
  [116, 35],
  [132, 36.6],
  [150, 36.5],
  [170, 35],
  [189, 34.8],
  [210, 38],
  [231, 41.5],
  [247, 44.5],
  [260, 46],
  [275, 46.5],
  [292, 47],
  [600, 47],
];

/** Body landmarks (y) that region boundaries hang from. */
export const MALE_LEVELS = {
  crown: 19.5,
  brow: 35.7,
  earTop: 32,
  earBottom: 55.5,
  chin: 68,
  neckBase: 82,
  shoulderBottom: 118,
  chestBottom: 150,
  abdomenBottom: 215,
  thighTop: 262,
  crotch: 268,
  elbowTop: 166,
  elbowBottom: 186,
  wristTop: 230,
  wristBottom: 246,
  fingers: 272,
  upperBack: 160,
  lowerBack: 200,
  lumbar: 232,
  gluteal: 272,
  kneeTop: 350,
  kneeBottom: 388,
  ankleTop: 466,
  ankleBottom: 486,
  toes: 502,
};
export const FEMALE_LEVELS = {
  crown: 20.5,
  brow: 36.7,
  earTop: 32,
  earBottom: 55,
  chin: 67.5,
  neckBase: 82,
  shoulderBottom: 116,
  chestBottom: 160,
  abdomenBottom: 218,
  thighTop: 266,
  crotch: 272,
  elbowTop: 162,
  elbowBottom: 182,
  wristTop: 228,
  wristBottom: 244,
  fingers: 268,
  upperBack: 160,
  lowerBack: 202,
  lumbar: 234,
  gluteal: 276,
  kneeTop: 350,
  kneeBottom: 388,
  ankleTop: 466,
  ankleBottom: 486,
  toes: 501,
};

const PROFILES = {
  [BODY_GENDERS.MALE]: { outline: MALE_OUTLINE, split: MALE_SPLIT, levels: MALE_LEVELS },
  [BODY_GENDERS.FEMALE]: { outline: FEMALE_OUTLINE, split: FEMALE_SPLIT, levels: FEMALE_LEVELS },
};

// ---------- geometry helpers ----------

export const interpolate = (table, y) => {
  if (y <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    const [y1, x1] = table[i];
    if (y <= y1) {
      const [y0, x0] = table[i - 1];
      return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
    }
  }
  return table[table.length - 1][1];
};

/** Points along the arm/torso split line between two levels (top to bottom). */
export const splitEdge = (split, y1, y2, steps = 6) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const y = y1 + ((y2 - y1) * i) / steps;
    return [interpolate(split, y), y];
  });

export const round = (value) => Math.round(value * 10) / 10;

/** Closed Catmull-Rom spline through the points, as cubic Béziers. */
export const smoothClosedPath = (points) => {
  const n = points.length;
  const at = (i) => points[(i + n) % n];
  let d = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
  }
  return `${d}Z`;
};

export const polygonPath = (points) =>
  `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;

/** Half-space points -> absolute, on the given screen side (-1 viewer's left, +1 right). */
export const place = (points, screenSide) => points.map(([dx, y]) => [CX + screenSide * dx, y]);

/** A midline region from its right-half outline (starting and ending on the midline). */
export const mirrored = (half) => [...place(half, 1), ...place([...half].reverse(), -1)];

/** Viewer-side of a body side: front view shows the patient's right on the viewer's left. */
export const screenSideOf = (side, view) => {
  const front = view === BODY_VIEWS.FRONT;
  if (side === BODY_SIDES.RIGHT) return front ? -1 : 1;
  return front ? 1 : -1;
};

// ---------- region shapes (half-space) ----------

/** Half-space polygon for each region base name, given landmarks L and split line. */
export const regionShapes = (L, split, view) => {
  const S = (y) => interpolate(split, y);
  const band = (y1, y2) => [...splitEdge(split, y1, y2), [FAR, y2], [FAR, y1]];
  const front = view === BODY_VIEWS.FRONT;
  const torsoTop = [
    [0, L.neckBase],
    [14, L.neckBase - 1],
    [20, 88],
    [30, 100],
  ];

  return {
    head: front
      ? [
          [0, 0],
          [32, 0],
          [32, L.crown],
          [0, L.crown],
        ]
      : [
          [0, 0],
          [32, 0],
          [32, L.earTop],
          [21, L.earTop],
          [21, L.chin],
          [0, L.chin],
        ],
    forehead: [
      [0, L.crown],
      [32, L.crown],
      [32, L.earTop],
      [21, L.earTop],
      [21, L.brow],
      [0, L.brow],
    ],
    face: [
      [0, L.brow],
      [21, L.brow],
      [21, L.earBottom],
      [32, L.earBottom],
      [32, L.chin],
      [0, L.chin],
    ],
    ear: [
      [21, L.earTop],
      [32, L.earTop],
      [32, L.earBottom],
      [21, L.earBottom],
    ],
    neck: [
      [0, L.chin],
      [16, L.chin],
      [16, L.neckBase - 1],
      [0, L.neckBase],
    ],
    shoulder: [
      [14, L.neckBase - 1],
      [16, L.chin + 8],
      [FAR, L.chin + 8],
      [FAR, L.shoulderBottom],
      [S(L.shoulderBottom), L.shoulderBottom],
      [30, 100],
      [20, 88],
    ],
    chest: [...torsoTop, ...splitEdge(split, L.shoulderBottom, L.chestBottom), [0, L.chestBottom]],
    upper_back: [...torsoTop, ...splitEdge(split, L.shoulderBottom, L.upperBack), [0, L.upperBack]],
    abdomen: [
      [0, L.chestBottom],
      ...splitEdge(split, L.chestBottom, L.abdomenBottom),
      [0, L.abdomenBottom],
    ],
    lower_back: [[0, L.upperBack], ...splitEdge(split, L.upperBack, L.lowerBack), [0, L.lowerBack]],
    lumbar: [[0, L.lowerBack], ...splitEdge(split, L.lowerBack, L.lumbar), [0, L.lumbar]],
    pelvis: [
      [0, L.abdomenBottom],
      [16, L.abdomenBottom],
      [16, L.thighTop - 2],
      [0, L.crotch],
    ],
    hip: front
      ? [
          [16, L.abdomenBottom],
          ...splitEdge(split, L.abdomenBottom, L.thighTop),
          [16, L.thighTop - 2],
        ]
      : [[0, L.lumbar], ...splitEdge(split, L.lumbar, L.gluteal), [0, L.gluteal]],
    thigh: front
      ? [
          [0, L.crotch],
          [16, L.thighTop - 2],
          ...splitEdge(split, L.thighTop, 300),
          [FAR, 300],
          [FAR, L.kneeTop],
          [0, L.kneeTop],
        ]
      : [
          [0, L.gluteal],
          ...splitEdge(split, L.gluteal, 300),
          [FAR, 300],
          [FAR, L.kneeTop],
          [0, L.kneeTop],
        ],
    knee: [
      [0, L.kneeTop],
      [FAR, L.kneeTop],
      [FAR, L.kneeBottom],
      [0, L.kneeBottom],
    ],
    shin: [
      [0, L.kneeBottom],
      [FAR, L.kneeBottom],
      [FAR, L.ankleTop],
      [0, L.ankleTop],
    ],
    calf: [
      [0, L.kneeBottom],
      [FAR, L.kneeBottom],
      [FAR, L.ankleTop],
      [0, L.ankleTop],
    ],
    ankle: [
      [0, L.ankleTop],
      [FAR, L.ankleTop],
      [FAR, L.ankleBottom],
      [0, L.ankleBottom],
    ],
    foot: front
      ? [
          [0, L.ankleBottom],
          [FAR, L.ankleBottom],
          [FAR, L.toes],
          [0, L.toes],
        ]
      : [
          [0, L.ankleBottom],
          [FAR, L.ankleBottom],
          [FAR, 530],
          [0, 530],
        ],
    toes: [
      [0, L.toes],
      [FAR, L.toes],
      [FAR, 530],
      [0, 530],
    ],
    arm: band(L.shoulderBottom, L.elbowTop),
    elbow: band(L.elbowTop, L.elbowBottom),
    forearm: band(L.elbowBottom, L.wristTop),
    wrist: band(L.wristTop, L.wristBottom),
    hand: band(L.wristBottom, L.fingers),
    fingers: band(L.fingers, 300),
  };
};

// ---------- decorative anatomy lines ----------

/** Subtle, non-interactive surface lines (clavicles, kneecaps, spine...). Half-space paths. */
const detailLines = (gender, view, L) => {
  const female = gender === BODY_GENDERS.FEMALE;
  if (view === BODY_VIEWS.FRONT) {
    return {
      paired: [
        // clavicle
        {
          d: [
            [5, 87],
            [17, 83],
            [31, 89],
          ],
          curve: true,
        },
        // pectoral / bust contour
        female
          ? {
              d: [
                [7, 151],
                [20, 163],
                [33, 143],
              ],
              curve: true,
            }
          : {
              d: [
                [3, 140],
                [19, 147],
                [33, 134],
              ],
              curve: true,
            },
        // inguinal line
        {
          d: [
            [36, L.abdomenBottom + 22],
            [25, L.abdomenBottom + 40],
            [9, L.crotch - 2],
          ],
          curve: true,
        },
        // kneecap
        { ellipse: [female ? 22.5 : 24, 369, 6.5, 8.5] },
        // ankle bone
        { ellipse: [female ? 21 : 23, 476, 2, 2.6] },
      ],
      central: [
        // linea alba and navel
        {
          d: [
            [0, L.chestBottom + 4],
            [0, L.chestBottom + 38],
          ],
        },
        { ellipse: [0, female ? 200 : 196, 1.6, 2.4] },
      ],
    };
  }
  return {
    paired: [
      // scapula
      {
        d: [
          [11, 104],
          [27, 98],
          [31, 118],
          [27, 136],
          [13, 134],
        ],
        curve: true,
      },
      // lumbar dimple
      { ellipse: [9, L.lumbar - 6, 1.3, 1.6] },
      // gluteal fold
      {
        d: [
          [3, L.gluteal - 2],
          [18, L.gluteal + 5],
          [37, L.gluteal - 6],
        ],
        curve: true,
      },
      // knee crease
      {
        d: [
          [14, 369],
          [24, 372],
          [33, 367],
        ],
        curve: true,
      },
      // Achilles tendon line
      {
        d: [
          [18, 440],
          [18.5, 476],
        ],
      },
    ],
    central: [
      // spine and gluteal cleft
      {
        d: [
          [0, L.neckBase + 4],
          [0, L.lumbar],
        ],
        dashed: true,
      },
      {
        d: [
          [0, L.lumbar + 4],
          [0, L.gluteal - 4],
        ],
      },
    ],
  };
};

export const openPath = ({ d, curve }) => {
  if (!curve || d.length < 3) return `M${d.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}`;
  // quadratic smoothing through midpoints
  let path = `M${round(d[0][0])} ${round(d[0][1])}`;
  for (let i = 1; i < d.length - 1; i += 1) {
    const [x, y] = d[i];
    const [nx, ny] = d[i + 1];
    const end = i === d.length - 2 ? [nx, ny] : [(x + nx) / 2, (y + ny) / 2];
    path += `Q${round(x)} ${round(y)} ${round(end[0])} ${round(end[1])}`;
  }
  return path;
};

const toAbsoluteDetail = (detail, screenSide) => {
  if (detail.ellipse) {
    const [dx, y, rx, ry] = detail.ellipse;
    return { kind: 'ellipse', cx: round(CX + screenSide * dx), cy: y, rx, ry };
  }
  return {
    kind: 'path',
    dashed: Boolean(detail.dashed),
    d: openPath({ ...detail, d: place(detail.d, screenSide) }),
  };
};

// ---------- public API ----------

const cache = new Map();

/**
 * Everything a diagram needs for one figure:
 * `{ silhouette, regions: [{ code, d }], details: [...], sideLabels: { left, right } }`.
 */
export const getAnatomy = (gender, view) => {
  const key = `${gender}|${view}`;
  if (cache.has(key)) return cache.get(key);

  const profile = PROFILES[gender] ?? PROFILES[BODY_GENDERS.MALE];
  const { outline, split, levels } = profile;
  const silhouette = smoothClosedPath([
    ...place(outline, 1),
    ...place(outline.slice(1, -1).reverse(), -1),
  ]);

  const shapes = regionShapes(levels, split, view);
  const regions = Object.values(BODY_PARTS)
    .filter((part) => part.views.includes(view))
    .map((part) => {
      const base = part.code.replace(/^(left|right)_/, '');
      const half = shapes[base];
      const points =
        part.side === BODY_SIDES.CENTER
          ? mirrored(half)
          : place(half, screenSideOf(part.side, view));
      return { code: part.code, d: polygonPath(points) };
    })
    // ears are drawn last so they sit above the head regions they overlap
    .sort((a, b) => Number(a.code.endsWith('_ear')) - Number(b.code.endsWith('_ear')));

  const lines = detailLines(gender, view, levels);
  const details = [
    ...lines.central.map((detail) => toAbsoluteDetail(detail, 1)),
    ...lines.paired.flatMap((detail) => [
      toAbsoluteDetail(detail, -1),
      toAbsoluteDetail(detail, 1),
    ]),
  ];

  const anatomy = {
    silhouette,
    regions,
    details,
    // which body side is printed on the viewer's left / right
    sideLabels: view === BODY_VIEWS.FRONT ? { left: 'R', right: 'L' } : { left: 'L', right: 'R' },
  };
  cache.set(key, anatomy);
  return anatomy;
};
