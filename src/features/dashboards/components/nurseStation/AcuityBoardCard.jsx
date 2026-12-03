import { useMemo, useState } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { BedDouble, CircleAlert, Footprints, ShieldAlert } from 'lucide-react';
import Badge, { StatusBadge } from '@/components/common/Badge';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import Tabs from '@/components/common/Tabs';
import { ACUITY_FILTERS, filterBedTiles, toBedTiles } from '../../utils/nurseStation';
import styles from './NurseStation.module.css';

const FLAG_ICONS = { fall: Footprints, isolation: ShieldAlert, allergy: CircleAlert };

const BedTile = ({ tile }) => {
  if (tile.empty) {
    return (
      <li className={clsx(styles.tile, styles.emptyTile)}>
        <div className={styles.tileHeader}>
          <span className={styles.bedNumber}>
            <BedDouble size={14} aria-hidden="true" />
            {tile.bedNumber}
          </span>
          <StatusBadge status={tile.status} size="sm" />
        </div>
      </li>
    );
  }
  const { patient } = tile;
  return (
    <li className={clsx(styles.tile, styles[`acuity-${patient.acuity}`])}>
      <div className={styles.tileHeader}>
        <span className={styles.bedNumber}>
          <BedDouble size={14} aria-hidden="true" />
          {tile.bedNumber}
        </span>
        <Badge variant={tile.acuity.variant} size="sm" dot>
          {tile.acuity.label}
        </Badge>
      </div>
      <div className={styles.stack}>
        <Link to={tile.to} className={styles.link}>
          {patient.name}
        </Link>
        <span className={styles.muted}>{tile.demographics}</span>
        <span className={styles.diagnosis} title={patient.diagnosis}>
          {patient.diagnosis}
        </span>
      </div>
      {tile.flags.length > 0 && (
        <ul className={styles.flags} aria-label={`Safety flags for ${patient.name}`}>
          {tile.flags.map((flag) => {
            const Icon = FLAG_ICONS[flag.key];
            return (
              <li key={flag.key} className={clsx(styles.flag, styles[`flag-${flag.tone}`])}>
                <Icon size={12} aria-hidden="true" />
                {flag.label}
              </li>
            );
          })}
        </ul>
      )}
      <div className={styles.tileFooter}>
        <span>
          NEWS2 <span className={styles.news}>{patient.news2}</span>
        </span>
        <span>{patient.nurseName ? `RN ${patient.nurseName}` : 'No nurse assigned'}</span>
      </div>
    </li>
  );
};

/** Bed-by-bed view of the ward: acuity, safety flags and the assigned nurse. */
const AcuityBoardCard = ({ beds, wardName }) => {
  const [filter, setFilter] = useState('all');
  const tiles = useMemo(() => toBedTiles(beds), [beds]);
  const visible = useMemo(() => filterBedTiles(tiles, filter), [tiles, filter]);
  const tabs = useMemo(
    () =>
      ACUITY_FILTERS.map((item) => ({ ...item, count: filterBedTiles(tiles, item.key).length })),
    [tiles],
  );

  return (
    <Card
      title="Patient Acuity Board"
      subtitle={`${wardName} · ${tiles.length} beds`}
      actions={
        <Tabs
          tabs={tabs}
          active={filter}
          onChange={setFilter}
          variant="pills"
          label="Filter beds by acuity"
        />
      }
    >
      {visible.length ? (
        <ul className={styles.tiles} aria-label={`${wardName} beds`}>
          {visible.map((tile) => (
            <BedTile key={tile.id} tile={tile} />
          ))}
        </ul>
      ) : (
        <EmptyState compact title="No beds match this filter" />
      )}
      <p className={styles.boardFooter}>
        <span className={styles.legendItem}>
          <Footprints size={12} aria-hidden="true" /> Fall risk
        </span>
        <span className={styles.legendItem}>
          <ShieldAlert size={12} aria-hidden="true" /> Isolation precautions
        </span>
        <span className={styles.legendItem}>
          <CircleAlert size={12} aria-hidden="true" /> Known allergy
        </span>
        <span className={styles.legendItem}>Acuity from latest NEWS2</span>
      </p>
    </Card>
  );
};

export default AcuityBoardCard;
