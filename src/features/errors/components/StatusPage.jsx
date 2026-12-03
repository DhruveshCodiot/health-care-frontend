import styles from './StatusPage.module.css';

/** Full-page status message (404, 403, crash). */
const StatusPage = ({ code, icon: Icon, title, message, actions }) => (
  <section className={styles.page}>
    {Icon && (
      <span className={styles.icon} aria-hidden="true">
        <Icon size={30} />
      </span>
    )}
    {code && <p className={styles.code}>{code}</p>}
    <h1 className={styles.title}>{title}</h1>
    {message && <p className={styles.message}>{message}</p>}
    {actions && <div className={styles.actions}>{actions}</div>}
  </section>
);

export default StatusPage;
