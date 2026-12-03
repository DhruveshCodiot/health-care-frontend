import { useEffect, useRef, useState } from 'react';
import { locationService } from '@/services/locationService';

const EMPTY = Object.freeze([]);

/** Loads `load()` for `key` (nothing while `key` is empty); results are cached by the service. */
const useLoaded = (key, load) => {
  const loadRef = useRef(load);
  loadRef.current = load;
  const [state, setState] = useState({ key: null, data: EMPTY, error: null });

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    loadRef
      .current()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((error) => alive && setState({ key, data: EMPTY, error }));
    return () => {
      alive = false;
    };
  }, [key]);

  const current = state.key === key;
  return {
    data: key && current ? state.data : EMPTY,
    loading: Boolean(key) && !current,
    error: current ? state.error : null,
  };
};

/** Every country: `{ countries: [{ id, code, name, flag }], loading, error }`. */
export const useCountries = () => {
  const { data, loading, error } = useLoaded('countries', locationService.listCountries);
  return { countries: data, loading, error };
};

/** The states of a country (by code): `{ states: [{ id, code, name }], loading, error }`. */
export const useStates = (countryCode) => {
  const { data, loading, error } = useLoaded(countryCode ?? '', () =>
    locationService.listStates(countryCode),
  );
  return { states: data, loading, error };
};
