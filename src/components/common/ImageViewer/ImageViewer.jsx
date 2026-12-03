import { useState } from 'react';
import clsx from 'clsx';
import Modal from '../Modal';
import styles from './ImageViewer.module.css';

/**
 * Makes a thumbnail (avatar, logo) open its image at full size in a dialog. Without `src`
 * the thumbnail is rendered as it is.
 *
 * @param {{ src?: string|null, title: string, shape?: 'circle'|'square',
 *   children: import('react').ReactNode }} props
 */
const ImageViewer = ({ src, title, shape = 'circle', children }) => {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!src || failed) return children;

  return (
    <>
      <button
        type="button"
        className={clsx(styles.trigger, shape === 'square' && styles.square)}
        aria-label={`View image of ${title}`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} size="md">
        <div className={styles.stage}>
          <img src={src} alt={title} onError={() => setFailed(true)} />
        </div>
      </Modal>
    </>
  );
};

export default ImageViewer;
