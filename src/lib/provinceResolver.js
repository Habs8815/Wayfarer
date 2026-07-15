import * as topojsonClient from 'topojson-client';
import { geoContains } from 'd3-geo';
import { getSubregionConfig } from '../data/subregions';

/**
 * Resolves a lat/lon coordinate to the province/state that contains it,
 * for a given country. Used to auto-mark provinces when a trip is logged.
 *
 * Loads the country's province topology on demand (same data the map uses),
 * caches the decoded features, and runs point-in-polygon matching.
 *
 * Returns { provinceId, provinceName, label } or null if no match.
 */

const featureCache = {}; // countryId -> decoded GeoJSON features

async function getCountryFeatures(countryId) {
  if (featureCache[countryId]) return featureCache[countryId];

  const config = getSubregionConfig(countryId);
  if (!config) return null;

  const topology = await config.loadTopology();
  const objectKey = config.objectKey || 'regions';
  if (!topology?.objects?.[objectKey]) return null;

  const decoded = topojsonClient.feature(topology, topology.objects[objectKey]);
  const features = decoded.features.filter((f) =>
    String(f.id).startsWith(String(countryId).padStart(3, '0') + '-')
  );
  featureCache[countryId] = features;
  return features;
}

export async function resolveProvince(countryId, lon, lat) {
  if (lon == null || lat == null) return null;
  const features = await getCountryFeatures(countryId);
  if (!features || !features.length) return null;

  const point = [lon, lat];
  const match = features.find((f) => geoContains(f, point));
  if (!match) return null;

  const config = getSubregionConfig(countryId);
  return {
    provinceId: match.id,
    provinceName: match.properties.name,
    label: config?.label || 'province',
  };
}
