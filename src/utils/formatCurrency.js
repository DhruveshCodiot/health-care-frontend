import { APP_CONFIG } from '@/config/app.config';

const currencyFormatters = new Map();

const getCurrencyFormatter = (currency, compact) => {
  const key = `${currency}-${compact}`;
  if (!currencyFormatters.has(key)) {
    currencyFormatters.set(
      key,
      new Intl.NumberFormat(APP_CONFIG.locale, {
        style: 'currency',
        currency,
        notation: compact ? 'compact' : 'standard',
        maximumFractionDigits: compact ? 1 : 2,
        minimumFractionDigits: compact ? 0 : 2,
      }),
    );
  }
  return currencyFormatters.get(key);
};

export const formatCurrency = (
  amount,
  { currency = APP_CONFIG.currency, compact = false, fallback = '—' } = {},
) => {
  const value = Number(amount);
  if (amount === null || amount === undefined || Number.isNaN(value)) return fallback;
  return getCurrencyFormatter(currency, compact).format(value);
};

const numberFormatter = new Intl.NumberFormat(APP_CONFIG.locale);
const compactFormatter = new Intl.NumberFormat(APP_CONFIG.locale, {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatNumber = (value, { compact = false, fallback = '—' } = {}) => {
  const number = Number(value);
  if (value === null || value === undefined || Number.isNaN(number)) return fallback;
  return (compact ? compactFormatter : numberFormatter).format(number);
};

export const formatPercent = (value, { decimals = 1, signed = false } = {}) => {
  const number = Number(value);
  if (Number.isNaN(number)) return '—';
  const sign = signed && number > 0 ? '+' : '';
  return `${sign}${number.toFixed(decimals)}%`;
};
