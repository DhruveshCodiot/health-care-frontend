import clsx from 'clsx';
import { BedDouble, FilterX } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  SearchInput,
  Select,
  Skeleton,
} from '@/components/common';
import { STATUS_META } from '@/constants/status';
import {
  BED_STATUS_ICON,
  BED_STATUS_OPTIONS,
  BED_STATUS_ORDER,
  BED_TYPE_OPTIONS,
} from '../bedConstants';
import BedTile from './BedTile';
import styles from './Beds.module.css';

const Legend = ({ counts }) => (
  <ul className={styles.legend} aria-label="Bed status legend">
    {BED_STATUS_ORDER.map((status) => {
      const Icon = BED_STATUS_ICON[status];
      return (
        <li key={status} className={styles.legendItem}>
          <span className={clsx(styles.legendSwatch, styles[status])} aria-hidden="true">
            <Icon size={13} />
          </span>
          {STATUS_META[status].label}
          {counts && <strong>{counts[status] ?? 0}</strong>}
        </li>
      );
    })}
  </ul>
);

const MapSkeleton = () => (
  <div className={styles.mapSkeleton} aria-busy="true" aria-label="Loading beds">
    {Array.from({ length: 8 }, (_, index) => (
      <Skeleton key={index} height={92} radius="var(--radius-md)" />
    ))}
  </div>
);

/**
 * Visual bed map grouped ward -> room, with search and filters.
 * @param {{ map: ReturnType<typeof import('../bedHooks').useBedMap>, departmentOptions: Array, statusCounts?: object,
 *   selectedBedId?: string, onSelectBed: (bed) => void }} props
 */
const BedMap = ({ map, departmentOptions, statusCounts, selectedBedId, onSelectBed }) => {
  const {
    wards,
    beds,
    loading,
    error,
    refresh,
    filters,
    setFilter,
    search,
    setSearch,
    resetFilters,
    hasActiveFilters,
  } = map;
  const initialLoading = loading && beds.length === 0;

  const renderContent = () => {
    if (initialLoading) return <MapSkeleton />;
    if (error) return <ErrorState message={error.message} onRetry={refresh} />;
    if (wards.length === 0) {
      return (
        <EmptyState
          icon={BedDouble}
          title="No beds match your filters"
          description="Try a different ward, status or bed type."
          action={
            hasActiveFilters ? (
              <Button variant="outline" icon={FilterX} onClick={resetFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      );
    }
    return wards.map((ward) => (
      <section key={ward.key} className={styles.wardGroup} aria-label={`${ward.name} ward`}>
        <h3 className={styles.wardTitle}>
          {ward.name}
          <span className={styles.wardSubtitle}>
            {ward.departmentName} · {ward.available} of {ward.total} shown available
          </span>
        </h3>
        <div className={styles.rooms}>
          {ward.rooms.map((room) => (
            <div
              key={room.key}
              className={styles.room}
              role="group"
              aria-label={`Room ${room.key}`}
            >
              <span className={styles.roomLabel}>Room {room.key}</span>
              <div className={styles.roomBeds}>
                {room.beds.map((bed) => (
                  <BedTile
                    key={bed.id}
                    bed={bed}
                    selected={bed.id === selectedBedId}
                    onSelect={onSelectBed}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    ));
  };

  return (
    <Card
      title="Bed map"
      subtitle={initialLoading ? 'Loading beds…' : `${beds.length} beds shown`}
      actions={
        hasActiveFilters ? (
          <Button size="sm" variant="ghost" icon={FilterX} onClick={resetFilters}>
            Clear filters
          </Button>
        ) : null
      }
    >
      <div className={styles.toolbar}>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search bed, room or patient…"
          label="Search beds"
          className={styles.search}
        />
        <Select
          label="Ward"
          hideLabel
          placeholder="All wards"
          options={departmentOptions}
          value={filters.departmentId}
          onChange={(event) => setFilter('departmentId', event.target.value)}
          containerClassName={styles.filter}
        />
        <Select
          label="Bed status"
          hideLabel
          placeholder="All statuses"
          options={BED_STATUS_OPTIONS}
          value={filters.status}
          onChange={(event) => setFilter('status', event.target.value)}
          containerClassName={styles.filter}
        />
        <Select
          label="Bed type"
          hideLabel
          placeholder="All bed types"
          options={BED_TYPE_OPTIONS}
          value={filters.type}
          onChange={(event) => setFilter('type', event.target.value)}
          containerClassName={styles.filter}
        />
      </div>
      <Legend counts={statusCounts} />
      <div
        className={clsx(loading && !initialLoading && styles.refreshing)}
        aria-busy={loading || undefined}
      >
        {renderContent()}
      </div>
    </Card>
  );
};

export default BedMap;
