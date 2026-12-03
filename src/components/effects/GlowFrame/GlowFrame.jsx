import clsx from 'clsx';
import BorderGlow from '@/components/reactbits/BorderGlow';
import { DESIGNS } from '@/config/theme.config';
import { useDesign, usePrimaryColor, useResolvedTheme } from '@/hooks/useDesign';
import { hexToHslTriplet, isValidHex } from '@/utils/color';
import styles from './GlowFrame.module.css';

/** Companion hues for the frame's colour wash (the brand colour leads). */
const FRAME_COMPANIONS = ['#8b5cf6', '#22d3ee'];

/**
 * Frame border for pop-ups and forms (Studio and Glass designs): a React Bits BorderGlow whose
 * edge lights up in the brand colour where the pointer approaches, with an optional sweep
 * round the frame when it first appears. In the Classic design it renders `children` as-is.
 *
 * The frame owns the surface (background, blur, border, radius, shadow); the framed element
 * should drop its own - see `.framed` helpers in Modal / Card / AuthLayout.
 *
 * @param {{ children: import('react').ReactNode, className?: string, animated?: boolean,
 *   radius?: number, surface?: string, elevation?: 'overlay'|'card' }} props
 */
const GlowFrame = ({
  children,
  className,
  animated = false,
  radius = 20,
  surface = 'var(--color-surface-overlay)',
  elevation = 'overlay',
}) => {
  const design = useDesign();
  const theme = useResolvedTheme();
  const primary = usePrimaryColor();

  if (design === DESIGNS.CLASSIC) return children;

  const brand = isValidHex(primary) ? primary : '#2563eb';
  const light = theme === 'light';

  return (
    <BorderGlow
      // BorderGlow only detects light surfaces from hex values; ours is a token.
      className={clsx(
        styles.frame,
        styles[elevation],
        light && 'border-glow-card--light',
        className,
      )}
      backgroundColor={surface}
      glowColor={hexToHslTriplet(brand)}
      colors={[brand, ...FRAME_COMPANIONS]}
      borderRadius={radius}
      glowRadius={28}
      edgeSensitivity={26}
      coneSpread={22}
      glowIntensity={light ? 0.85 : 1}
      fillOpacity={light ? 0.15 : 0.4}
      animated={animated}
    >
      {children}
    </BorderGlow>
  );
};

export default GlowFrame;
