import { useSelector } from 'react-redux';
import StippleGradient from '@/components/effects/StippleGradient';
import Aurora from '@/components/reactbits/Aurora';
import GlassSurface from '@/components/reactbits/GlassSurface';
import ShinyText from '@/components/reactbits/ShinyText';
import { DESIGNS } from '@/config/theme.config';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { useAppearance } from '@/hooks/useAppearance';
import { glassAuroraStops, STIPPLE_ACCENT, STIPPLE_INK } from '@/utils/heroColors';
import styles from './DashboardHero.module.css';

const greetingFor = (hour) => {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

/**
 * Welcome banner for the Studio and Glass designs: greeting, today's date and a few headline
 * figures over a live gradient in the brand colour.
 * - Studio: stipple gradient, plain frosted figure tiles.
 * - Glass: React Bits Aurora backdrop with refracting React Bits GlassSurface tiles.
 * The date line uses React Bits ShinyText in both. `highlights` is `[{ label, value }]`.
 */
const DashboardHero = ({ highlights = [], now = new Date() }) => {
  const user = useSelector(selectCurrentUser);
  const { appearance, brandColor } = useAppearance();
  const glass = appearance.design === DESIGNS.GLASS;
  const name = user?.firstName || user?.name;
  const date = now.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className={styles.hero}>
      {glass ? (
        <Aurora
          className={styles.backdrop}
          colorStops={glassAuroraStops(brandColor)}
          amplitude={1}
          blend={0.6}
          height={0.7}
          layers={2}
          speed={0.6}
        />
      ) : (
        <StippleGradient
          className={styles.backdrop}
          colors={[brandColor, STIPPLE_ACCENT]}
          backgroundColor={STIPPLE_INK}
          angle={180}
          levels={5}
          pixelSize={1.5}
          speed={0.7}
        />
      )}

      <section className={styles.content} aria-label="Today at a glance">
        <div>
          <p className={styles.date}>
            <ShinyText
              text={date}
              color="rgba(255, 255, 255, 0.72)"
              shineColor="#ffffff"
              speed={3}
              delay={2}
            />
          </p>
          <h2 className={styles.greeting}>
            {greetingFor(now.getHours())}
            {name ? `, ${name}` : ''}.
          </h2>
          <p className={styles.lead}>Here is how the hospital is running right now.</p>
        </div>

        {highlights.length > 0 && (
          <ul className={styles.highlights}>
            {highlights.map(({ label, value }) => {
              const figure = (
                <span className={styles.figure}>
                  <span className={styles.label}>{label}</span>
                  <strong className={styles.value}>{value}</strong>
                </span>
              );
              return (
                <li key={label}>
                  {glass ? (
                    <GlassSurface
                      width="auto"
                      height="auto"
                      borderRadius={18}
                      backgroundOpacity={0.12}
                      saturation={1.4}
                      className={styles.glassTile}
                    >
                      {figure}
                    </GlassSurface>
                  ) : (
                    <span className={styles.tile}>{figure}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default DashboardHero;
