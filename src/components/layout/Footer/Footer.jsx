import { APP_CONFIG } from '@/config/app.config';
import { ENV } from '@/config/env';
import styles from './Footer.module.css';

const Footer = () => (
  <footer className={styles.footer}>
    <span>
      © {new Date().getFullYear()} {APP_CONFIG.hospitalName}. All rights reserved.
    </span>
    <span className={styles.meta}>
      {!ENV.isProduction && <span className={styles.env}>{ENV.appEnv}</span>}
      {ENV.enableMockApi && <span className={styles.env}>mock api</span>}v{APP_CONFIG.version}
    </span>
  </footer>
);

export default Footer;
