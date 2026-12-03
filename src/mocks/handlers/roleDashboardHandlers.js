import { http } from 'msw';
import { DASHBOARD_BUILDERS } from '../data/dashboards';
import { getRequestUser } from '../session';
import { apiUrl, fail, latency, notFound, ok, unauthorized } from '../utils';

/** GET /dashboards/:type - role dashboards (clinical, emergency, doctor, …). */
export const roleDashboardHandlers = [
  http.get(apiUrl('/dashboards/:type'), async ({ request, params }) => {
    await latency();
    const user = getRequestUser(request);
    if (!user) return unauthorized();
    const build = DASHBOARD_BUILDERS[params.type];
    if (!build) return notFound('Dashboard');
    try {
      const data = build(new URL(request.url).searchParams, user);
      return ok(data, { message: 'Dashboard fetched successfully' });
    } catch (error) {
      if (error?.status) return fail(error.status, error.message, error.errors);
      throw error;
    }
  }),
];
