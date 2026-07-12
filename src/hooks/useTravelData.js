import { useCallback, useEffect, useState } from 'react';
import { deletePhotosForTrip } from '../lib/photoStorage';

const STORAGE_KEY = 'wayfarer:v1';

function loadInitialState() {
  if (typeof window === 'undefined') {
    return { visited: {}, visitedProvinces: {}, trips: [] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { visited: {}, visitedProvinces: {}, trips: [] };
    const parsed = JSON.parse(raw);
    return {
      visited: parsed.visited ?? {},
      visitedProvinces: parsed.visitedProvinces ?? {},
      trips: Array.isArray(parsed.trips) ? parsed.trips : [],
    };
  } catch {
    return { visited: {}, visitedProvinces: {}, trips: [] };
  }
}

let idCounter = 0;
function makeId() {
  idCounter += 1;
  return `${Date.now()}-${idCounter}`;
}

export function useTravelData() {
  const [state, setState] = useState(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage unavailable (private browsing, quota) — fail silently,
      // app still works for the session.
    }
  }, [state]);

  const toggleCountry = useCallback((countryId, countryName) => {
    setState((prev) => {
      const visited = { ...prev.visited };
      if (visited[countryId]) {
        delete visited[countryId];
        return { ...prev, visited };
      }
      visited[countryId] = {
        name: countryName,
        visitedAt: new Date().toISOString(),
      };
      return { ...prev, visited };
    });
  }, []);

  // Toggles a sub-country region (e.g. a Canadian province). Visiting a
  // province always ensures its parent country is marked visited too;
  // un-visiting a province does NOT remove the parent country, since other
  // provinces (or a direct visit) may still apply.
  const toggleProvince = useCallback((countryId, countryName, provinceId, provinceName, label = 'province') => {
    setState((prev) => {
      const visitedProvinces = { ...prev.visitedProvinces };
      const key = `${countryId}:${provinceId}`;
      const isCurrentlyVisited = Boolean(visitedProvinces[key]);

      if (isCurrentlyVisited) {
        delete visitedProvinces[key];
        return { ...prev, visitedProvinces };
      }

      visitedProvinces[key] = {
        countryId,
        countryName,
        name: provinceName,
        label,
        visitedAt: new Date().toISOString(),
      };

      const visited = { ...prev.visited };
      if (!visited[countryId]) {
        visited[countryId] = {
          name: countryName,
          visitedAt: new Date().toISOString(),
        };
      }

      return { ...prev, visited, visitedProvinces };
    });
  }, []);

  const addTrip = useCallback((trip) => {
    setState((prev) => ({
      ...prev,
      trips: [{ id: makeId(), ...trip }, ...prev.trips],
    }));
  }, []);

  const removeTrip = useCallback((tripId) => {
    // Clean up photos from IndexedDB when a trip is deleted
    deletePhotosForTrip(tripId).catch(() => {});
    setState((prev) => ({
      ...prev,
      trips: prev.trips.filter((t) => t.id !== tripId),
    }));
  }, []);

  const reset = useCallback(() => {
    setState({ visited: {}, visitedProvinces: {}, trips: [] });
  }, []);

  return {
    visited: state.visited,
    visitedProvinces: state.visitedProvinces,
    trips: state.trips,
    toggleCountry,
    toggleProvince,
    addTrip,
    removeTrip,
    reset,
  };
}
