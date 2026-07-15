import { useMemo, useState } from 'react';
import './components/WorldMap.css';
import './App.css';
import WorldMap from './components/WorldMap';
import StatsBar from './components/StatsBar';
import PassportList from './components/PassportList';
import TripLog from './components/TripLog';
import SaveToast from './components/SaveToast';
import { useCloudTravelData } from './hooks/useCloudTravelData';
import iso2ToCountry from './data/iso2-to-country.json';
import { resolveProvince } from './lib/provinceResolver';

const TABS = [
  { id: 'countries', label: 'Countries' },
  { id: 'trips', label: 'Trip Log' },
];

export default function MainApp({ user, onSignOut }) {
  const {
    visited,
    visitedProvinces,
    trips,
    loading,
    toggleCountry,
    toggleProvince,
    addTrip,
    removeTrip,
    reset,
  } = useCloudTravelData(user.id);

  const [unit, setUnit] = useState('km');
  const [tab, setTab] = useState('countries');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  function handleToggleUnit() {
    setUnit((u) => (u === 'km' ? 'mi' : 'km'));
  }

  function handleReset() {
    if (showResetConfirm) {
      reset();
      setShowResetConfirm(false);
    } else {
      setShowResetConfirm(true);
    }
  }

  function handleAddTrip(trip) {
    addTrip(trip);

    // Mark both countries visited
    const uniqueIsos = [...new Set([trip.fromCountryIso, trip.toCountryIso].filter(Boolean))];
    uniqueIsos.forEach((iso) => {
      const entry = iso2ToCountry[iso];
      if (!entry) return;
      if (!visited[entry.id]) {
        toggleCountry(entry.id, entry.name);
      }
    });

    // Resolve and mark the province/state each endpoint sits in
    const endpoints = [
      { iso: trip.fromCountryIso, lat: trip.fromLat, lon: trip.fromLon },
      { iso: trip.toCountryIso,   lat: trip.toLat,   lon: trip.toLon },
    ];
    const seen = new Set();
    endpoints.forEach(({ iso, lat, lon }) => {
      if (!iso || lat == null || lon == null) return;
      const entry = iso2ToCountry[iso];
      if (!entry) return;
      const dedupeKey = `${entry.id}:${lat},${lon}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);

      resolveProvince(entry.id, lon, lat)
        .then((prov) => {
          if (!prov) return;
          const provKey = `${entry.id}:${prov.provinceId}`;
          if (!visitedProvinces[provKey]) {
            toggleProvince(entry.id, entry.name, prov.provinceId, prov.provinceName, prov.label);
          }
        })
        .catch(() => {});
    });
  }

  const saveTrigger = useMemo(
    () => `${trips.length}:${Object.keys(visited).length}:${Object.keys(visitedProvinces).length}`,
    [trips, visited, visitedProvinces]
  );

  if (loading) {
    return (
      <div className="app app--loading">
        <div className="app__loading-msg">Loading your travels…</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__brand">
          <div className="app__brand-icon" aria-hidden="true">✈</div>
          <span className="app__brand-name">Wayfarer</span>
        </div>
        <div className="app__header-center">
          <StatsBar
            visited={visited}
            visitedProvinces={visitedProvinces}
            trips={trips}
            unit={unit}
            onToggleUnit={handleToggleUnit}
          />
        </div>
        <div className="app__header-actions">
          <SaveToast trigger={saveTrigger} />
          <div className="app__account">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setShowMenu((s) => !s)}
              aria-haspopup="true"
              aria-expanded={showMenu}
            >
              {user.email?.split('@')[0] ?? 'Account'} ▾
            </button>
            {showMenu && (
              <div className="app__menu">
                <div className="app__menu-email">{user.email}</div>
                <button
                  type="button"
                  className="app__menu-item"
                  onClick={() => { setShowMenu(false); handleReset(); }}
                >
                  Reset all data
                </button>
                <button
                  type="button"
                  className="app__menu-item app__menu-item--danger"
                  onClick={onSignOut}
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showResetConfirm && (
        <div className="app__reset-banner">
          <span>Erase all your travel data? This can't be undone.</span>
          <button type="button" className="btn btn--danger" onClick={handleReset}>Yes, reset everything</button>
          <button type="button" className="btn btn--ghost" onClick={() => setShowResetConfirm(false)}>Cancel</button>
        </div>
      )}

      <main className="app__main">
        <section className="app__map-panel" aria-label="World map">
          <WorldMap
            visited={visited}
            visitedProvinces={visitedProvinces}
            onToggleCountry={toggleCountry}
            onToggleProvince={toggleProvince}
          />
          <p className="app__map-hint">
            Click a country to stamp it visited · red dots show countries visited · scroll or pinch to zoom
          </p>
        </section>

        <aside className="app__sidebar">
          <nav className="sidebar-tabs" role="tablist" aria-label="Sidebar tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={"sidebar-tabs__tab" + (tab === t.id ? " sidebar-tabs__tab--active" : "")}
                onClick={() => setTab(t.id)}
                type="button"
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="sidebar-content" role="tabpanel">
            {tab === 'countries' && (
              <PassportList visited={visited} visitedProvinces={visitedProvinces} />
            )}
            {tab === 'trips' && (
              <TripLog
                trips={trips}
                unit={unit}
                userId={user.id}
                onAddTrip={handleAddTrip}
                onRemoveTrip={removeTrip}
              />
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
