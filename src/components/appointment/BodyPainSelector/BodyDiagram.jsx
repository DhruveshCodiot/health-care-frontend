import { useCallback, useId, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { getAnatomy, VIEWBOX } from './anatomy';
import { BODY_VIEWS, formatBodyPart } from './bodyParts.config';
import BodyRegion from './BodyRegion';
import styles from './BodyPainSelector.module.css';

const VIEW_LABEL = { [BODY_VIEWS.FRONT]: 'Front', [BODY_VIEWS.BACK]: 'Back' };

/**
 * One body figure (male/female, front/back) with every region individually selectable.
 * Hovering or focusing a region shows its anatomical name.
 *
 * @param {{ gender: string, view: string, selectedCodes: Set<string>,
 *   onToggle?: (code: string) => void, readOnly?: boolean, compact?: boolean,
 *   className?: string }} props
 */
const BodyDiagram = ({
  gender,
  view,
  selectedCodes,
  onToggle,
  readOnly = false,
  compact = false,
  className,
}) => {
  const id = useId().replace(/:/g, '');
  const wrapperRef = useRef(null);
  const [hover, setHover] = useState(null);
  const anatomy = useMemo(() => getAnatomy(gender, view), [gender, view]);
  const clipId = `${id}-clip`;
  const shadeId = `${id}-shade`;

  const handleHover = useCallback((code, event) => {
    if (!code) {
      setHover(null);
      return;
    }
    const wrapper = wrapperRef.current?.getBoundingClientRect();
    if (!wrapper) return;
    let x;
    let y;
    if (event?.clientX !== undefined && event.type.startsWith('pointer')) {
      x = event.clientX - wrapper.left;
      y = event.clientY - wrapper.top;
    } else {
      // keyboard focus: anchor the label to the region itself
      const box = event?.currentTarget?.getBoundingClientRect?.();
      x = box ? box.left + box.width / 2 - wrapper.left : wrapper.width / 2;
      y = box ? box.top - wrapper.top : 0;
    }
    setHover({ code, x, y });
  }, []);

  return (
    <figure
      ref={wrapperRef}
      className={clsx(styles.diagram, compact && styles.diagramCompact, className)}
    >
      <svg
        viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
        className={styles.svg}
        role="group"
        aria-label={`${VIEW_LABEL[view]} view, ${gender} body. Select where it hurts.`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={anatomy.silhouette} />
          </clipPath>
          {/* soft side-to-side shading gives the figure volume */}
          <linearGradient id={shadeId} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--body-skin-edge)" />
            <stop offset="0.5" stopColor="var(--body-skin-mid)" />
            <stop offset="1" stopColor="var(--body-skin-edge)" />
          </linearGradient>
        </defs>

        <text x="18" y="22" className={styles.sideLabel}>
          {anatomy.sideLabels.left}
        </text>
        <text x={VIEWBOX.width - 18} y="22" className={styles.sideLabel} textAnchor="end">
          {anatomy.sideLabels.right}
        </text>

        <path d={anatomy.silhouette} fill={`url(#${shadeId})`} className={styles.silhouette} />

        <g className={styles.details} aria-hidden="true">
          {anatomy.details.map((detail, index) =>
            detail.kind === 'ellipse' ? (
              <ellipse key={index} cx={detail.cx} cy={detail.cy} rx={detail.rx} ry={detail.ry} />
            ) : (
              <path key={index} d={detail.d} strokeDasharray={detail.dashed ? '3 3' : undefined} />
            ),
          )}
        </g>

        <g clipPath={`url(#${clipId})`}>
          {anatomy.regions.map((region) => (
            <BodyRegion
              key={region.code}
              code={region.code}
              d={region.d}
              label={formatBodyPart(region.code)}
              selected={selectedCodes.has(region.code)}
              readOnly={readOnly}
              onToggle={onToggle}
              onHover={handleHover}
            />
          ))}
        </g>

        <path d={anatomy.silhouette} className={styles.outline} aria-hidden="true" />
      </svg>

      {hover && (
        <span className={styles.tooltip} style={{ left: hover.x, top: hover.y }} aria-hidden="true">
          {formatBodyPart(hover.code)}
          {selectedCodes.has(hover.code) ? ' · selected' : ''}
        </span>
      )}
      <figcaption className={styles.caption}>{VIEW_LABEL[view]}</figcaption>
    </figure>
  );
};

export default BodyDiagram;
