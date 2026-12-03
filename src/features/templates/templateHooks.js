import { useCallback, useEffect, useMemo } from 'react';
import { yupToFormErrors } from 'formik';
import { useRowAction } from '@/features/platform/platformHooks';
import { useApi } from '@/hooks/useApi';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { templateDraftSchema } from '@/validations/templateValidation';
import { TEMPLATE_ERROR_CODES, TEMPLATE_STATUS } from './templateConstants';
import { templateInitialValues, toTemplatePayload } from './templateHelpers';
import { templateService } from './templateService';

const EMPTY = Object.freeze([]);
const { DRAFT, ACTIVE, ARCHIVED } = TEMPLATE_STATUS;

/** The organization's template library, with archive / restore and delete (drafts). */
export const useTemplates = () => {
  const toast = useToast();
  const api = useApi(templateService.list);
  const { execute } = api;
  const reload = useCallback(() => execute().catch(noop), [execute]);
  useEffect(() => {
    reload();
  }, [reload]);

  const statusChange = useRowAction(
    useCallback(
      async (template) => {
        const next = template.status === ARCHIVED ? ACTIVE : ARCHIVED;
        await templateService.setStatus(template.id, next);
        toast.success(next === ACTIVE ? 'Template restored' : 'Template archived', template.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to change the template' },
  );

  const deletion = useRowAction(
    useCallback(
      async (template) => {
        await templateService.remove(template.id);
        toast.success('Draft deleted', template.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to delete the draft' },
  );

  return {
    templates: api.data ?? EMPTY,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    reload,
    statusChange,
    deletion,
  };
};

/**
 * The authoring wizard's data: a new template, one being edited (`id`), or a copy of one
 * (`copyOf`). Also loads the library, which the live engine checks compare against.
 *
 * `publish` is the Formik submit (fully validated); `saveDraft` only needs a name and an id.
 */
export const useTemplateEditor = ({ id, copyOf, onSaved }) => {
  const toast = useToast();
  const sourceId = id ?? copyOf ?? null;
  const library = useApi(templateService.list);
  const source = useApi(templateService.get);
  const loadLibrary = library.execute;
  const loadSource = source.execute;

  const reload = useCallback(() => {
    loadLibrary().catch(noop);
    if (sourceId) loadSource(sourceId).catch(noop);
  }, [loadLibrary, loadSource, sourceId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const loaded = sourceId ? source.data : null;
  const template = id ? loaded : null;
  const initialValues = useMemo(
    () => templateInitialValues(loaded, { duplicate: Boolean(copyOf) && !id }),
    [loaded, copyOf, id],
  );
  const published = Boolean(template?.version);

  const save = useCallback(
    async (values, helpers, status) => {
      helpers.setStatus(undefined);
      const payload = toTemplatePayload(values, status, { published });
      try {
        const response = id
          ? await templateService.update(id, payload)
          : await templateService.create(payload);
        const saved = response.data;
        toast.success(
          status === ACTIVE ? `Published v${saved.version}` : 'Draft saved',
          `${saved.name} · ${saved.code}`,
        );
        onSaved?.(saved);
        return saved;
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers, {
          'matcher.regions': 'regions',
          'matcher.dxFamilies': 'dxFamilies',
        });
        if (appError.code === TEMPLATE_ERROR_CODES.CODE_TAKEN)
          helpers.setFieldError('code', 'Another template already uses this id');
        toast.error(
          status === ACTIVE ? 'Unable to publish the template' : 'Unable to save the draft',
          appError.message,
        );
        return null;
      }
    },
    [id, published, toast, onSaved],
  );

  const publish = useCallback((values, helpers) => save(values, helpers, ACTIVE), [save]);

  /** Returns false when the name or id is missing (their errors are put on the form). */
  const saveDraft = useCallback(
    async (values, helpers) => {
      try {
        await templateDraftSchema.validate(values, { abortEarly: false });
      } catch (error) {
        helpers.setErrors(yupToFormErrors(error));
        helpers.setTouched({ name: true, code: true }, false);
        return false;
      }
      helpers.setSubmitting(true);
      await save(values, helpers, DRAFT);
      helpers.setSubmitting(false);
      return true;
    },
    [save],
  );

  return {
    template,
    templates: library.data ?? EMPTY,
    initialValues,
    published,
    loading: Boolean(sourceId) && !source.data && !source.error,
    error: source.error,
    reload,
    publish,
    saveDraft,
  };
};
