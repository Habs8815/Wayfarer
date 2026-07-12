import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

/**
 * Cloud-backed version of useTravelData. Loads and saves visited places
 * and trips to Supabase, scoped to the logged-in user via row-level security.
 *
 * Shape returned matches useTravelData so the rest of the app is unchanged:
 *   visited, visitedProvinces, trips + toggleCountry/toggleProvince/addTrip/removeTrip/reset
 */
export function useCloudTravelData(userId) {
  const [visited, setVisited] = useState({});
  const [visitedProvinces, setVisitedProvinces] = useState({});
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Initial load ────────────────────────────────────────────────────
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function load() {
      const [placesRes, tripsRes] = await Promise.all([
        supabase.from('visited_places').select('*'),
        supabase.from('trips').select('*').order('created_at', { ascending: false }),
      ]);

      if (cancelled) return;

      const vis = {};
      const prov = {};
      (placesRes.data ?? []).forEach((row) => {
        if (row.place_type === 'country') {
          vis[row.place_id] = { name: row.name, visitedAt: row.visited_at };
        } else {
          prov[row.place_id] = {
            countryId: row.country_id,
            countryName: row.country_name,
            name: row.name,
            label: row.label,
            visitedAt: row.visited_at,
          };
          // ensure parent country present in memory
          if (row.country_id && !vis[row.country_id]) {
            vis[row.country_id] = { name: row.country_name, visitedAt: row.visited_at };
          }
        }
      });

      const mappedTrips = (tripsRes.data ?? []).map((t) => ({
        id: t.id,
        from: t.from_label,
        to: t.to_label,
        fromIata: t.from_iata,
        toIata: t.to_iata,
        fromCountryIso: t.from_country_iso,
        toCountryIso: t.to_country_iso,
        distanceKm: t.distance_km,
        dateStart: t.date_start,
        dateEnd: t.date_end,
        mode: t.mode,
      }));

      setVisited(vis);
      setVisitedProvinces(prov);
      setTrips(mappedTrips);
      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, [userId]);

  // ── Countries ───────────────────────────────────────────────────────
  const toggleCountry = useCallback(async (countryId, countryName) => {
    const already = Boolean(visited[countryId]);
    if (already) {
      setVisited((prev) => { const n = { ...prev }; delete n[countryId]; return n; });
      await supabase.from('visited_places').delete()
        .eq('user_id', userId).eq('place_id', countryId);
    } else {
      const visitedAt = new Date().toISOString();
      setVisited((prev) => ({ ...prev, [countryId]: { name: countryName, visitedAt } }));
      await supabase.from('visited_places').insert({
        user_id: userId, place_id: countryId, place_type: 'country',
        name: countryName, visited_at: visitedAt,
      });
    }
  }, [visited, userId]);

  // ── Provinces ───────────────────────────────────────────────────────
  const toggleProvince = useCallback(async (countryId, countryName, provinceId, provinceName, label = 'province') => {
    const key = `${countryId}:${provinceId}`;
    const already = Boolean(visitedProvinces[key]);

    if (already) {
      setVisitedProvinces((prev) => { const n = { ...prev }; delete n[key]; return n; });
      await supabase.from('visited_places').delete()
        .eq('user_id', userId).eq('place_id', key);
    } else {
      const visitedAt = new Date().toISOString();
      setVisitedProvinces((prev) => ({
        ...prev,
        [key]: { countryId, countryName, name: provinceName, label, visitedAt },
      }));
      await supabase.from('visited_places').insert({
        user_id: userId, place_id: key, place_type: 'province',
        name: provinceName, country_id: countryId, country_name: countryName,
        label, visited_at: visitedAt,
      });
      // ensure parent country marked visited
      if (!visited[countryId]) {
        setVisited((prev) => ({ ...prev, [countryId]: { name: countryName, visitedAt } }));
        await supabase.from('visited_places').insert({
          user_id: userId, place_id: countryId, place_type: 'country',
          name: countryName, visited_at: visitedAt,
        });
      }
    }
  }, [visitedProvinces, visited, userId]);

  // ── Trips ───────────────────────────────────────────────────────────
  const addTrip = useCallback(async (trip) => {
    const { data, error } = await supabase.from('trips').insert({
      user_id: userId,
      from_label: trip.from,
      to_label: trip.to,
      from_iata: trip.fromIata,
      to_iata: trip.toIata,
      from_country_iso: trip.fromCountryIso,
      to_country_iso: trip.toCountryIso,
      distance_km: trip.distanceKm,
      date_start: trip.dateStart ?? null,
      date_end: trip.dateEnd ?? null,
      mode: trip.mode ?? 'flight',
    }).select().single();

    if (!error && data) {
      setTrips((prev) => [{
        id: data.id,
        from: data.from_label, to: data.to_label,
        fromIata: data.from_iata, toIata: data.to_iata,
        fromCountryIso: data.from_country_iso, toCountryIso: data.to_country_iso,
        distanceKm: data.distance_km, dateStart: data.date_start,
        dateEnd: data.date_end, mode: data.mode,
      }, ...prev]);
    }
  }, [userId]);

  const removeTrip = useCallback(async (tripId) => {
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
    await supabase.from('trips').delete().eq('id', tripId);
  }, []);

  const reset = useCallback(async () => {
    setVisited({}); setVisitedProvinces({}); setTrips([]);
    await Promise.all([
      supabase.from('visited_places').delete().eq('user_id', userId),
      supabase.from('trips').delete().eq('user_id', userId),
    ]);
  }, [userId]);

  return {
    visited, visitedProvinces, trips, loading,
    toggleCountry, toggleProvince, addTrip, removeTrip, reset,
  };
}
