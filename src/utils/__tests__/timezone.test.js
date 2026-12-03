import { describe, expect, it } from 'vitest';
import { browserTimezone, describeTimezone, offsetMinutes, timeIn } from '../timezone';

// a fixed winter date, so daylight saving doesn't change the expectations
const JAN = new Date('2026-01-15T12:00:00Z');

describe('time zones for display', () => {
  it('names a zone with its offset, worked out by the browser', () => {
    expect(describeTimezone('Asia/Kolkata', JAN)).toMatchObject({
      name: 'India Standard Time',
      offset: 'GMT+5:30',
      label: 'India Standard Time · GMT+5:30',
    });
    // old and new names describe the same zone
    expect(describeTimezone('Asia/Calcutta', JAN).label).toBe('India Standard Time · GMT+5:30');
    expect(describeTimezone('America/New_York', JAN).label).toBe('Eastern Standard Time · GMT-5');
  });

  it('converts offsets and times', () => {
    expect(offsetMinutes('Asia/Kolkata', JAN)).toBe(330);
    expect(offsetMinutes('America/Los_Angeles', JAN)).toBe(-480);
    expect(timeIn('Asia/Kolkata', JAN)).toBe('5:30 PM');
    expect(timeIn('America/New_York', JAN)).toBe('7:00 AM');
  });

  it('falls back safely for unknown zones and always has a browser zone', () => {
    expect(describeTimezone('Not/A_Zone', JAN).label).toBe('Not/A Zone');
    expect(offsetMinutes('Not/A_Zone', JAN)).toBeNull();
    expect(browserTimezone()).toEqual(expect.any(String));
  });
});
