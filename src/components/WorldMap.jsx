import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup,
} from 'react-simple-maps';
import topology from '../data/countries-110m.json';
import countryCentroids from '../data/country-centroids.json';
import { getSubregionConfig } from '../data/subregions';

const DEFAULT_CENTER = [0, 20];
const DEFAULT_ZOOM = 1;
// Once zoomed out below this level while drilled in, pop back to world view.
const DRILL_IN_ZOOM_THRESHOLD = 2.5;

// A handful of recent stamp marks shown briefly on the map for visual
// feedback when a country/province is clicked. Each entry fades and is
// removed.
function StampMark({ x, y, label, onDone }) {
  const ref = useRef(null);

  return (
    <g
      ref={ref}
      transform={`translate(${x}, ${y})`}
      className="stamp-mark"
      onAnimationEnd={onDone}
      style={{ pointerEvents: 'none' }}
    >
      <g className="stamp-mark__rotate">
        <ellipse
          cx="0"
          cy="0"
          rx="34"
          ry="20"
          fill="none"
          stroke="#e8a838"
          strokeWidth="2.5"
        />
        <text
          x="0"
          y="5"
          textAnchor="middle"
          fontFamily="var(--display)"
          fontSize="11"
          fontWeight="600"
          fill="#e8a838"
          letterSpacing="0.5"
        >
          {label.length > 16 ? `${label.slice(0, 15)}…` : label}
        </text>
      </g>
    </g>
  );
}

function boundsFromCentroids(centroidsByRegionId) {
  const points = Object.values(centroidsByRegionId);
  if (!points.length) return [[-180, -90], [180, 90]];

  const lons = points.map((c) => c.lon).sort((a, b) => a - b);
  const lats = points.map((c) => c.lat).sort((a, b) => a - b);

  // Use IQR-based outlier filtering so distant territories (Alaska, Hawaii,
  // overseas departments) don't blow up the bounding box for the main landmass.
  // We keep points within 1.5× IQR of the median cluster.
  function robustRange(sorted) {
    const n = sorted.length;
    if (n <= 3) return [sorted[0], sorted[n - 1]]; // too few to filter
    const q1 = sorted[Math.floor(n * 0.25)];
    const q3 = sorted[Math.floor(n * 0.75)];
    const iqr = q3 - q1;
    const fence = Math.max(iqr * 1.5, 5); // at least 5° fence so we don't clip small countries
    const lo = q1 - fence;
    const hi = q3 + fence;
    const inliers = sorted.filter((v) => v >= lo && v <= hi);
    // Fall back to full range if filtering removes too many (e.g. island nations)
    if (inliers.length < Math.ceil(n * 0.6)) return [sorted[0], sorted[n - 1]];
    return [inliers[0], inliers[inliers.length - 1]];
  }

  const [west, east] = robustRange(lons);
  const [south, north] = robustRange(lats);

  const lonPad = Math.max((east - west) * 0.1, 1.5);
  const latPad = Math.max((north - south) * 0.1, 1.5);
  return [
    [west - lonPad, south - latPad],
    [east + lonPad, north + latPad],
  ];
}

function boundsToCenterAndZoom(bounds) {
  const [[west, south], [east, north]] = bounds;
  const center = [(west + east) / 2, (south + north) / 2];
  const lonSpan = east - west;
  const latSpan = north - south;
  const span = Math.max(lonSpan / 1.4, latSpan);
  // Scale factor 2.2 zooms in tightly enough that regions are tap-friendly,
  // while the raised maxZoom of 16 lets users pinch in further for dense areas.
  const zoom = Math.max(3.5, Math.min(16, (90 / span) * 2.2));
  return { center, zoom };
}

export default function WorldMap({
  visited,
  visitedProvinces,
  onToggleCountry,
  onToggleProvince,
}) {
  const [stamps, setStamps] = useState([]);
  const [hovered, setHovered] = useState(null); // { id, name } | null
  const [view, setView] = useState({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM });
  const [drillInId, setDrillInId] = useState(null); // country id currently showing provinces
  const [drillInTopology, setDrillInTopology] = useState(null); // lazy-loaded topology

  const width = 980;
  const height = 520;

  const activeSubregion = drillInId ? getSubregionConfig(drillInId) : null;
  // Use the lazy-loaded topology if available, otherwise null (shows nothing until loaded)
  const activeTopology = drillInTopology;

  const dropStamp = useCallback((label, evt) => {
    const svg = evt.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const viewBox = svg.viewBox.baseVal;
    const scaleX = viewBox.width / rect.width;
    const scaleY = viewBox.height / rect.height;
    const x = (evt.clientX - rect.left) * scaleX + viewBox.x;
    const y = (evt.clientY - rect.top) * scaleY + viewBox.y;
    const stampId = `${label}-${Date.now()}-${Math.random()}`;
    setStamps((prev) => [...prev, { id: stampId, x, y, label }]);
  }, []);

  const handleCountryClick = useCallback(
    (geo, evt) => {
      const id = String(geo.id).padStart(3, '0');
      const name = geo.properties.name;
      const subregion = getSubregionConfig(id);

      if (subregion) {
        const bounds = boundsFromCentroids(subregion.centroidsByRegionId);
        const { center, zoom } = boundsToCenterAndZoom(bounds);
        setView({ center, zoom });
        setDrillInId(id);
        setDrillInTopology(null);
        setHovered(null);
        subregion.loadTopology().then(setDrillInTopology);
        return;
      }

      onToggleCountry(id, name);
      dropStamp(name, evt);
    },
    [onToggleCountry, dropStamp]
  );

  const handleProvinceClick = useCallback(
    (geo, evt) => {
      if (!activeSubregion || !drillInId) return;
      const provinceId = geo.id;
      const provinceName = geo.properties.name;
      onToggleProvince(drillInId, activeSubregion.countryName, provinceId, provinceName, activeSubregion.label);
      dropStamp(provinceName, evt);
    },
    [activeSubregion, drillInId, onToggleProvince, dropStamp]
  );

  const handleZoomOut = useCallback(() => {
    setDrillInId(null);
    setDrillInTopology(null);
    setHovered(null);
    setView({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM });
  }, []);

  const handleMoveEnd = useCallback(
    (position) => {
      setView({ center: position.coordinates, zoom: position.zoom });
      if (drillInId && position.zoom < DRILL_IN_ZOOM_THRESHOLD) {
        setDrillInId(null);
        setDrillInTopology(null);
      }
    },
    [drillInId]
  );

  const removeStamp = useCallback((id) => {
    setStamps((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const provinceVisitedLookup = useMemo(() => {
    if (!drillInId) return {};
    const lookup = {};
    Object.entries(visitedProvinces).forEach(([key, entry]) => {
      if (entry.countryId === drillInId) {
        const provinceId = key.split(':')[1];
        lookup[provinceId] = entry;
      }
    });
    return lookup;
  }, [visitedProvinces, drillInId]);

  const hintVisited = activeSubregion
    ? hovered && Boolean(provinceVisitedLookup[hovered.id])
    : hovered && Boolean(visited[hovered.id]);

  return (
    <div className="world-map">
      <ComposableMap
        projection="geoEqualEarth"
        projectionConfig={{ scale: 165 }}
        width={width}
        height={height}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomableGroup
          center={view.center}
          zoom={view.zoom}
          minZoom={1}
          maxZoom={16}
          translateExtent={[
            [0, 0],
            [width, height],
          ]}
          onMoveEnd={handleMoveEnd}
        >
          {!activeSubregion && (
            <Geographies geography={topology}>
              {({ geographies }) =>
                geographies.map((geo) => {
                  const geoId = String(geo.id).padStart(3, '0');
                  const isVisited = Boolean(visited[geoId]);
                  const hasSubregion = Boolean(getSubregionConfig(geoId));
                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      onClick={(evt) => handleCountryClick(geo, evt)}
                      onMouseEnter={() => setHovered({ id: geoId, name: geo.properties.name })}
                      onMouseLeave={() => setHovered((h) => (h?.id === geoId ? null : h))}
                      onTouchStart={() => setHovered({ id: geoId, name: geo.properties.name })}
                      tabIndex={0}
                      role="button"
                      aria-pressed={isVisited}
                      aria-label={`${geo.properties.name}${isVisited ? ', visited' : ', not visited'}${hasSubregion ? ', click to view regions' : ''}`}
                      onKeyDown={(evt) => {
                        if (evt.key === 'Enter' || evt.key === ' ') {
                          evt.preventDefault();
                          handleCountryClick(geo, evt);
                        }
                      }}
                      style={{
                        default: {
                          fill: isVisited ? 'var(--gold)' : 'var(--navy-mid)',
                          stroke: 'var(--navy)',
                          strokeWidth: 0.6,
                          outline: 'none',
                          transition: 'fill 200ms ease',
                        },
                        hover: {
                          fill: isVisited ? 'var(--gold-dark)' : '#2a4268',
                          stroke: 'var(--navy)',
                          strokeWidth: 0.6,
                          outline: 'none',
                          cursor: 'pointer',
                        },
                        pressed: {
                          fill: 'var(--gold-dark)',
                          stroke: 'var(--navy)',
                          strokeWidth: 0.6,
                          outline: 'none',
                        },
                      }}
                    />
                  );
                })
              }
            </Geographies>
          )}

          {activeSubregion && activeTopology && (
            <Geographies geography={activeTopology}>
              {({ geographies }) =>
                geographies.map((geo) => {
                  const isVisited = Boolean(provinceVisitedLookup[geo.id]);
                  const strokeW = Math.max(0.3, 1.2 / view.zoom);
                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      onClick={(evt) => handleProvinceClick(geo, evt)}
                      onMouseEnter={() => setHovered({ id: geo.id, name: geo.properties.name })}
                      onMouseLeave={() => setHovered((h) => (h?.id === geo.id ? null : h))}
                      onTouchStart={() => setHovered({ id: geo.id, name: geo.properties.name })}
                      tabIndex={0}
                      role="button"
                      aria-pressed={isVisited}
                      aria-label={`${geo.properties.name}${isVisited ? ', visited' : ', not visited'}`}
                      onKeyDown={(evt) => {
                        if (evt.key === 'Enter' || evt.key === ' ') {
                          evt.preventDefault();
                          handleProvinceClick(geo, evt);
                        }
                      }}
                      style={{
                        default: {
                          fill: isVisited ? 'var(--teal)' : 'var(--navy-mid)',
                          stroke: 'var(--navy)',
                          strokeWidth: strokeW,
                          outline: 'none',
                          transition: 'fill 200ms ease',
                        },
                        hover: {
                          fill: isVisited ? 'var(--teal-dark)' : '#4a5f7a',
                          stroke: 'var(--paper-2)',
                          strokeWidth: strokeW * 1.5,
                          outline: 'none',
                          cursor: 'pointer',
                        },
                        pressed: {
                          fill: 'var(--teal-dark)',
                          stroke: 'var(--paper-2)',
                          strokeWidth: strokeW * 1.5,
                          outline: 'none',
                        },
                      }}
                    />
                  );
                })
              }
            </Geographies>
          )}

          {/* Abbreviation labels — rendered above the region fills, below stamps */}
          {/* Abbreviation labels — scale inversely with zoom to stay constant physical size.
              Only render above a minimum zoom so they don't clutter at country level. */}
          {activeSubregion && activeTopology && view.zoom >= 3.0 &&
            Object.entries(activeSubregion.centroidsByRegionId)
              .filter(([id]) => String(id).startsWith(String(drillInId).padStart(3, '0') + '-'))
              .map(([id, { abbrev, lon, lat }]) => {
                // Divide by zoom so the rendered size stays ~9px on screen
                // regardless of how far in the user has zoomed.
                const scaledSize = 9 / view.zoom;
                const scaledStroke = 2.5 / view.zoom;
                return (
                  <Marker key={`label-${id}`} coordinates={[lon, lat]}>
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{
                        fontFamily: 'var(--mono)',
                        fontSize: `${scaledSize}px`,
                        fontWeight: '700',
                        fill: provinceVisitedLookup[id] ? 'var(--paper)' : 'var(--paper)',
                        stroke: provinceVisitedLookup[id] ? 'var(--teal-dark)' : 'var(--navy)',
                        strokeWidth: `${scaledStroke}px`,
                        strokeLinejoin: 'round',
                        paintOrder: 'stroke fill',
                        pointerEvents: 'none',
                        userSelect: 'none',
                        letterSpacing: '0.03em',
                      }}
                      aria-hidden="true"
                    >
                      {abbrev}
                    </text>
                  </Marker>
                );
              })
          }

          {/* Visited-country dot markers — small red pins on the world map */}
          {!activeSubregion && Object.keys(visited).map((countryId) => {
            const centroid = countryCentroids[countryId];
            if (!centroid) return null;
            const r = 3.5 / view.zoom;
            const sw = 1 / view.zoom;
            return (
              <Marker key={`dot-${countryId}`} coordinates={[centroid.lon, centroid.lat]}>
                <circle
                  r={r}
                  fill="#e03030"
                  stroke="#fff"
                  strokeWidth={sw}
                  opacity={0.92}
                  style={{ pointerEvents: 'none' }}
                  aria-hidden="true"
                />
              </Marker>
            );
          })}

          {stamps.map((s) => (
            <StampMark key={s.id} {...s} onDone={() => removeStamp(s.id)} />
          ))}
        </ZoomableGroup>
      </ComposableMap>

      {activeSubregion && !activeTopology && (
        <div className="world-map__loading" aria-live="polite">
          Loading {activeSubregion.labelPlural}…
        </div>
      )}

      {activeSubregion && (
        <button type="button" className="world-map__zoom-out" onClick={handleZoomOut}>
          ← Back to world map
        </button>
      )}

      {/* Country name tooltip at top — shown on hover (desktop) or touch pan (mobile) */}
      {hovered && !activeSubregion && (
        <div className="world-map__country-label" aria-live="polite">
          {hovered.name}
        </div>
      )}

      {/* Region name shown at top when drilled in */}
      {hovered && activeSubregion && (
        <div className="world-map__country-label world-map__country-label--region" aria-live="polite">
          {hovered.name}
          <span className="world-map__region-action">
            {hintVisited ? ' · tap to remove' : ' · tap to stamp'}
          </span>
        </div>
      )}

      {/* Zoom hint shown when no region is hovered, so users know they can zoom in */}
      {activeSubregion && activeTopology && !hovered && (
        <div className="world-map__zoom-hint" aria-hidden="true">
          Pinch or scroll to zoom in · tap a region to stamp it
        </div>
      )}
    </div>
  );
}
