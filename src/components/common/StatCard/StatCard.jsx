import { memo } from 'react';
import clsx from 'clsx';
import { TrendingDown, TrendingUp } from 'lucide-react';
import SpotlightCard from '@/components/reactbits/SpotlightCard';
import { DESIGNS } from '@/config/theme.config';
import { useDesign, useResolvedTheme } from '@/hooks/useDesign';
import Skeleton from '../Skeleton';
import styles from './StatCard.module.css';

/**
 * KPI tile used on the dashboard and feature overview pages.
 *
 * @param {{
 *   title: string, value: import('react').ReactNode, trend?: string,
 *   trendType?: 'up'|'down'|'neutral', trendIsGood?: boolean,
 *   icon?: import('react').ComponentType<{ size?: number }>,
 *   description?: string, tone?: 'primary'|'accent'|'success'|'warning'|'danger'|'info'|'purple',
 *   loading?: boolean, footer?: import('react').ReactNode
 * }} props
 *
 * `trendIsGood` controls colour independently of direction (e.g. falling wait times are good).
 * In the Studio and Glass designs the tile sits in a React Bits SpotlightCard: a soft light in
 * the brand colour follows the pointer (and keyboard focus) across it.
 */
const StatCard = ({
  title,
  value,
  trend,
  trendType = 'neutral',
  trendIsGood,
  icon: Icon,
  description,
  tone = 'primary',
  loading = false,
  footer,
}) => {
  const positive = trendIsGood ?? trendType === 'up';
  const TrendIcon = trendType === 'down' ? TrendingDown : TrendingUp;
  const design = useDesign();
  const theme = useResolvedTheme();
  const spotlight = design !== DESIGNS.CLASSIC;

  const card = (
    <article
      className={clsx(styles.card, spotlight && styles.inSpotlight)}
      aria-busy={loading || undefined}
    >
      <div className={styles.top}>
        <h3 className={styles.title}>{title}</h3>
        {Icon && (
          <span className={clsx(styles.icon, styles[tone])} aria-hidden="true">
            <Icon size={20} />
          </span>
        )}
      </div>
      {loading ? (
        <div className={styles.loading}>
          <Skeleton width="50%" height={28} />
          <Skeleton width="70%" height={12} />
        </div>
      ) : (
        <>
          <p className={styles.value}>{value}</p>
          <div className={styles.meta}>
            {trend && (
              <span
                className={clsx(
                  styles.trend,
                  trendType === 'neutral' ? styles.neutral : positive ? styles.good : styles.bad,
                )}
              >
                {trendType !== 'neutral' && <TrendIcon size={14} aria-hidden="true" />}
                {trend}
              </span>
            )}
            {description && <span className={styles.description}>{description}</span>}
          </div>
          {footer && <div className={styles.footer}>{footer}</div>}
        </>
      )}
    </article>
  );

  if (!spotlight) return card;
  return (
    <SpotlightCard
      className={styles.spotlight}
      theme={theme}
      spotlightColor="var(--color-primary)"
      intensity={theme === 'dark' ? 0.22 : 0.6}
      borderGlow={0.8}
      spotlightSize={260}
      style={{
        '--spotlight-card-surface': 'var(--color-surface)',
        '--spotlight-card-border': 'var(--card-border-color)',
        '--spotlight-card-shadow': 'var(--card-shadow)',
      }}
    >
      {card}
    </SpotlightCard>
  );
};

export default memo(StatCard);
