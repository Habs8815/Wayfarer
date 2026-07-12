import { useMemo, useRef, useState } from 'react';
import citiesRaw from '../data/cities.json';

// Pre-build search index once at module load
const CITIES = citiesRaw.map((c) => ({
  ...c,
  _search: `${c.name} ${c.country}`.toLowerCase(),
}));

function search(query) {
  if (!query || query.length < 1) return [];
  const q = query.toLowerCase().trim();
  const startsWith = [];
  const contains = [];
  for (const c of CITIES) {
    if (c.name.toLowerCase().startsWith(q)) {
      startsWith.push(c);
    } else if (c._search.includes(q)) {
      contains.push(c);
    }
    if (startsWith.length + contains.length >= 60) break;
  }
  return [...startsWith, ...contains].slice(0, 8);
}

function displayFor(city) {
  return city ? `${city.name}, ${city.country}` : '';
}

export default function CityPicker({ label, value, onChange, placeholder = 'City or town…' }) {
  const [typing, setTyping] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const listRef = useRef(null);

  const results = useMemo(() => (typing ? search(query) : []), [typing, query]);
  const inputValue = typing ? query : displayFor(value);

  function select(city) {
    setTyping(false);
    setQuery('');
    setOpen(false);
    setActiveIdx(0);
    onChange(city);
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
      setTyping(true);
      setQuery(displayFor(value));
      setOpen(true);
    }
  }

  function handleKeyDown(e) {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results[activeIdx]) select(results[activeIdx]); }
    else if (e.key === 'Escape') { setOpen(false); setTyping(false); }
  }

  function handleBlur() {
    setTimeout(() => {
      if (!listRef.current?.contains(document.activeElement)) {
        setOpen(false);
        setTyping(false);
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
      </div>

      {open && results.length > 0 && (
        <ul
          ref={listRef}
          className="airport-picker__dropdown"
          role="listbox"
          aria-label={`${label} suggestions`}
        >
          {results.map((c, i) => (
            <li
              key={`${c.name}-${c.lat}-${c.lon}`}
              role="option"
              aria-selected={i === activeIdx}
              className={
                'airport-picker__option' +
                (i === activeIdx ? ' airport-picker__option--active' : '')
              }
              onMouseDown={(e) => { e.preventDefault(); select(c); }}
            >
              <span className="airport-picker__option-info">
                <span className="airport-picker__option-city">{c.name}</span>
                <span className="airport-picker__option-name">{c.country}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
