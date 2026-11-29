import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { Activity, ArrowDown, ArrowLeft, ChevronDown, ChevronRight, Compass, Globe2, Layers3, LocateFixed, Map as MapIcon, MapPinned, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, X } from 'lucide-react';
import BangladeshMap from './components/BangladeshMap';
import WorldGlobe from './components/WorldGlobe';
import { filterChildren, getLocalName, getName, getParentName, loadBoundaries, loadCountries } from './services/boundaries';
import type { AdminLevel, AdminSelection, BoundaryData, ExplorerMode, GeoCollection, GeoFeature } from './types';
import { centerOf, formatArea } from './utils/geo';

const divisions = ['Barishal', 'Chattogram', 'Dhaka', 'Khulna', 'Mymensingh', 'Rajshahi', 'Rangpur', 'Sylhet'];
const levelLabel: Record<AdminLevel, string> = { 1: 'Division', 2: 'District', 3: 'Upazila / ADM3' };

export default function App() {
  const [mode, setMode] = useState<ExplorerMode>('bangladesh');
  const [loaded, setLoaded] = useState<Partial<Record<AdminLevel, BoundaryData>>>({});
  const [current, setCurrent] = useState<AdminLevel>(1);
  const [selection, setSelection] = useState<AdminSelection | null>(null);
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<GeoFeature | null>(null);
  const [countries, setCountries] = useState<GeoCollection | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(false);
  const [navOpen, setNavOpen] = useState(true);
  const [infoOpen, setInfoOpen] = useState(true);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    loadBoundaries(current).then((result) => { if (!cancelled) setLoaded((old) => ({ ...old, [current]: result })); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load boundaries. Check your connection and retry.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [current]);

  useEffect(() => {
    if (mode !== 'world' || countries) return;
    loadCountries().then(setCountries).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Country outlines are unavailable.'));
  }, [mode, countries]);

  const allFeatures = useMemo(() => Object.values(loaded).flatMap((data) => data?.collection.features ?? []), [loaded]);
  const results = useMemo(() => {
    const text = query.trim().toLocaleLowerCase();
    if (!text) return [];
    return allFeatures.filter((feature) => {
      const name = getName(feature).toLocaleLowerCase();
      const local = (getLocalName(feature) ?? '').toLocaleLowerCase();
      return name.includes(text) || local.includes(text);
    }).slice(0, 10);
  }, [allFeatures, query]);

  const visibleData = useMemo(() => {
    const data = loaded[current]?.collection;
    if (!data) return null;
    if (!selection || selection.level !== current - 1) return data;
    return filterChildren(data, selection.feature);
  }, [current, loaded, selection]);

  const selectFeature = useCallback((feature: GeoFeature) => {
    const level = current;
    const name = getName(feature);
    const selectionData: AdminSelection = { feature, level, name, localName: getLocalName(feature), parentName: getParentName(feature) };
    setSelection(selectionData); setHover(null);
    if (level < 3) setCurrent((level + 1) as AdminLevel);
  }, [current]);
  const selectCountry = useCallback((name: string, coordinates: [number, number]) => {
    setSelection({ feature: { type: 'Feature', properties: { shapeName: name }, geometry: { type: 'Point', coordinates } }, level: 1, name });
  }, []);
  const changeMode = useCallback((next: ExplorerMode) => {
    setMode(next);
    if (next === 'bangladesh') {
      setCurrent(1); setSelection(null);
      map?.flyTo({ center: [90.35, 23.8], zoom: 6.3, duration: 1400 });
    } else setSelection(null);
  }, [map]);
  const chooseResult = (feature: GeoFeature) => {
    const levelRaw = feature.properties?.shapeType ?? feature.properties?.level;
    const byName = allFeatures.findIndex((f) => f === feature);
    const level = Number(levelRaw) || (loaded[3]?.collection.features.includes(feature) ? 3 : loaded[2]?.collection.features.includes(feature) ? 2 : 1);
    const safeLevel = Math.min(3, Math.max(1, level)) as AdminLevel;
    setCurrent(safeLevel); setSelection({ feature, level: safeLevel, name: getName(feature), localName: getLocalName(feature), parentName: getParentName(feature) });
    const center = centerOf(feature);
    map?.flyTo({ center, zoom: safeLevel === 3 ? 10 : safeLevel === 2 ? 8 : 6.5, duration: 1000 });
    setQuery(''); searchRef.current?.blur();
    void byName;
  };

  const active = selection;
  const properties = active?.feature.properties ?? {};
  const subCount = active && loaded[(active.level + 1) as AdminLevel]?.collection.features
    ? filterChildren(loaded[(active.level + 1) as AdminLevel]!.collection, active.feature).features.length : undefined;

  return <main className={`app-shell ${dark ? 'theme-dark' : ''}`}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Compass size={20} /></div><div><div className="brand-name">ATLAS<span>.</span></div><div className="brand-tag">GEOSPATIAL EXPLORER</div></div></div>
      <div className="mode-switch" aria-label="Explore mode">
        <button className={mode === 'bangladesh' ? 'mode-active' : ''} onClick={() => changeMode('bangladesh')}><MapIcon size={15} /> Bangladesh</button>
        <button className={mode === 'world' ? 'mode-active' : ''} onClick={() => changeMode('world')}><Globe2 size={15} /> World globe</button>
      </div>
      <div className="header-actions"><span className="live-pill"><span /> LIVE DATA</span><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button></div>
    </header>

    <section className="workspace">
      {mode === 'bangladesh' ? <BangladeshMap data={visibleData} selected={active?.level === current ? active.feature : null} onSelect={selectFeature} onHover={setHover} onMapReady={setMap} /> : <WorldGlobe countries={countries} onCountry={selectCountry} />}
      <div className="map-topline"><div className="location-chip"><MapPinned size={15} /><span>{mode === 'bangladesh' ? 'BANGLADESH' : 'WORLD VIEW'}</span><ChevronRight size={13} /><span className="muted">{mode === 'bangladesh' ? (active?.name ?? 'Administrative boundaries') : 'Earth · 3D'}</span></div><button className="map-tool" onClick={() => { if (mode === 'bangladesh') map?.flyTo({ center: [90.35, 23.8], zoom: 6.3, duration: 900 }); }} title="Return to Bangladesh"><LocateFixed size={16} /></button></div>
      <div className="search-wrap"><div className="searchbox"><Search size={18} /><input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search areas, districts, upazilas…" aria-label="Search geographic areas" />{query && <button className="clear-search" onClick={() => setQuery('')}><X size={15} /></button>}<kbd>⌘ K</kbd></div>
        {query && <div className="search-results">{results.length ? results.map((feature, i) => <button key={`${getName(feature)}-${i}`} onClick={() => chooseResult(feature)}><span className="result-icon"><MapPinned size={15} /></span><span><b>{getName(feature)}</b><small>{getParentName(feature) ?? 'Bangladesh'} · Administrative boundary</small></span><ChevronRight size={15} /></button>) : <div className="search-empty">{loading ? 'Loading searchable boundaries…' : 'No matches in currently loaded datasets. Open a level in the explorer to search it.'}</div>}</div>}
      </div>

      {navOpen && <aside className="left-panel glass-panel"><div className="panel-heading"><div><span className="eyebrow">GEOGRAPHIC INDEX</span><h2>Explore Bangladesh</h2></div><button className="quiet-icon" onClick={() => setNavOpen(false)} aria-label="Collapse navigation"><PanelLeftClose size={17} /></button></div>
        <div className="breadcrumb"><button onClick={() => { setCurrent(1); setSelection(null); }}>Bangladesh</button>{active && <><ChevronRight size={13} /><button onClick={() => { setCurrent(active.level); }}>{active.name}</button></>}</div>
        <div className="level-title"><span>ADMINISTRATIVE LEVELS</span><button className="filter-trigger"><Layers3 size={14} /> Layers</button></div>
        <div className="level-list">{([1, 2, 3] as AdminLevel[]).map((level) => <button key={level} className={`level-row ${current === level ? 'level-current' : ''}`} onClick={() => { setCurrent(level); if (level === 1) setSelection(null); }}><span className={`level-dot dot-${level}`}>{level}</span><span><b>{levelLabel[level]}</b><small>{level === 1 ? '8 divisions' : level === 2 ? '64 districts' : 'Dataset-defined units'}</small></span><span className="row-count">{loaded[level]?.collection.features.length ?? '—'}</span><ChevronRight size={15} /></button>)}</div>
        <div className="divider" />
        <div className="list-heading"><span>{current === 1 ? 'DIVISIONS' : current === 2 ? 'DISTRICTS' : 'UPAZILAS / ADM3'}</span><span>{visibleData?.features.length ?? '…'}</span></div>
        {loading && <div className="loading-inline"><Activity size={15} className="spin" /> Loading boundary data</div>}
        {error && <div className="error-box"><span>{error}</span><button onClick={() => { setLoaded((old) => ({ ...old, [current]: undefined })); setError(''); }}>Retry</button></div>}
        {!loading && visibleData && <div className="area-list">{visibleData.features.slice(0, 160).map((feature, i) => <button key={String(feature.properties?.shapeID ?? `${getName(feature)}-${i}`)} className={`area-row ${active?.name === getName(feature) ? 'area-selected' : ''}`} onClick={() => selectFeature(feature)}><span className="area-color" style={{ '--area-hue': `${(i * 43 + 148) % 360}` } as React.CSSProperties} /><span>{getName(feature)}</span>{getLocalName(feature) && <small>{getLocalName(feature)}</small>}<ChevronRight size={14} /></button>)}</div>}
        <div className="panel-foot"><span className="data-dot" /> Dataset coverage depends on published ADM level</div>
      </aside>}
      {!navOpen && <button className="reopen-nav glass-panel" onClick={() => setNavOpen(true)} aria-label="Open navigation"><PanelLeftOpen size={18} /></button>}

      {infoOpen && <aside className="right-panel glass-panel"><div className="info-head"><div><span className="eyebrow">FEATURE INSPECTOR</span><button className="quiet-icon" onClick={() => setInfoOpen(false)} aria-label="Close information"><X size={17} /></button></div><div className="feature-symbol"><Compass size={22} /></div><h2>{active?.name ?? (hover ? getName(hover) : 'Explore the map')}</h2><div className="name-local">{active?.localName ?? (hover ? getLocalName(hover) : 'Select a boundary to inspect details')}</div><span className="type-badge">{active ? (mode === 'world' ? 'COUNTRY' : levelLabel[active.level].toUpperCase()) : 'GEOGRAPHIC FEATURE'}</span></div>
        <div className="info-content">{active ? <><div className="info-row"><span>Administrative parent</span><b>{active.parentName ?? 'Not provided by source'}</b></div><div className="info-row"><span>Coordinates</span><b>{centerOf(active.feature).map((v) => v.toFixed(4)).join('°, ')}°</b></div><div className="info-row"><span>Area</span><b>{formatArea(active.feature) ?? 'Not available'}</b></div><div className="info-row"><span>Population</span><b>{properties.population ? String(properties.population) : 'Not available'}</b></div><div className="info-row"><span>Subordinate units</span><b>{subCount ?? 'Not provided'}</b></div><div className="info-row"><span>Source year</span><b>{String(properties.boundaryYearRepresented ?? loaded[active.level]?.metadata.year ?? 'See dataset metadata')}</b></div></> : <div className="empty-inspector"><div className="empty-globe"><Globe2 size={25} /></div><b>Geography, at a glance.</b><p>Choose an administrative area or search by name to view boundary details, coordinates and available source attributes.</p></div>}
          {hover && !active && <div className="hover-card"><span>POINTER</span><b>{getName(hover)}</b></div>}
        </div>
        <div className="source-card"><div className="source-title"><span className="source-mark">gB</span><span>BOUNDARY SOURCE</span><ArrowDown size={13} /></div><b>geoBoundaries · gbOpen</b><p>Open administrative boundaries. Attributes and completeness vary by level.</p><a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">View source & licensing <ChevronRight size={12} /></a></div>
      </aside>}
      {!infoOpen && <button className="reopen-info glass-panel" onClick={() => setInfoOpen(true)}>Details <ChevronDown size={15} /></button>}
      <footer className="map-footer"><span><span className="legend-line" /> ADMIN BOUNDARY</span><span>© OpenStreetMap contributors · geoBoundaries</span>{loading && <span className="footer-loading"><Activity size={12} className="spin" /> FETCHING</span>}</footer>
    </section>
  </main>;
}
