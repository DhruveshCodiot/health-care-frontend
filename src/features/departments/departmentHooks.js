import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
// Imported directly (not via the charts barrel) so pages using only options don't pull in recharts.
import { useChartTheme } from '@/components/charts/chartTheme';
import { APPOINTMENT_STATUS, BED_STATUS, PATIENT_STATUS } from '@/constants/status';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { noop } from '@/utils/helpers';
import { departmentService } from './departmentService';
import { DEPARTMENT_TAB_KEYS } from './departmentConstants';
import {
  buildDepartmentCharts,
  colorByStatus,
  filterDepartments,
  summarizeBeds,
  summarizeDepartments,
} from './departmentHelpers';

/** Departments are screen-local data (not in Redux): every hook here is `useApi` based. */
const LIST_PARAMS = Object.freeze({ limit: 100 });
const EMPTY = Object.freeze([]);

/** `{ value, label }` options for department selects and filters. */
export const useDepartmentOptions = () => {
  const { data, loading, error } = useApi(departmentService.getOptions, {
    immediate: true,
    initialData: EMPTY,
  });
  const options = useMemo(
    () => (data ?? EMPTY).map((department) => ({ value: department.id, label: department.name })),
    [data],
  );
  return { options, loading, error };
};

/** Department directory with client-side search and hospital-wide summary. */
export const useDepartments = () => {
  const { data, loading, error, execute } = useApi(departmentService.list, {
    immediate: true,
    params: LIST_PARAMS,
    initialData: EMPTY,
  });
  const [search, setSearch] = useState('');
  const departments = data ?? EMPTY;

  const visibleDepartments = useMemo(
    () => filterDepartments(departments, search),
    [departments, search],
  );
  const summary = useMemo(() => summarizeDepartments(departments), [departments]);
  const reload = useCallback(() => execute(LIST_PARAMS).catch(noop), [execute]);

  return {
    departments: visibleDepartments,
    total: departments.length,
    summary,
    search,
    setSearch,
    initialLoading: loading && departments.length === 0,
    refreshing: loading && departments.length > 0,
    error,
    reload,
  };
};

/** Department profile + statistics (loaded in parallel). */
export const useDepartmentDetails = (id) => {
  const departmentApi = useApi(departmentService.getById, { immediate: true, params: id });
  const statsApi = useApi(departmentService.getStats, { immediate: true, params: id });

  const department = departmentApi.data?.id === id ? departmentApi.data : null;
  const stats = statsApi.data?.departmentId === id ? statsApi.data : null;
  const { series: palette } = useChartTheme();
  const charts = useMemo(() => {
    const built = buildDepartmentCharts(stats);
    if (!built) return null;
    return {
      ...built,
      bedStatus: colorByStatus(built.bedStatus, BED_STATUS, palette),
      appointmentsByStatus: colorByStatus(built.appointmentsByStatus, APPOINTMENT_STATUS, palette),
      patientsByStatus: colorByStatus(built.patientsByStatus, PATIENT_STATUS, palette),
    };
  }, [stats, palette]);

  const { execute: loadDepartment } = departmentApi;
  const { execute: loadStats } = statsApi;
  const reload = useCallback(() => {
    loadDepartment(id).catch(noop);
    loadStats(id).catch(noop);
  }, [id, loadDepartment, loadStats]);

  return {
    department,
    loading: departmentApi.loading && !department,
    error: departmentApi.error,
    stats,
    charts,
    statsLoading: statsApi.loading && !stats,
    statsError: statsApi.error,
    reload,
    reloadStats: useCallback(() => loadStats(id).catch(noop), [id, loadStats]),
  };
};

export const useDepartmentDoctors = (id) => {
  const { data, loading, error, execute } = useApi(departmentService.getDoctors, {
    immediate: true,
    params: id,
    initialData: EMPTY,
  });
  const doctors = data ?? EMPTY;
  return {
    doctors,
    initialLoading: loading && doctors.length === 0,
    error,
    reload: useCallback(() => execute(id).catch(noop), [execute, id]),
  };
};

/** Beds with a status filter and per-status breakdown. */
export const useDepartmentBeds = (id) => {
  const { data, loading, error, execute } = useApi(departmentService.getBeds, {
    immediate: true,
    params: id,
    initialData: EMPTY,
  });
  const [status, setStatus] = useState('');
  const beds = data ?? EMPTY;
  const { series: palette } = useChartTheme();
  const breakdown = useMemo(
    () => colorByStatus(summarizeBeds(beds), BED_STATUS, palette),
    [beds, palette],
  );
  const visibleBeds = useMemo(
    () => (status ? beds.filter((bed) => bed.status === status) : beds),
    [beds, status],
  );
  const occupied = useMemo(
    () => beds.filter((bed) => bed.status === BED_STATUS.OCCUPIED).length,
    [beds],
  );

  return {
    beds: visibleBeds,
    total: beds.length,
    occupied,
    breakdown,
    status,
    setStatus,
    initialLoading: loading && beds.length === 0,
    error,
    reload: useCallback(() => execute(id).catch(noop), [execute, id]),
  };
};

/** Server-paginated patients of a department with search, status filter and sort. */
export const useDepartmentPatients = (id) => {
  const query = useListQuery({
    initialFilters: { status: '' },
    initialSort: { field: 'name', order: 'asc' },
  });
  const { data, meta, loading, error, execute } = useApi(departmentService.getPatients, {
    initialData: EMPTY,
  });
  const { params } = query;

  const load = useCallback(() => execute(id, params).catch(noop), [execute, id, params]);
  useEffect(() => {
    load();
  }, [load]);

  // Until the first response arrives treat the table as loading (avoids an empty-state flash).
  return {
    patients: data ?? EMPTY,
    meta,
    loading: loading || (!meta && !error),
    error,
    reload: load,
    query,
  };
};

/** Active details tab kept in `?tab=` so tabs are linkable and survive refresh. */
export const useDepartmentTab = (tabs = DEPARTMENT_TAB_KEYS) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const active = tabs.includes(requested) ? requested : tabs[0];
  const setActive = useCallback(
    (tab) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (tab === tabs[0]) next.delete('tab');
          else next.set('tab', tab);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams, tabs],
  );
  return [active, setActive];
};
