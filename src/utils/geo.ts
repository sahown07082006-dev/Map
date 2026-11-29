import type { GeoFeature } from '../types';

export function featureBounds(feature: GeoFeature): [[number, number], [number, number]] | null {
  const coords: number[][] = [];
  const walk = (value: unknown): void => {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
      coords.push([value[0], value[1]]);
      return;
    }
    value.forEach(walk);
  };
  walk(feature.geometry?.coordinates);
  if (!coords.length) return null;
  const xs = coords.map(([x]) => x);
  const ys = coords.map(([, y]) => y);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

export function centerOf(feature: GeoFeature): [number, number] {
  const bounds = featureBounds(feature);
  return bounds ? [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2] : [90.35, 23.8];
}

export function formatArea(feature: GeoFeature): string | undefined {
  const properties = feature.properties ?? {};
  const raw = properties.shapeArea ?? properties.area_sqkm ?? properties.AREA_KM2;
  if (raw === undefined || raw === null || raw === '') return undefined;
  const area = Number(raw);
  if (!Number.isFinite(area) || area <= 0) return undefined;
  // Dataset area is reported in square metres by geoBoundaries; preserve explicit km² values.
  const km2 = properties.area_sqkm !== undefined || properties.AREA_KM2 !== undefined ? area : area / 1_000_000;
  return `${km2.toLocaleString(undefined, { maximumFractionDigits: 1 })} km²`;
}
