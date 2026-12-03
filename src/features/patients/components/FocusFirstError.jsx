import { useEffect, useRef } from 'react';
import { useFormikContext } from 'formik';

/**
 * After a failed submit, move focus to the first invalid field so keyboard and
 * screen-reader users land on the problem. Render inside a Formik `<Form>`.
 */
const FocusFirstError = ({ formRef }) => {
  const { submitCount, isSubmitting, isValid } = useFormikContext();
  const handledRef = useRef(0);

  useEffect(() => {
    if (submitCount === handledRef.current || isSubmitting || isValid) return;
    handledRef.current = submitCount;
    const invalid = formRef.current?.querySelector('[aria-invalid="true"]');
    invalid?.focus();
    invalid?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [submitCount, isSubmitting, isValid, formRef]);

  return null;
};

export default FocusFirstError;
