import clsx from 'clsx';
import GlowFrame from '@/components/effects/GlowFrame';
import { DESIGNS } from '@/config/theme.config';
import { useDesign } from '@/hooks/useDesign';
import styles from './Card.module.css';

/**
 * Surface container used for every dashboard widget and page section.
 * `framed` (for form sections): in the Studio and Glass designs the card sits in a GlowFrame
 * (React Bits BorderGlow) whose edge lights up near the pointer. `className` then goes on the
 * frame, so layout classes keep working.
 * @param {{ title?: import('react').ReactNode, subtitle?: string, actions?: import('react').ReactNode, padding?: 'none'|'sm'|'md', as?: string, framed?: boolean }} props
 */
const Card = ({
  title,
  subtitle,
  actions,
  padding = 'md',
  as: Tag = 'section',
  className,
  bodyClassName,
  framed = false,
  children,
}) => {
  const design = useDesign();
  const inFrame = framed && design !== DESIGNS.CLASSIC;

  const card = (
    <Tag className={clsx(styles.card, inFrame ? styles.framed : className)}>
      {(title || actions) && (
        <header className={styles.header}>
          <div className={styles.heading}>
            {title && <h2 className={styles.title}>{title}</h2>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={clsx(styles.body, styles[`padding-${padding}`], bodyClassName)}>
        {children}
      </div>
    </Tag>
  );

  if (!inFrame) return card;
  return (
    <GlowFrame className={className} surface="var(--color-surface)" elevation="card">
      {card}
    </GlowFrame>
  );
};

export default Card;
