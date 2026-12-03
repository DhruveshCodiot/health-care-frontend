import { describe, expect, it } from 'vitest';
import { formatPhone, phoneProblem, readPhone, toPhonePayload } from '../phone';

describe('international phone numbers', () => {
  it('checks a number against its country like the API', () => {
    expect(phoneProblem(233, '(512) 555-0100')).toBeNull();
    expect(phoneProblem(233, '555-0100')).toBe('Enter a 10-digit number');
    expect(phoneProblem(39, '416 555 0100')).toBeNull(); // Canada
    expect(phoneProblem(101, '98765 43210')).toBeNull(); // India mobile
    expect(phoneProblem(101, '12345 67890')).toMatch(/starting with 6-9/);
    expect(phoneProblem(232, '7700 900123')).toBeNull(); // other: 4-14 digits
    expect(phoneProblem(232, '123')).toBe('Enter 4 to 14 digits');
    expect(phoneProblem(101, '')).toBeNull(); // no number = nothing to check
    expect(phoneProblem(undefined, '5125550100')).toBeNull(); // left out = US
  });

  it('sends the country id + digits, nothing when empty, null to clear on edit', () => {
    expect(toPhonePayload(101, '98765-43210')).toEqual({
      phoneCountryId: 101,
      phone: '9876543210',
    });
    expect(toPhonePayload(101, '  ')).toEqual({});
    expect(toPhonePayload(101, '', { clear: true })).toEqual({ phone: null });
    expect(toPhonePayload(233, '512 555 0100', { prefix: 'fax' })).toEqual({
      faxCountryId: 233,
      fax: '5125550100',
    });
  });

  it('reads the API view (and the old +1 form) for display and editing', () => {
    expect(
      readPhone({ phoneCountryId: 101, phoneCountryCode: '+91', phone: '9876543210' }),
    ).toEqual({
      countryId: 101,
      countryCode: '+91',
      number: '9876543210',
      display: '+91 98765 43210',
    });
    expect(readPhone({ phone: '+1 512 555 0100' })).toMatchObject({
      countryId: 233,
      number: '5125550100',
      display: '+1 (512) 555-0100',
    });
    expect(readPhone({})).toMatchObject({ number: '', display: '' });
    expect(formatPhone('+44', '7700900123')).toBe('+44 7700900123');
  });
});
