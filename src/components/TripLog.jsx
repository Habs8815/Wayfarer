import { useMemo, useState } from 'react';
import { haversineKm, kmToMiles, milesToKm } from '../lib/distance';
import AirportPicker from './AirportPicker';
import CityPicker from './CityPicker';
import TripPhotoAlbum from './TripPhotoAlbum';

const todayISO = () => new Date().toISOString().slice(0, 10);

const TRANSPORT_MODES = [
  { id: 'flight',     icon: '✈',  label: 'Flight'      },
  { id: 'car',        icon: '🚗', label: 'Car'         },
  { id: 'motorcycle', icon: '🏍', label: 'Motorcycle'  },
  { id: 'bus',        icon: '🚌', label: 'Bus'         },
  { id: 'train',      icon: '🚆', label: 'Train'       },
  { id: 'boat',       icon: '⛵', label: 'Boat'        },
];

function modeLabel(id) {
  return TRANSPORT_MODES.find((m) => m.id === id)?.label ?? id;
}
function modeIcon(id) {
  return TRANSPORT_MODES.find((m) => m.id === id)?.icon ?? '🚗';
}

function formatDateRange(trip) {
  // Support both old single-date trips and new dateStart/dateEnd trips
  const start = trip.dateStart || trip.date || '';
  const end = trip.dateEnd || '';
  if (!start) return '';
  const fmt = (iso) => {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y.slice(2)}`;
  };
  if (!end || end === start) return fmt(start);
  // Shorten if same month: "12/06/25 – 18/06/25" → "12–18/06/25"
  const [sy, sm] = start.split('-');
  const [ey, em] = end.split('-');
  if (sy === ey && sm === em) {
    return `${start.split('-')[2]}–${fmt(end)}`;
  }
  return `${fmt(start)} – ${fmt(end)}`;
}

export default function TripLog({ trips, unit, userId, onAddTrip, onRemoveTrip }) {
  const [mode, setMode] = useState('flight');
  const [fromAirport, setFromAirport] = useState(null);
  const [toAirport, setToAirport]     = useState(null);
  const [fromCity, setFromCity]       = useState(null);
  const [toCity, setToCity]           = useState(null);
  const [manualAmount, setManualAmount] = useState('');
  const [dateStart, setDateStart] = useState(todayISO());
  const [dateEnd, setDateEnd]     = useState('');
  const [error, setError] = useState('');
  const [expandedTripId, setExpandedTripId] = useState(null);

  const isFlight = mode === 'flight';

  const autoDistance = useMemo(() => {
    const fromPoint = isFlight
      ? (fromAirport ? { lat: fromAirport.lat, lon: fromAirport.lon } : null)
      : (fromCity    ? { lat: fromCity.lat,    lon: fromCity.lon    } : null);
    const toPoint = isFlight
      ? (toAirport   ? { lat: toAirport.lat,   lon: toAirport.lon   } : null)
      : (toCity      ? { lat: toCity.lat,       lon: toCity.lon      } : null);
    if (fromPoint && toPoint) return haversineKm(fromPoint, toPoint);
    return null;
  }, [isFlight, fromAirport, toAirport, fromCity, toCity]);

  const amount = autoDistance !== null
    ? Math.round(unit === 'mi' ? kmToMiles(autoDistance) : autoDistance).toString()
    : manualAmount;

  function resetLocations() {
    setFromAirport(null);
    setToAirport(null);
    setFromCity(null);
    setToCity(null);
    setManualAmount('');
    setDateStart(todayISO());
    setDateEnd('');
  }

  function handleModeChange(newMode) {
    setMode(newMode);
    resetLocations();
    setError('');
  }

  function handleSubmit(evt) {
    evt.preventDefault();
    const fromReady = isFlight ? fromAirport : fromCity;
    const toReady   = isFlight ? toAirport   : toCity;
    if (!fromReady) { setError(`Select a departure ${isFlight ? 'airport' : 'city'}.`); return; }
    if (!toReady)   { setError(`Select an arrival ${isFlight ? 'airport' : 'city'}.`);  return; }
    if (!dateStart) { setError('Select a departure date.'); return; }
    if (dateEnd && dateEnd < dateStart) {
      setError('Return date can\'t be before the departure date.');
      return;
    }
    const value = Number.parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Distance must be a number greater than zero.');
      return;
    }
    const distanceKm = autoDistance ?? (unit === 'mi' ? milesToKm(value) : value);

    const fromLabel = isFlight
      ? `${fromAirport.city} (${fromAirport.iata})`
      : `${fromCity.name}, ${fromCity.country}`;
    const toLabel = isFlight
      ? `${toAirport.city} (${toAirport.iata})`
      : `${toCity.name}, ${toCity.country}`;

    const fromLoc = isFlight ? fromAirport : fromCity;
    const toLoc   = isFlight ? toAirport   : toCity;

    onAddTrip({
      from: fromLabel,
      to:   toLabel,
      fromIata:       isFlight ? fromAirport.iata    : null,
      toIata:         isFlight ? toAirport.iata      : null,
      fromCountryIso: isFlight ? fromAirport.country : fromCity.iso2,
      toCountryIso:   isFlight ? toAirport.country   : toCity.iso2,
      fromLat: fromLoc.lat,
      fromLon: fromLoc.lon,
      toLat:   toLoc.lat,
      toLon:   toLoc.lon,
      distanceKm,
      dateStart,
      dateEnd: dateEnd || null,
      mode,
    });

    resetLocations();
    setError('');
  }

  return (
    <div className="trip-log">
      {/* Transport mode selector */}
      <div className="trip-mode-bar">
        {TRANSPORT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={'trip-mode-btn' + (mode === m.id ? ' trip-mode-btn--active' : '')}
            onClick={() => handleModeChange(m.id)}
            aria-pressed={mode === m.id}
            title={m.label}
          >
            <span className="trip-mode-btn__icon">{m.icon}</span>
            <span className="trip-mode-btn__label">{m.label}</span>
          </button>
        ))}
      </div>

      <form className="trip-form" onSubmit={handleSubmit}>
        {isFlight ? (
          <>
            <AirportPicker label="From" value={fromAirport} onChange={setFromAirport} placeholder="Departure city or airport…" />
            <AirportPicker label="To"   value={toAirport}   onChange={setToAirport}   placeholder="Arrival city or airport…"   />
          </>
        ) : (
          <>
            <CityPicker label="From" value={fromCity} onChange={setFromCity} placeholder="Departure city or town…" />
            <CityPicker label="To"   value={toCity}   onChange={setToCity}   placeholder="Arrival city or town…"   />
          </>
        )}

        <div className="trip-form__row trip-form__row--bottom">
          <label className="trip-form__field trip-form__field--narrow">
            <span>
              Distance ({unit})
              {autoDistance && <span className="trip-form__auto-label"> · auto</span>}
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setManualAmount(e.target.value)}
              placeholder="0"
            />
          </label>
          <button type="submit" className="trip-form__submit">Log trip</button>
        </div>

        <div className="trip-form__date-row">
          <label className="trip-form__field">
            <span>Departure date</span>
            <input
              type="date"
              value={dateStart}
              max={dateEnd || undefined}
              onChange={(e) => {
                setDateStart(e.target.value);
                // If end date is now before the new start, clear it
                if (dateEnd && dateEnd < e.target.value) setDateEnd('');
              }}
            />
          </label>
          <div className="trip-form__date-arrow" aria-hidden="true">→</div>
          <label className="trip-form__field">
            <span>Return date <span className="trip-form__optional">(optional)</span></span>
            <input
              type="date"
              value={dateEnd}
              min={dateStart || undefined}
              onChange={(e) => setDateEnd(e.target.value)}
              placeholder="Optional"
            />
          </label>
        </div>

        {error && <p className="trip-form__error">{error}</p>}
      </form>

      {trips.length === 0 ? (
        <div className="trip-log__empty">
          <p>No trips logged yet. Select a mode above to get started.</p>
        </div>
      ) : (
        <ul className="trip-log__list scroll-area">
          {trips.map((trip) => {
            const shown = unit === 'mi' ? kmToMiles(trip.distanceKm) : trip.distanceKm;
            const isExpanded = expandedTripId === trip.id;
            return (
              <li key={trip.id} className={'trip-card' + (isExpanded ? ' trip-card--expanded' : '')}>
                {/* Trip header — tap to expand */}
                <button
                  type="button"
                  className="trip-card__header"
                  onClick={() => setExpandedTripId(isExpanded ? null : trip.id)}
                  aria-expanded={isExpanded}
                >
                  <span className="trip-log__mode-icon" title={modeLabel(trip.mode)}>
                    {modeIcon(trip.mode)}
                  </span>
                  <div className="trip-log__route">
                    <span className="trip-log__place">
                      {trip.fromIata
                        ? <><span className="trip-log__iata">{trip.fromIata}</span> {trip.from.replace(/ \(\w+\)$/, '')}</>
                        : trip.from}
                    </span>
                    <span className="trip-log__arrow" aria-hidden="true">→</span>
                    <span className="trip-log__place">
                      {trip.toIata
                        ? <><span className="trip-log__iata">{trip.toIata}</span> {trip.to.replace(/ \(\w+\)$/, '')}</>
                        : trip.to}
                    </span>
                  </div>
                  <div className="trip-log__meta">
                    <span className="trip-log__distance">
                      {shown.toLocaleString(undefined, { maximumFractionDigits: 0 })} {unit}
                    </span>
                    <span className="trip-log__date">{formatDateRange(trip)}</span>
                    <span className="trip-card__chevron" aria-hidden="true">
                      {isExpanded ? '▲' : '▼'}
                    </span>
                  </div>
                </button>

                {/* Expandable photo album + delete */}
                {isExpanded && (
                  <div className="trip-card__body">
                    <TripPhotoAlbum tripId={trip.id} userId={userId} />
                    <button
                      type="button"
                      className="trip-card__delete-trip"
                      onClick={() => { onRemoveTrip(trip.id); setExpandedTripId(null); }}
                    >
                      Delete this trip
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
