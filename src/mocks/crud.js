import { http } from 'msw';
import {
  apiUrl,
  isAuthorized,
  latency,
  nextId,
  notFound,
  ok,
  queryCollection,
  unauthorized,
  validationError,
} from './utils';

/**
 * Standard REST handlers over a mutable in-memory array.
 *
 *   GET    {path}        list (search / filters / sort / pagination)
 *   GET    {path}/:id    details
 *   POST   {path}        create
 *   PUT    {path}/:id    replace/update
 *   PATCH  {path}/:id    partial update
 *   DELETE {path}/:id    delete
 *
 * @param {string} path e.g. '/patients'
 * @param {Array<object>} collection mutable array (shared through `db`)
 * @param {{
 *   entity: string, idPrefix: string, idBase?: number,
 *   searchFields?: string[], filterFields?: string[], dateField?: string, defaultSort?: { field: string, order: 'asc'|'desc' },
 *   validate?: (payload, existing?) => Array<{ field: string, message: string }>|undefined,
 *   prepare?: (payload, existing?) => object,   // enrich (e.g. resolve names from ids)
 *   toOption?: (item) => object,                 // shape for `?fields=options`
 * }} options
 */
export const createCrudHandlers = (path, collection, options) => {
  const {
    entity,
    idPrefix,
    idBase = 1000,
    validate,
    prepare = (payload) => payload,
    toOption,
  } = options;
  const findIndex = (id) => collection.findIndex((item) => String(item.id) === String(id));

  return [
    http.get(apiUrl(path), async ({ request }) => {
      await latency();
      if (!isAuthorized(request)) return unauthorized();
      const { searchParams } = new URL(request.url);
      if (searchParams.get('fields') === 'options' && toOption) {
        return ok(collection.map(toOption), { message: `${entity} options fetched` });
      }
      const { data, meta } = queryCollection(collection, searchParams, options);
      return ok(data, { meta, message: `${entity} list fetched successfully` });
    }),

    http.get(apiUrl(`${path}/:id`), async ({ request, params }) => {
      await latency();
      if (!isAuthorized(request)) return unauthorized();
      const item = collection[findIndex(params.id)];
      return item ? ok(item, { message: `${entity} fetched successfully` }) : notFound(entity);
    }),

    http.post(apiUrl(path), async ({ request }) => {
      await latency();
      if (!isAuthorized(request)) return unauthorized();
      const payload = await request.json();
      const errors = validate?.(payload);
      if (errors?.length) return validationError(errors);
      const now = new Date().toISOString();
      const item = {
        ...prepare(payload),
        id: nextId(collection, idPrefix, idBase),
        createdAt: now,
        updatedAt: now,
      };
      collection.unshift(item);
      return ok(item, { status: 201, message: `${entity} created successfully` });
    }),

    ...['put', 'patch'].map((method) =>
      http[method](apiUrl(`${path}/:id`), async ({ request, params }) => {
        await latency();
        if (!isAuthorized(request)) return unauthorized();
        const index = findIndex(params.id);
        if (index < 0) return notFound(entity);
        const payload = await request.json();
        const existing = collection[index];
        const errors = validate?.(payload, existing);
        if (errors?.length) return validationError(errors);
        const updated = {
          ...existing,
          ...prepare({ ...existing, ...payload }, existing),
          id: existing.id,
          updatedAt: new Date().toISOString(),
        };
        collection[index] = updated;
        return ok(updated, { message: `${entity} updated successfully` });
      }),
    ),

    http.delete(apiUrl(`${path}/:id`), async ({ request, params }) => {
      await latency();
      if (!isAuthorized(request)) return unauthorized();
      const index = findIndex(params.id);
      if (index < 0) return notFound(entity);
      collection.splice(index, 1);
      return ok({ id: params.id }, { message: `${entity} deleted successfully` });
    }),
  ];
};
