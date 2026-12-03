import { http } from 'msw';
import { db } from '../db';
import { apiUrl, isAuthorized, latency, ok, unauthorized } from '../utils';

const LIMIT_PER_GROUP = 5;

const matches = (term, ...values) =>
  values.some((value) =>
    String(value ?? '')
      .toLowerCase()
      .includes(term),
  );

/** Global search used by the Ctrl+K command palette. */
export const searchHandlers = [
  http.get(apiUrl('/search'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const term = new URL(request.url).searchParams.get('q')?.trim().toLowerCase() ?? '';
    if (term.length < 2)
      return ok({ patients: [], doctors: [], appointments: [], departments: [], invoices: [] });

    const take = (items) => items.slice(0, LIMIT_PER_GROUP);

    return ok({
      patients: take(db.patients.filter((p) => matches(term, p.name, p.id, p.phone, p.email))).map(
        (p) => ({
          id: p.id,
          title: p.name,
          subtitle: `${p.id} · ${p.age} yrs · ${p.departmentName}`,
        }),
      ),
      doctors: take(db.doctors.filter((d) => matches(term, d.name, d.id, d.specialization))).map(
        (d) => ({
          id: d.id,
          title: d.name,
          subtitle: `${d.specialization} · ${d.departmentName}`,
        }),
      ),
      appointments: take(
        db.appointments.filter((a) => matches(term, a.id, a.patientName, a.doctorName)),
      ).map((a) => ({
        id: a.id,
        title: `${a.patientName} with ${a.doctorName}`,
        subtitle: `${a.id} · ${new Date(a.date).toLocaleString()}`,
      })),
      departments: take(db.departments.filter((d) => matches(term, d.name, d.code))).map((d) => ({
        id: d.id,
        title: d.name,
        subtitle: d.floor,
      })),
      invoices: take(
        db.invoices.filter((i) => matches(term, i.invoiceNumber, i.id, i.patientName)),
      ).map((i) => ({
        id: i.id,
        title: i.invoiceNumber,
        subtitle: `${i.patientName} · $${i.total.toLocaleString()} · ${i.status}`,
      })),
    });
  }),
];
