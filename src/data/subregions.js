import regionsMeta from './world-regions-meta.json';

// The full world topology is loaded once and cached.
let fullTopologyCache = null;
let fullTopologyPromise = null;

// Per-country sliced topologies are cached by countryId after first use.
const countryTopologyCache = {};

function loadFullTopology() {
  if (fullTopologyCache) return Promise.resolve(fullTopologyCache);
  if (fullTopologyPromise) return fullTopologyPromise;
  fullTopologyPromise = import('./world-regions-10m.json').then((m) => {
    fullTopologyCache = m.default;
    return fullTopologyCache;
  });
  return fullTopologyPromise;
}

// USA uses its own standalone topology built directly from us-atlas
// to avoid arc-sharing corruption that occurs when re-topologizing
// US states together with the world regions data.
let usTopologyCache = null;
let usTopologyPromise = null;

function loadUsTopology() {
  if (usTopologyCache) return Promise.resolve(usTopologyCache);
  if (usTopologyPromise) return usTopologyPromise;
  usTopologyPromise = import('./us-states-standalone.json').then((m) => {
    usTopologyCache = m.default;
    return usTopologyCache;
  });
  return usTopologyPromise;
}

function loadCountryTopology(countryId) {
  // USA gets its own clean standalone file
  if (countryId === '840') return loadUsTopology();

  if (countryTopologyCache[countryId]) {
    return Promise.resolve(countryTopologyCache[countryId]);
  }
  return loadFullTopology().then((full) => {
    const prefix = String(countryId).padStart(3, '0') + '-';
    const sliced = {
      ...full,
      objects: {
        regions: {
          ...full.objects.regions,
          geometries: full.objects.regions.geometries.filter((g) =>
            String(g.id).startsWith(prefix)
          ),
        },
      },
    };
    countryTopologyCache[countryId] = sliced;
    return sliced;
  });
}

// Per-country label overrides — most countries just use 'region' as the
// generic term, but well-known administrative names are used where appropriate.
const LABEL_OVERRIDES = {
  // Provinces
  '124': { label: 'province', labelPlural: 'provinces' }, // Canada
  '012': { label: 'province', labelPlural: 'provinces' }, // Algeria
  '024': { label: 'province', labelPlural: 'provinces' }, // Angola
  '050': { label: 'division', labelPlural: 'divisions' }, // Bangladesh
  '068': { label: 'department', labelPlural: 'departments' }, // Bolivia
  '076': { label: 'state', labelPlural: 'states' },       // Brazil
  '156': { label: 'province', labelPlural: 'provinces' }, // China
  '170': { label: 'department', labelPlural: 'departments' }, // Colombia
  '218': { label: 'province', labelPlural: 'provinces' }, // Ecuador
  '818': { label: 'governorate', labelPlural: 'governorates' }, // Egypt
  '250': { label: 'region', labelPlural: 'regions' },     // France
  '276': { label: 'state', labelPlural: 'states' },       // Germany
  '356': { label: 'state', labelPlural: 'states' },       // India
  '360': { label: 'province', labelPlural: 'provinces' }, // Indonesia
  '364': { label: 'province', labelPlural: 'provinces' }, // Iran
  '368': { label: 'governorate', labelPlural: 'governorates' }, // Iraq
  '380': { label: 'region', labelPlural: 'regions' },     // Italy
  '392': { label: 'prefecture', labelPlural: 'prefectures' }, // Japan
  '404': { label: 'county', labelPlural: 'counties' },    // Kenya
  '484': { label: 'state', labelPlural: 'states' },       // Mexico
  '504': { label: 'region', labelPlural: 'regions' },     // Morocco
  '566': { label: 'state', labelPlural: 'states' },       // Nigeria
  '586': { label: 'province', labelPlural: 'provinces' }, // Pakistan
  '604': { label: 'region', labelPlural: 'regions' },     // Peru
  '608': { label: 'region', labelPlural: 'regions' },     // Philippines
  '616': { label: 'voivodeship', labelPlural: 'voivodeships' }, // Poland
  '643': { label: 'federal subject', labelPlural: 'federal subjects' }, // Russia
  '682': { label: 'region', labelPlural: 'regions' },     // Saudi Arabia
  '710': { label: 'province', labelPlural: 'provinces' }, // South Africa
  '724': { label: 'community', labelPlural: 'communities' }, // Spain
  '752': { label: 'county', labelPlural: 'counties' },    // Sweden
  '792': { label: 'province', labelPlural: 'provinces' }, // Turkey
  '804': { label: 'oblast', labelPlural: 'oblasts' },     // Ukraine
  '826': { label: 'country', labelPlural: 'countries' },  // United Kingdom
  '840': { label: 'state', labelPlural: 'states' },       // USA
  '704': { label: 'province', labelPlural: 'provinces' }, // Vietnam
};

// Build the config map from the precomputed metadata
export const SUBREGIONS_BY_COUNTRY_ID = {};
for (const [countryId, meta] of Object.entries(regionsMeta)) {
  const override = LABEL_OVERRIDES[countryId] || { label: 'region', labelPlural: 'regions' };
  SUBREGIONS_BY_COUNTRY_ID[countryId] = {
    countryName: meta.countryName,
    label: override.label,
    labelPlural: override.labelPlural,
    loadTopology: () => loadCountryTopology(countryId),
    objectKey: 'regions',
    centroidsByRegionId: Object.fromEntries(
      (meta.regions || []).map((r) => [r.id, { name: r.name, abbrev: r.abbrev, lon: r.lon, lat: r.lat }])
    ),
  };
}

export function getSubregionConfig(countryId) {
  // Normalise to 3-digit zero-padded string to match the metadata keys
  const key = String(countryId).padStart(3, '0');
  return SUBREGIONS_BY_COUNTRY_ID[key] ?? null;
}

// Returns only regions belonging to the given countryId from the full topology.
// Feature ids are prefixed with zero-padded countryId.
export function filterFeaturesForCountry(geographies, countryId) {
  const prefix = String(countryId).padStart(3, '0') + '-';
  return geographies.filter((g) => String(g.id).startsWith(prefix));
}
