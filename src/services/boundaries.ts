import type { AdminLevel, BoundaryData, GeoCollection, GeoFeature } from '../types';

const API = 'https://www.geoboundaries.org/api/current/gbOpen/BGD';
const levelNames: Record<AdminLevel, string> = { 1: 'ADM1', 2: 'ADM2', 3: 'ADM3' };
const cache = new Map<number, Promise<BoundaryData>>();

function asCollection(data: unknown): GeoCollection {
  if (typeof data === 'object' && data !== null && 'type' in data && (data as { type?: string }).type === 'FeatureCollection') {
    return data as GeoCollection;
  }
  throw new Error('Boundary service returned data that is not a GeoJSON FeatureCollection.');
}

function featureName(feature: GeoFeature): string {
  const p = feature.properties ?? {};
  return String(p.shapeName ?? p.name ?? p.NAME_1 ?? p.NAME_2 ?? p.NAME_3 ?? 'Unnamed area');
}

export function getName(feature: GeoFeature): string { return featureName(feature); }
export function getParentName(feature: GeoFeature): string | undefined {
  const p = feature.properties ?? {};
  const value = p.shapeGroup ?? p.parentName ?? p.parent ?? p.NAME_1 ?? p.NAME_2;
  return value == null ? undefined : String(value);
}
export function getLocalName(feature: GeoFeature): string | undefined {
  const p = feature.properties ?? {};
  const value = p.shapeNameLocal ?? p.name_bn ?? p.NAME_BN ?? p.BN_NAME;
  return value == null ? undefined : String(value);
}

export function loadBoundaries(level: AdminLevel): Promise<BoundaryData> {
  const existing = cache.get(level);
  if (existing) return existing;
  const request = (async () => {
    const response = await fetch(`${API}/${levelNames[level]}/`);
    if (!response.ok) throw new Error(`Boundary catalog request failed (${response.status}).`);
    const catalog = await response.json() as Array<Record<string, unknown>> | Record<string, unknown>;
    const record = Array.isArray(catalog) ? catalog[0] : catalog;
    if (!record) throw new Error(`No ${levelNames[level]} boundary dataset is published.`);
    const download = record.gjDownloadURL ?? record.boundaryURL ?? record.staticDownloadLink;
    if (typeof download !== 'string') throw new Error('Boundary catalog did not provide a GeoJSON download link.');
    const dataResponse = await fetch(download);
    if (!dataResponse.ok) throw new Error(`Boundary download failed (${dataResponse.status}).`);
    const collection = asCollection(await dataResponse.json());
    if (collection.features.length === 0) throw new Error('Boundary dataset is empty.');
    return {
      collection,
      metadata: {
        source: String(record.boundarySource ?? 'geoBoundaries, gbOpen'),
        license: typeof record.boundaryLicense === 'string' ? record.boundaryLicense : undefined,
        year: typeof record.boundaryYearRepresented === 'string' ? record.boundaryYearRepresented : undefined,
        level,
      },
    };
  })();
  cache.set(level, request);
  request.catch(() => cache.delete(level));
  return request;
}

export function loadCountries(): Promise<GeoCollection> {
  return (async () => {
    const response = await fetch(`${API}/ADM0/`);
    if (!response.ok) throw new Error(`Country catalog request failed (${response.status}).`);
    const catalog = await response.json() as Array<Record<string, unknown>> | Record<string, unknown>;
    const record = Array.isArray(catalog) ? catalog[0] : catalog;
    const url = record?.gjDownloadURL ?? record?.boundaryURL ?? record?.staticDownloadLink;
    if (typeof url !== 'string') throw new Error('Country boundary download is not available.');
    const file = await fetch(url);
    if (!file.ok) throw new Error(`Country boundary download failed (${file.status}).`);
    return asCollection(await file.json());
  })();
}

export function filterChildren(collection: GeoCollection, parent: GeoFeature): GeoCollection {
  const parentName = featureName(parent).trim().toLowerCase();
  const children = collection.features.filter((feature) => {
    const prop = feature.properties ?? {};
    const parentKey = String(prop.shapeGroup ?? prop.parentName ?? prop.parent ?? '').trim().toLowerCase();
    return parentKey === parentName;
  });
  // If the public dataset does not expose a consistent parent property, preserve geographic coverage
  // rather than presenting a misleading empty child list.
  return { ...collection, features: children.length ? children : collection.features };
}
