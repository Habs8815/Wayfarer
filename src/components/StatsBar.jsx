import { useMemo } from 'react';
import { kmToMiles } from '../lib/distance';
import Odometer from './Odometer';

export default function StatsBar({ visited, visitedProvinces, trips, unit, onToggleUnit }) {
  const countryCount = Object.keys(visited).length;
  const totalKm = useMemo(() => trips.reduce((sum, t) => sum + t.distanceKm, 0), [trips]);
  const totalShown = unit === 'mi' ? kmToMiles(totalKm) : totalKm;
  const pct = ((countryCount / 195) * 100).toFixed(1);

  // Count sub-regions grouped by their label (state vs province etc.)
  const subregionSummary = useMemo(() => {
    const counts = {};
    Object.values(visitedProvinces ?? {}).forEach((p) => {
      const lbl = p.label ?? 'region';
      counts[lbl] = (counts[lbl] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([label, count]) => `${count} ${count === 1 ? label : label + 's'}`)
      .join(' · ');
  }, [visitedProvinces]);

  return (
    <div className="stats-bar">
      <div className="stats-bar__stat">
        <span className="stats-bar__value">
          <Odometer value={countryCount} /><span className="stats-bar__of">/195</span>
        </span>
        <span className="stats-bar__label">
          visited · {pct}% of the world
          {subregionSummary && (
            <span className="stats-bar__substat"> · {subregionSummary}</span>
          )}
        </span>
      </div>
      <div className="stats-bar__divider" aria-hidden="true" />
      <div className="stats-bar__stat">
        <span className="stats-bar__value">
          <Odometer value={totalShown} decimals={0} />
        </span>
        <span className="stats-bar__label">
          <button
            type="button"
            className="stats-bar__unit-toggle"
            onClick={onToggleUnit}
            aria-label={"Switch to " + (unit === 'km' ? 'miles' : 'kilometres')}
          >
            {unit} traveled
          </button>
        </span>
      </div>
    </div>
  );
}
