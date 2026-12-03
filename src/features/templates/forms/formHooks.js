import { useCallback, useEffect, useMemo } from 'react';
import { useRowAction } from '@/features/platform/platformHooks';
import { useApi } from '@/hooks/useApi';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { FORM_STATUS } from './formConstants';
import { formInitialValues, toFormPayload } from './formHelpers';
import { formService } from './formService';

const EMPTY = Object.freeze([]);

/** The organization's forms, with delete. */
export const useForms = () => {
  const toast = useToast();
  const api = useApi(formService.list);
  const { execute } = api;
  const reload = useCallback(() => execute().catch(noop), [execute]);
  useEffect(() => {
    reload();
  }, [reload]);

  const deletion = useRowAction(
    useCallback(
      async (form) => {
        await formService.remove(form.id);
        toast.success('Form deleted', form.title);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to delete the form' },
  );

  return {
    forms: api.data ?? EMPTY,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    reload,
    deletion,
  };
};

/**
 * The form builder's data: a new form, one being edited (`id`), or a copy of one (`copyOf`).
 * `save(values, helpers, status)` stores it as a draft or published.
 */
export const useFormEditor = ({ id, copyOf, onSaved }) => {
  const toast = useToast();
  const sourceId = id ?? copyOf ?? null;
  const source = useApi(formService.get);
  const loadSource = source.execute;

  const reload = useCallback(() => {
    if (sourceId) loadSource(sourceId).catch(noop);
  }, [loadSource, sourceId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const loaded = sourceId ? source.data : null;
  const form = id ? loaded : null;
  const initialValues = useMemo(
    () => formInitialValues(loaded, { duplicate: Boolean(copyOf) && !id }),
    [loaded, copyOf, id],
  );

  const save = useCallback(
    async (values, helpers, status) => {
      helpers.setStatus(undefined);
      const payload = toFormPayload(values, status);
      try {
        const response = id
          ? await formService.update(id, payload)
          : await formService.create(payload);
        const saved = response.data;
        toast.success(
          status === FORM_STATUS.PUBLISHED ? 'Form published' : 'Draft saved',
          saved.title,
        );
        onSaved?.(saved);
        return saved;
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        helpers.setStatus({ error: appError.message });
        toast.error('Unable to save the form', appError.message);
        return null;
      }
    },
    [id, toast, onSaved],
  );

  return {
    form,
    initialValues,
    loading: Boolean(sourceId) && !source.data && !source.error,
    error: source.error,
    reload,
    save,
  };
};
