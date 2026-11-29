import type { Feature, FeatureCollection, Geometry } from 'geojson';

export type AdminLevel = 1 | 2 | 3;
export type ExplorerMode = 'bangladesh' | 'world';
export type GeoFeature = Feature<Geometry, Record<string, unknown>>;
export type GeoCollection = FeatureCollection<Geometry, Record<string, unknown>>;

export interface AdminSelection {
  feature: GeoFeature;
  level: AdminLevel;
  name: string;
  localName?: string;
  parentName?: string;
}

export interface DatasetMetadata {
  source: string;
  license?: string;
  year?: string;
  level: AdminLevel | 0;
}

export interface BoundaryData {
  collection: GeoCollection;
  metadata: DatasetMetadata;
}
