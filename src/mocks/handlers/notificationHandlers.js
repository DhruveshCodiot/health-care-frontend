import { http } from 'msw';
import { db } from '../db';
import { apiUrl, isAuthorized, latency, notFound, ok, unauthorized } from '../utils';

export const notificationHandlers = [
  http.post(apiUrl('/notifications/read-all'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    db.notifications.forEach((notification) => {
      notification.read = true;
    });
    return ok(null, { message: 'All notifications marked as read' });
  }),

  http.patch(apiUrl('/notifications/:id/read'), async ({ request, params }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const notification = db.notifications.find((item) => item.id === params.id);
    if (!notification) return notFound('Notification');
    notification.read = true;
    return ok(notification);
  }),

  http.get(apiUrl('/notifications'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const limit = Number(new URL(request.url).searchParams.get('limit')) || 20;
    const sorted = [...db.notifications].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    );
    return ok(sorted.slice(0, limit), {
      meta: {
        unread: db.notifications.filter((item) => !item.read).length,
        total: db.notifications.length,
      },
    });
  }),
];
