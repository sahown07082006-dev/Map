import { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import type { GeoCollection } from '../types';

interface Props { countries: GeoCollection | null; onCountry: (name: string, coordinates: [number, number]) => void }

export default function WorldGlobe({ countries, onCountry }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!host.current) return;
    let viewer: Cesium.Viewer;
    try {
      viewer = new Cesium.Viewer(host.current, {
        animation: false, timeline: false, baseLayerPicker: false, geocoder: false,
        homeButton: false, sceneModePicker: false, navigationHelpButton: false,
        fullscreenButton: false, infoBox: false, selectionIndicator: false,
      });
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }));
      viewer.scene.globe.enableLighting = true;
      viewer.scene.skyAtmosphere.show = true;
      viewer.scene.globe.showGroundAtmosphere = true;
      viewer.scene.globe.depthTestAgainstTerrain = false;
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 250;
      viewer.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(13, 19, 25_000_000) });
      const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((event: { position: Cesium.Cartesian2 }) => {
        const picked = viewer.scene.pick(event.position);
        const name = picked?.id?.properties?.name?.getValue?.() ?? picked?.id?.name;
        if (typeof name === 'string') {
          const cartesian = viewer.camera.pickEllipsoid(event.position, viewer.scene.globe.ellipsoid);
          if (cartesian) {
            const point = Cesium.Cartographic.fromCartesian(cartesian);
            onCountry(name, [Cesium.Math.toDegrees(point.longitude), Cesium.Math.toDegrees(point.latitude)]);
          }
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
      viewerRef.current = viewer;
      return () => { handler.destroy(); viewer.destroy(); viewerRef.current = null; };
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The 3D globe could not be initialized.');
      return;
    }
  }, [onCountry]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !countries) return;
    viewer.entities.removeAll();
    for (const feature of countries.features) {
      const name = String(feature.properties?.shapeName ?? feature.properties?.name ?? 'Country');
      const entity = viewer.entities.add({ name, properties: { name }, polygon: { hierarchy: new Cesium.PolygonHierarchy(toPositions(feature.geometry)), material: Cesium.Color.fromCssColorString('#55c4a4').withAlpha(0.13), outline: true, outlineColor: Cesium.Color.fromCssColorString('#72ddbc').withAlpha(0.62), outlineWidth: 1 } });
      void entity;
    }
  }, [countries]);

  return <div className="globe-frame"><div ref={host} className="globe-canvas" />{error && <div className="globe-error">{error}</div>}</div>;
}

function toPositions(geometry: GeoJSON.Geometry | null): Cesium.PolygonHierarchy {
  if (!geometry) return new Cesium.PolygonHierarchy([]);
  const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.type === 'MultiPolygon' ? geometry.coordinates[0]?.[0] : [];
  return new Cesium.PolygonHierarchy(ring.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat)));
}
