import { http } from 'msw';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { apiUrl, ok } from '@/mocks/utils';

/**
 * Deterministic doctor / department option endpoints for feature tests, independent of the
 * doctors and departments modules' own mock handlers.
 */
export const mockLookups = () =>
  server.use(
    http.get(apiUrl('/doctors'), () =>
      ok(db.doctors.map(({ id, name, departmentId, room }) => ({ id, name, departmentId, room }))),
    ),
    http.get(apiUrl('/departments'), () =>
      ok(db.departments.map(({ id, name }) => ({ id, name }))),
    ),
  );
