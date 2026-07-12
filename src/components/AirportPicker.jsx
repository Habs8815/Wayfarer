import { useMemo, useRef, useState } from 'react';
import airportsRaw from '../data/airports.json';

const AIRPORTS = airportsRaw.map((a) => ({
  ...a,
  _search: `${a.iata} ${a.city} ${a.name}`.toLowerCase(),
}));

function search(query) {
  if (!query || query.length < 1) return [];
  const q = query.toLowerCase().trim();
  const exact = [];
  const rest = [];
  for (const a of AIRPORTS) {
    if (a.iata.toLowerCase().startsWith(q)) {
      exact.push(a);
    } else if (a._search.includes(q)) {
      rest.push(a);
    }
    if (exact.length + rest.length >= 40) break;
  }
  return [...exact, ...rest].slice(0, 8);
}

function displayFor(airport) {
  return airport ? `${airport.city} (${airport.iata})` : '';
}

export default function AirportPicker({ label, value, onChange, placeholder = 'City or airport…' }) {
  // query tracks what the user is typing; when an airport is committed (value),
  // the input shows its display string. We use a single "typing" boolean to
  // know which source of truth to use for the input value.
  const [typing, setTyping] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const listRef = useRef(null);

  const results = useMemo(() => (typing ? search(query) : []), [typing, query]);
  const inputValue = typing ? query : displayFor(value);

  function select(airport) {
    setTyping(false);
    setQuery('');
    setOpen(false);
    setActiveIdx(0);
    onChange(airport);
  }

  function handleInput(e) {
    setTyping(true);
    setQuery(e.target.value);
    setOpen(true);
    setActiveIdx(0);
    if (!e.target.value) onChange(null);
  }

  function handleFocus() {
    if (value) {
      // Start fresh so user can type to replace the current selection
      setTyping(true);
      setQuery(displayFor(value));
      setOpen(true);
    }
  }

  function handleKeyDown(e) {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[activeIdx]) select(results[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setTyping(false);
    }
  }

  function handleBlur() {
    setTimeout(() => {
      if (!listRef.current?.contains(document.activeElement)) {
        setOpen(false);
        setTyping(false);
        // If they blurred without selecting, restore previous value display
        setQuery('');
      }
    }, 150);
  }

  return (
    <div className="airport-picker">
      <label className="airport-picker__label">{label}</label>
      <div className="airport-picker__input-wrap">
        <input
          type="text"
          className="airport-picker__input"
          value={inputValue}
          onChange={handleInput}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label={label}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-haspopup="listbox"
        />
        {value && !typing && (
          <span className="airport-picker__iata-badge">{value.iata}</span>
        )}
      </div>

      {open && results.length > 0 && (
        <ul
          ref={listRef}
          className="airport-picker__dropdown"
          role="listbox"
          aria-label={`${label} suggestions`}
        >
          {results.map((a, i) => (
            <li
              key={a.iata}
              role="option"
              aria-selected={i === activeIdx}
              className={
                'airport-picker__option' +
                (i === activeIdx ? ' airport-picker__option--active' : '')
              }
              onMouseDown={(e) => {
                e.preventDefault();
                select(a);
              }}
            >
              <span className="airport-picker__option-iata">{a.iata}</span>
              <span className="airport-picker__option-info">
                <span className="airport-picker__option-city">{a.city}</span>
                <span className="airport-picker__option-name">{a.name}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
