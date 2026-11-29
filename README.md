# Atlas — Bangladesh GIS Explorer

A React + TypeScript geospatial explorer with a MapLibre 2D administrative map and a CesiumJS 3D Earth. Boundary files are loaded on demand from the public geoBoundaries gbOpen API; the application does not bundle fabricated or hand-drawn polygons.

## Run locally

```sh
npm install
npm run dev
```

Production verification/build:

```sh
npm run build
```

## Data, coverage and limitations

- Bangladesh ADM1, ADM2, ADM3, and country ADM0 boundaries are fetched lazily from the geoBoundaries current `gbOpen` API. Dataset links, source, year and licensing are supplied by its catalog when available. Review attribution and licensing at [geoBoundaries](https://www.geoboundaries.org/).
- ADM3 is shown as the dataset's ADM3 units. Do not interpret every ADM3 feature as an upazila: public Bangladesh COD-AB-derived releases may include city corporations alongside upazilas. Counts and names can change with dataset revisions. The UI intentionally labels this as “Upazila / ADM3” and shows the returned feature count rather than asserting 495.
- The current implementation does not provide authoritative Bengali translations, census population, official area statistics, police-station jurisdictions, or guaranteed parent/child relationship metadata. Those fields are explicitly shown as unavailable unless present in the selected feature's attributes. Metropolitan thana boundaries are not inferred from upazila polygons.
- The world globe uses Cesium's WGS84 spherical ellipsoid, real coordinate interactions, OSM raster imagery and public geoBoundaries country polygons. Terrain elevation is not configured. OSM imagery is subject to its tile usage policy; production deployments should use a compliant tile provider. No Cesium ion key is required for the current ellipsoid + OSM imagery setup.

## Implementation notes

Administrative levels load only when selected and are cached in memory. Search covers datasets already fetched in the current session. If the boundary catalog or map tile service is offline, the interface exposes a failure notice rather than substituting sample geometry. Please verify published data attributes and maintain provider attribution when deploying.
