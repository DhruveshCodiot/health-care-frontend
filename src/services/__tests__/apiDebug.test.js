import { redact } from '../api/apiDebug';

describe('API inspector redaction', () => {
  it('masks credentials at any depth and keeps everything else', () => {
    const masked = redact({
      email: 'owner@riverbend.test',
      password: 'Riverstone-Lantern-2026',
      data: {
        state: 'active',
        csrfToken: 'abc',
        user: { fullName: 'Olivia Owner' },
        recoveryCodes: ['AAAA-BBBB'],
      },
      items: [{ code: '123456', name: 'x' }],
    });
    expect(masked).toEqual({
      email: 'owner@riverbend.test',
      password: '•••••• (hidden)',
      data: {
        state: 'active',
        csrfToken: '•••••• (hidden)',
        user: { fullName: 'Olivia Owner' },
        recoveryCodes: '•••••• (hidden)',
      },
      items: [{ code: '•••••• (hidden)', name: 'x' }],
    });
  });
});
