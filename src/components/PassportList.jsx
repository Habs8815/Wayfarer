import { useMemo, useState } from 'react';
import { REGION_BY_COUNTRY, REGION_ORDER } from '../data/regions';

function subregionsForCountry(countryName, visitedProvinces) {
  return Object.values(visitedProvinces)
    .filter((p) => p.countryName === countryName)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export default function PassportList({ visited, visitedProvinces = {} }) {
  const [search, setSearch] = useState('');

  const visitedEntries = useMemo(() => {
    return Object.values(visited)
      .map((entry) => ({
        ...entry,
        subregions: subregionsForCountry(entry.name, visitedProvinces),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [visited, visitedProvinces]);

  const filtered = useMemo(() => {
    if (!search.trim()) return visitedEntries;
    const q = search.toLowerCase();
    return visitedEntries
      .map((entry) => {
        const countryMatches = entry.name.toLowerCase().includes(q);
        const matchingSubs = entry.subregions.filter((p) =>
          p.name.toLowerCase().includes(q)
        );
        if (countryMatches) return entry;
        if (matchingSubs.length > 0) return { ...entry, subregions: matchingSubs };
        return null;
      })
      .filter(Boolean);
  }, [visitedEntries, search]);

  const byRegion = useMemo(() => {
    const map = {};
    for (const entry of filtered) {
      const region = REGION_BY_COUNTRY[entry.name] ?? 'Other';
      if (!map[region]) map[region] = [];
      map[region].push(entry);
    }
    return map;
  }, [filtered]);

  if (visitedEntries.length === 0) {
    return (
      <div className="passport-list passport-list--empty">
        <p>Click any country on the map to stamp your passport.</p>
      </div>
    );
  }

  const regionsToRender = [...REGION_ORDER, 'Other'].filter((r) => byRegion[r]);

  return (
    <div className="passport-list">
      <input
        className="passport-list__search"
        type="search"
        placeholder="Search countries, states, provinces…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search visited countries, states, or provinces"
      />
      <div className="passport-list__scroll scroll-area">        {regionsToRender.map((region) => (
          <div key={region} className="passport-list__region">
            <h3 className="passport-list__region-label">{region}</h3>
            <ul className="passport-list__countries">
              {byRegion[region].map((entry) => (
                <li key={entry.name} className="passport-list__entry">
                  <div className="passport-list__stamp">
                    <span className="passport-list__stamp-mark" aria-hidden="true">✈</span>
                    <span className="passport-list__country-name">{entry.name}</span>
                    <span className="passport-list__visited-date">
                      {entry.visitedAt ? entry.visitedAt.slice(0, 10) : ''}
                    </span>
                  </div>
                  {entry.subregions.length > 0 && (
                    <ul className="passport-list__provinces">
                      {entry.subregions.map((p) => (
                        <li key={p.name} className="passport-list__province">
                          <span className="passport-list__province-mark" aria-hidden="true">•</span>
                          <span className="passport-list__province-name">{p.name}</span>
                          <span className="passport-list__visited-date">
                            {p.visitedAt ? p.visitedAt.slice(0, 10) : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="passport-list__no-results">No matches for "{search}"</p>
        )}
      </div>
    </div>
  );
}
