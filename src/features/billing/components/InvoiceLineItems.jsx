import { FieldArray, getIn, useFormikContext } from 'formik';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/common';
import { FormInput } from '@/components/form';
import { formatCurrency } from '@/utils/formatCurrency';
import { emptyLineItem } from '@/validations/billingValidation';
import { SERVICE_SUGGESTIONS } from '../billingConstants';
import { lineTotal } from '../billingUtils';
import styles from './Billing.module.css';

const SUGGESTIONS_ID = 'invoice-service-suggestions';
const MAX_ITEMS = 30;

/** Dynamic invoice line items (description, quantity, unit price) with live per-line totals. */
const InvoiceLineItems = () => {
  const { values, errors, submitCount, isSubmitting } = useFormikContext();
  const arrayError = typeof errors.items === 'string' && submitCount > 0 ? errors.items : null;

  return (
    <FieldArray name="items">
      {({ push, remove }) => (
        <div className={styles.formSection}>
          <div className={styles.lineItemsHeader} aria-hidden="true">
            <span>Description</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span className={styles.alignRight}>Amount</span>
            <span />
          </div>

          {values.items.map((item, index) => {
            const prefix = `items.${index}`;
            const position = index + 1;
            return (
              <div
                key={index}
                className={styles.lineItem}
                role="group"
                aria-label={`Line item ${position}`}
              >
                <FormInput
                  name={`${prefix}.description`}
                  label={`Item ${position} description`}
                  hideLabel
                  placeholder="Service or product"
                  list={SUGGESTIONS_ID}
                  autoComplete="off"
                />
                <FormInput
                  name={`${prefix}.quantity`}
                  label={`Item ${position} quantity`}
                  hideLabel
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  placeholder="Qty"
                />
                <FormInput
                  name={`${prefix}.unitPrice`}
                  label={`Item ${position} unit price`}
                  hideLabel
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                />
                <span className={styles.lineTotal} aria-label={`Item ${position} amount`}>
                  {formatCurrency(lineTotal(getIn(values, prefix)))}
                </span>
                <span className={styles.removeCell}>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    icon={Trash2}
                    aria-label={`Remove item ${position}`}
                    onClick={() => remove(index)}
                    disabled={values.items.length === 1 || isSubmitting}
                  />
                </span>
              </div>
            );
          })}

          {arrayError && (
            <p className={styles.arrayError} role="alert">
              {arrayError}
            </p>
          )}

          <div>
            <Button
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={() => push(emptyLineItem())}
              disabled={values.items.length >= MAX_ITEMS || isSubmitting}
            >
              Add line item
            </Button>
          </div>

          <datalist id={SUGGESTIONS_ID}>
            {SERVICE_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </div>
      )}
    </FieldArray>
  );
};

export default InvoiceLineItems;
