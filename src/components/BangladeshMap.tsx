import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type Map as MapLibreMap } from 'maplibre-gl';
import type { GeoCollection, GeoFeature } from '../types';
import { featureBounds } from '../utils/geo';

interface Props {
  data: GeoCollection | null;
  selected: GeoFeature | null;
  onSelect: (feature: GeoFeature) => void;
  onHover: (feature: GeoFeature | null) => void;
  onMapReady: (map: MapLibreMap | null) => void;
}

const SOURCE = 'admin-boundaries';

export default function BangladeshMap({ data, selected, onSelect, onHover, onMapReady }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapError, setMapError] = useState('');
  const selectedId = useMemo(() => selected?.properties?.shapeID ?? selected?.properties?.shapeName ?? '', [selected]);

  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: [90.35, 23.8], zoom: 6.1, minZoom: 4, maxZoom: 15,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    map.on('error', (event) => { if (event.error) setMapError('Some basemap tiles could not be loaded. Boundary data and navigation remain available.'); });
    map.on('load', () => {
      map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'shapeID' });
      map.addLayer({ id: 'admin-fill', type: 'fill', source: SOURCE, paint: { 'fill-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#16a783', '#4eb99a'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.42, 0.18] } });
      map.addLayer({ id: 'admin-outline', type: 'line', source: SOURCE, paint: { 'line-color': '#237965', 'line-width': 1.4, 'line-opacity': 0.78 } });
      map.addLayer({ id: 'admin-label', type: 'symbol', source: SOURCE, layout: { 'text-field': ['coalesce', ['get', 'shapeNameLocal'], ['get', 'shapeName'], ['get', 'name']], 'text-font': ['Open Sans Regular'], 'text-size': 11, 'text-allow-overlap': false }, paint: { 'text-color': '#1a3b33', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } });
      map.on('click', 'admin-fill', (event) => {
        const feature = event.features?.[0];
        if (feature) onSelect(feature as unknown as GeoFeature);
      });
      map.on('mousemove', 'admin-fill', (event) => {
        map.getCanvas().style.cursor = 'pointer';
        const feature = event.features?.[0];
        onHover(feature ? feature as unknown as GeoFeature : null);
      });
      map.on('mouseleave', 'admin-fill', () => { map.getCanvas().style.cursor = ''; onHover(null); });
      onMapReady(map);
    });
    mapRef.current = map;
    return () => { onMapReady(null); map.remove(); mapRef.current = null; };
  }, [onHover, onMapReady, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.isStyleLoaded() || !map.getSource(SOURCE)) return;
    (map.getSource(SOURCE) as maplibregl.GeoJSONSource).setData(data ?? { type: 'FeatureCollection', features: [] });
    if (selectedId && map.getSource(SOURCE)) {
      map.setFeatureState({ source: SOURCE, id: selectedId as string | number }, { selected: true });
    }
  }, [data, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const bounds = featureBounds(selected);
    if (bounds) map.fitBounds(bounds, { padding: { top: 90, bottom: 90, left: 80, right: 80 }, maxZoom: 11, duration: 900 });
  }, [selected]);

  return <div className="map-frame"><div ref={container} className="map-canvas" />{mapError && <div className="map-warning">{mapError}</div>}</div>;
}
