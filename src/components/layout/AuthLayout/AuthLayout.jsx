import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Activity, CalendarCheck, ShieldCheck, Users } from 'lucide-react';
import clsx from 'clsx';
import { PageLoader } from '@/components/common/Spinner';
import BackgroundMesh from '@/components/effects/BackgroundMesh';
import GlowFrame from '@/components/effects/GlowFrame';
import StippleGradient from '@/components/effects/StippleGradient';
import Aurora from '@/components/reactbits/Aurora';
import { APP_CONFIG } from '@/config/app.config';
import { DESIGNS } from '@/config/theme.config';
import { useAppearance } from '@/hooks/useAppearance';
import { glassAuroraStops, STIPPLE_ACCENT, STIPPLE_INK } from '@/utils/heroColors';
import styles from './AuthLayout.module.css';

const HIGHLIGHTS = [
  {
    icon: Users,
    title: 'Unified patient records',
    text: 'Admissions, history, labs and billing in one place.',
  },
  {
    icon: CalendarCheck,
    title: 'Smart scheduling',
    text: 'Coordinate doctors, rooms and appointments in real time.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based access',
    text: 'Every team sees exactly what they need — nothing more.',
  },
];

/**
 * Split-screen layout for login, signup and password recovery. The brand panel is a live
 * gradient in the chosen brand colour: stipple (Studio) or React Bits Aurora (Glass).
 */
const AuthLayout = () => {
  const { appearance, brandColor } = useAppearance();
  // Studio and Glass both get the stipple brand panel; Glass also floats the form on a mesh.
  const studio = appearance.design !== DESIGNS.CLASSIC;
  const glass = appearance.design === DESIGNS.GLASS;

  return (
    <div className={clsx(styles.layout, studio && styles.studio, glass && styles.glass)}>
      {glass && <BackgroundMesh />}
      <aside className={styles.brandPanel} aria-hidden="true">
        {glass ? (
          <Aurora
            className={styles.stipple}
            colorStops={glassAuroraStops(brandColor)}
            amplitude={1.1}
            blend={0.6}
            height={0.6}
            layers={2}
            speed={0.6}
          />
        ) : (
          studio && (
            <StippleGradient
              className={styles.stipple}
              colors={[brandColor, STIPPLE_ACCENT]}
              backgroundColor={STIPPLE_INK}
              levels={5}
              pixelSize={1.5}
              speed={0.8}
            />
          )
        )}
        <div className={styles.brand}>
          <img src="/assets/logo.svg" alt="" width={40} height={40} />
          <div>
            <strong>{APP_CONFIG.shortName}</strong>
            <span>{APP_CONFIG.tagline}</span>
          </div>
        </div>

        <div className={styles.hero}>
          <h2>Better care starts with a clearer view of your hospital.</h2>
          <ul className={styles.highlights}>
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className={styles.highlightIcon}>
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.pulse}>
          <Activity size={18} />
          <span>Live snapshot of admissions, capacity and appointments</span>
        </div>
      </aside>

      <main className={styles.formPanel}>
        {/* Studio / Glass: the form sits in a glowing frame (React Bits BorderGlow). */}
        <GlowFrame className={styles.formFrame} animated surface="var(--color-surface)">
          <div className={styles.formInner}>
            <div className={styles.mobileBrand}>
              <img src="/assets/logo.svg" alt="" width={36} height={36} />
              <strong>{APP_CONFIG.shortName}</strong>
            </div>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </GlowFrame>
        <p className={styles.legal}>
          © {new Date().getFullYear()} {APP_CONFIG.hospitalName}
        </p>
      </main>
    </div>
  );
};

export default AuthLayout;
