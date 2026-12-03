import { forwardRef } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import Spinner from '../Spinner';
import styles from './Button.module.css';

/**
 * @param {{
 *   variant?: 'primary'|'secondary'|'outline'|'ghost'|'danger'|'success',
 *   size?: 'sm'|'md'|'lg',
 *   icon?: import('react').ComponentType<{ size?: number }>,
 *   iconRight?: import('react').ComponentType<{ size?: number }>,
 *   loading?: boolean,
 *   fullWidth?: boolean,
 *   iconOnly?: boolean,
 *   to?: string,
 * } & import('react').ButtonHTMLAttributes<HTMLButtonElement>} props
 *
 * Pass `to` to render a router link styled as a button. `iconOnly` buttons require `aria-label`.
 */
const Button = forwardRef(
  (
    {
      variant = 'primary',
      size = 'md',
      icon: Icon,
      iconRight: IconRight,
      loading = false,
      fullWidth = false,
      iconOnly = false,
      disabled,
      type = 'button',
      to,
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    const iconSize = size === 'sm' ? 15 : size === 'lg' ? 19 : 17;
    const classes = clsx(
      styles.button,
      styles[variant],
      styles[size],
      fullWidth && styles.fullWidth,
      iconOnly && styles.iconOnly,
      className,
    );
    const content = (
      <>
        {loading ? (
          <Spinner size="sm" label="Processing" />
        ) : (
          Icon && <Icon size={iconSize} aria-hidden="true" />
        )}
        {children && <span>{children}</span>}
        {IconRight && !loading && <IconRight size={iconSize} aria-hidden="true" />}
      </>
    );

    if (to && !disabled) {
      return (
        <Link ref={ref} to={to} className={classes} {...rest}>
          {content}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        className={classes}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...rest}
      >
        {content}
      </button>
    );
  },
);

Button.displayName = 'Button';

export default Button;
