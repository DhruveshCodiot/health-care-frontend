import styles from './BackgroundMesh.module.css';

/**
 * Fixed, softly drifting colour blobs behind the whole page (Glass design). The first blob
 * follows the brand colour (`--color-primary`); the rest are fixed companions. Purely
 * decorative: hidden from assistive tech, ignores the pointer, still under reduced motion.
 */
const BackgroundMesh = () => (
  <div className={styles.mesh} aria-hidden="true">
    <span className={`${styles.blob} ${styles.blob1}`} />
    <span className={`${styles.blob} ${styles.blob2}`} />
    <span className={`${styles.blob} ${styles.blob3}`} />
    <span className={`${styles.blob} ${styles.blob4}`} />
  </div>
);

export default BackgroundMesh;
