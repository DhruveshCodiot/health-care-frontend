import styles from './Auth.module.css';

const AuthHeader = ({ title, subtitle }) => (
  <header className={styles.header}>
    <h1 className={styles.title}>{title}</h1>
    {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
  </header>
);

export default AuthHeader;
