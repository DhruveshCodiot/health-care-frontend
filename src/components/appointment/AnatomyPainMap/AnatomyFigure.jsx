import { memo, useCallback, useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { BODY_GENDERS, BODY_VIEWS, formatBodyPart } from '../BodyPainSelector/bodyParts.config';
import { FIGURE_VIEWBOX, getMuscleAnatomy, regionLabel } from './muscleAnatomy';
import styles from './AnatomyPainMap.module.css';

const VIEW_LABEL = { [BODY_VIEWS.FRONT]: 'Front', [BODY_VIEWS.BACK]: 'Back' };

/** How long a tap ripple stays on screen (matches the CSS animation). */
const RIPPLE_MS = 650;

const Region = memo(({ region, view, selected, readOnly, onToggle, onHover }) => {
  const label = regionLabel(region.code, view);
  const className = clsx(
    styles.region,
    region.tone === 'head' && styles.regionHead,
    region.tone === 'hair' && styles.regionHair,
    selected && styles.regionSelected,
    readOnly && styles.regionStatic,
  );
  if (readOnly) {
    return (
      <path d={region.d} data-region={region.code} className={className}>
        <title>{label}</title>
      </path>
    );
  }
  const toggle = (event) => onToggle?.(region.code, event);
  return (
    <path
      d={region.d}
      data-region={region.code}
      role="checkbox"
      aria-checked={selected}
      aria-label={label}
      tabIndex={0}
      className={className}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          toggle(event);
        }
      }}
      onPointerEnter={(event) => onHover(region.code, event)}
      onPointerMove={(event) => onHover(region.code, event)}
      onPointerLeave={() => onHover(null)}
      onFocus={(event) => onHover(region.code, event)}
      onBlur={() => onHover(null)}
    >
      <title>{label}</title>
    </path>
  );
});
Region.displayName = 'Region';

/**
 * One male or female figure (front or back). Regions are dark body areas split by thin seams;
 * selected ones turn blue. Hover / focus shows the region's name.
 *
 * @param {{ gender?: string, view: string, selectedCodes: Set<string>,
 *   onToggle?: (code: string, view: string) => void, readOnly?: boolean, compact?: boolean }} props
 */
const AnatomyFigure = ({
  gender = BODY_GENDERS.MALE,
  view,
  selectedCodes,
  onToggle,
  readOnly = false,
  compact = false,
}) => {
  const id = useId().replace(/:/g, '');
  const wrapperRef = useRef(null);
  const svgRef = useRef(null);
  const timersRef = useRef([]);
  const [hover, setHover] = useState(null);
  const [ripples, setRipples] = useState([]);
  const anatomy = getMuscleAnatomy(gender, view);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  /** A ring that spreads from the tapped point (pointer clicks only, not the keyboard). */
  const addRipple = useCallback((event) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM?.();
    if (!matrix || !svg.createSVGPoint || event?.clientX === undefined) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const { x: cx, y: cy } = point.matrixTransform(matrix.inverse());
    const ripple = { id: `${Date.now()}-${Math.random()}`, cx, cy };
    setRipples((current) => [...current.slice(-3), ripple]);
    timersRef.current.push(
      setTimeout(() => {
        setRipples((current) => current.filter((item) => item.id !== ripple.id));
      }, RIPPLE_MS),
    );
  }, []);

  const handleToggle = useCallback(
    (code, event) => {
      if (!selectedCodes.has(code) && event?.type === 'click') addRipple(event);
      onToggle?.(code, view);
    },
    [addRipple, onToggle, selectedCodes, view],
  );
  const clipId = `${id}-clip`;
  const fillId = `${id}-fill`;
  const { x, y, width, height } = FIGURE_VIEWBOX;

  const handleHover = useCallback((code, event) => {
    if (!code) {
      setHover(null);
      return;
    }
    const wrapper = wrapperRef.current?.getBoundingClientRect();
    if (!wrapper) return;
    let left;
    let top;
    if (event?.clientX !== undefined && event.type.startsWith('pointer')) {
      left = event.clientX - wrapper.left;
      top = event.clientY - wrapper.top;
    } else {
      // keyboard focus: anchor the label to the region itself
      const box = event?.currentTarget?.getBoundingClientRect?.();
      left = box ? box.left + box.width / 2 - wrapper.left : wrapper.width / 2;
      top = box ? box.top - wrapper.top : 0;
    }
    setHover({ code, left, top });
  }, []);

  return (
    <figure ref={wrapperRef} className={clsx(styles.figure, compact && styles.figureCompact)}>
      <svg
        ref={svgRef}
        viewBox={`${x} ${y} ${width} ${height}`}
        className={styles.svg}
        role="group"
        aria-label={`${VIEW_LABEL[view]} of the ${
          gender === BODY_GENDERS.FEMALE ? 'female' : 'male'
        } body${readOnly ? '' : '. Select where it hurts.'}`}
        style={{ '--selected-fill': `url(#${fillId})` }}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={anatomy.silhouette} />
          </clipPath>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--map-selected-top)" />
            <stop offset="1" stopColor="var(--map-selected-bottom)" />
          </linearGradient>
        </defs>

        <g className={styles.hair} aria-hidden="true">
          {anatomy.hair.behind.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path d={anatomy.silhouette} className={styles.rim} aria-hidden="true" />

        <g clipPath={`url(#${clipId})`}>
          {anatomy.regions.map((region) => (
            <Region
              key={region.code}
              region={region}
              view={view}
              selected={selectedCodes.has(region.code)}
              readOnly={readOnly}
              onToggle={handleToggle}
              onHover={handleHover}
            />
          ))}
          <g className={styles.seams} aria-hidden="true">
            {anatomy.seams.map((seam, index) =>
              seam.kind === 'ellipse' ? (
                <ellipse key={index} cx={seam.cx} cy={seam.cy} rx={seam.rx} ry={seam.ry} />
              ) : (
                <path key={index} d={seam.d} />
              ),
            )}
          </g>
        </g>

        <path d={anatomy.silhouette} className={styles.edge} aria-hidden="true" />

        {ripples.length > 0 && (
          <g className={styles.ripples} aria-hidden="true">
            {ripples.map((ripple) => (
              <circle key={ripple.id} cx={ripple.cx} cy={ripple.cy} r="20" />
            ))}
          </g>
        )}

        {anatomy.hair.over.length > 0 && (
          <g className={styles.hairOver} aria-hidden="true">
            {anatomy.hair.over.map((d) => (
              <path key={d} d={d} />
            ))}
            {anatomy.hair.tie && <path d={anatomy.hair.tie} className={styles.hairTie} />}
          </g>
        )}

        {!compact && (
          <g className={styles.sideLabels} aria-hidden="true">
            <text x={x + 6} y={y + height - 10}>
              {anatomy.sideLabels.left}
            </text>
            <text x={x + width - 6} y={y + height - 10} textAnchor="end">
              {anatomy.sideLabels.right}
            </text>
          </g>
        )}
      </svg>

      {hover && (
        <span
          className={styles.tooltip}
          style={{ left: hover.left, top: hover.top }}
          aria-hidden="true"
        >
          {formatBodyPart(hover.code)}
          {selectedCodes.has(hover.code) ? ' · selected' : ''}
        </span>
      )}
      <figcaption className={styles.caption}>{VIEW_LABEL[view]}</figcaption>
    </figure>
  );
};

export default AnatomyFigure;
