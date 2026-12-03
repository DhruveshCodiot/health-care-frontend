/**
 * Deterministic pseudo-random helpers so mock data is identical on every reload.
 * Each data module creates its own generator with a fixed seed.
 */
export const createRandom = (seed = 42) => {
  let state = seed >>> 0;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min, max) => Math.floor(next() * (max - min + 1)) + min;
  const pick = (items) => items[Math.floor(next() * items.length)];
  const weighted = (entries) => {
    // entries: [[value, weight], ...]
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = next() * total;
    for (const [value, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return entries[entries.length - 1][0];
  };
  const sample = (items, count) => {
    const pool = [...items];
    const result = [];
    while (result.length < count && pool.length)
      result.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
    return result;
  };
  const bool = (probability = 0.5) => next() < probability;
  const float = (min, max, decimals = 2) => Number((next() * (max - min) + min).toFixed(decimals));

  return { next, int, pick, weighted, sample, bool, float };
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Date offset from "now" in days (+ optional hour/minute), returned as ISO string. */
export const daysFromNow = (days, hour, minute = 0) => {
  const date = new Date(Date.now() + days * DAY_MS);
  if (hour !== undefined) date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

export const toDateOnly = (iso) => iso.slice(0, 10);

export const FIRST_NAMES = [
  'James',
  'Olivia',
  'Liam',
  'Emma',
  'Noah',
  'Ava',
  'Elijah',
  'Sophia',
  'Lucas',
  'Mia',
  'Mason',
  'Amelia',
  'Ethan',
  'Harper',
  'Logan',
  'Evelyn',
  'Aiden',
  'Abigail',
  'Jacob',
  'Emily',
  'Daniel',
  'Ella',
  'Henry',
  'Grace',
  'Samuel',
  'Chloe',
  'Arjun',
  'Priya',
  'Mateo',
  'Sofia',
  'Wei',
  'Mei',
  'Omar',
  'Layla',
  'Kenji',
  'Yuki',
  'Carlos',
  'Isabella',
  'David',
  'Hannah',
];

export const LAST_NAMES = [
  'Smith',
  'Johnson',
  'Williams',
  'Brown',
  'Jones',
  'Garcia',
  'Miller',
  'Davis',
  'Rodriguez',
  'Martinez',
  'Hernandez',
  'Lopez',
  'Wilson',
  'Anderson',
  'Thomas',
  'Taylor',
  'Moore',
  'Jackson',
  'Martin',
  'Lee',
  'Patel',
  'Shah',
  'Nguyen',
  'Kim',
  'Chen',
  'Wang',
  'Khan',
  'Ali',
  'Tanaka',
  'Clarke',
];

export const CITIES = [
  ['Springfield', 'IL'],
  ['Riverside', 'CA'],
  ['Franklin', 'TN'],
  ['Greenville', 'SC'],
  ['Bristol', 'CT'],
  ['Madison', 'WI'],
  ['Georgetown', 'TX'],
  ['Salem', 'OR'],
  ['Fairview', 'NJ'],
  ['Clinton', 'MA'],
];

export const STREETS = [
  'Oak St',
  'Maple Ave',
  'Pine Rd',
  'Cedar Ln',
  'Elm St',
  'Lakeview Dr',
  'Hillcrest Rd',
  'Park Ave',
];
