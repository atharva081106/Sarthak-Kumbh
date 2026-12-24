'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Layers, MapPin } from 'lucide-react';
import { useLocale } from '@/components/Shell';
import { API_BASE, fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface MapItem {
  id: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  category?: string;
  lat: number;
  lng: number;
  zone?: string;
}

interface NearbyItem {
  kind: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  sub_type: string;
  address: string;
  distance_m: number;
  walk_mins: number;
}

const OFFLINE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#F3EAD8' },
    },
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export default function ExploreMapPage() {
  const { locale, t } = useLocale();
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapInstance = useRef<maplibregl.Map | null>(null);
  const [destinations, setDestinations] = useState<MapItem[]>([]);
  const [stops, setStops] = useState<MapItem[]>([]);
  const [parking, setParking] = useState<MapItem[]>([]);
  const [emergency, setEmergency] = useState<MapItem[]>([]);
  const [roadEvents, setRoadEvents] = useState<{ id: string; title: string; lat: number; lng: number }[]>([]);
  const [nearby, setNearby] = useState<NearbyItem[]>([]);
  const [showStops, setShowStops] = useState(true);
  const [showEmergency, setShowEmergency] = useState(true);
  const [showParking, setShowParking] = useState(true);
  const [mapError, setMapError] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<{
    name: string;
    kind: string;
    zone?: string;
    lat: number;
    lng: number;
  } | null>(null);

  async function loadNearby(lat: number, lng: number) {
    try {
      const res = await fetch(`${API_BASE}/nearby?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const data = await res.json();
        setNearby(data.items || []);
      }
    } catch {
      // Keep existing cached nearby items
    }
  }

  function requestUserLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        loadNearby(latitude, longitude);
        mapInstance.current?.flyTo({ center: [longitude, latitude], zoom: 14 });
      },
      () => {
        loadNearby(20.0086, 73.7921);
      },
    );
  }

  useEffect(() => {
    async function load() {
      const [dRes, sRes, pRes, eRes, rRes] = await Promise.all([
        fetchWithOfflineFallback<{ items: MapItem[] }>('/destinations', 'destinations', { items: [] }),
        fetchWithOfflineFallback<{ items: MapItem[] }>('/stops', 'stops', { items: [] }),
        fetchWithOfflineFallback<{ items: MapItem[] }>('/parking', 'parking', { items: [] }),
        fetchWithOfflineFallback<{ items: MapItem[] }>('/emergency', 'emergency', { items: [] }),
        fetchWithOfflineFallback<{ items: { id: string; title: string; lat: number; lng: number }[] }>('/road-events', 'road_events', { items: [] }),
      ]);
      setDestinations(dRes.data.items);
      setStops(sRes.data.items);
      setParking(pRes.data.items);
      setEmergency(eRes.data.items);
      setRoadEvents(rRes.data.items);
      await loadNearby(20.0086, 73.7921);
    }
    load();
  }, []);

  useEffect(() => {
    if (!mapContainer.current || mapInstance.current) return;
    try {
      const protocol = new Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
      const map = new maplibregl.Map({
        container: mapContainer.current,
        style: OFFLINE_STYLE,
        center: [73.7898, 20.0059],
        zoom: 11.5,
      });
      map.on('load', () => {
        // Offline-safe Godavari River & Sacred Corridor vector overlay
        map.addSource('godavari-corridor', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: { name: 'Godavari Pilgrimage Corridor' },
            geometry: {
              type: 'LineString',
              coordinates: [
                [73.5308, 19.9322],
                [73.655, 19.972],
                [73.7921, 20.0086],
                [73.8124, 20.0029],
              ],
            },
          },
        });
        map.addLayer({
          id: 'godavari-corridor-line',
          type: 'line',
          source: 'godavari-corridor',
          paint: { 'line-color': '#D94F21', 'line-width': 3, 'line-dasharray': [2, 2] },
        });
      });
      map.addControl(new maplibregl.NavigationControl(), 'top-right');
      mapInstance.current = map;
    } catch {
      setMapError(true);
    }
    return () => {
      maplibregl.removeProtocol('pmtiles');
      mapInstance.current?.remove();
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    const markers: maplibregl.Marker[] = [];

    destinations.forEach((d) => {
      if (typeof d.lng !== 'number' || typeof d.lat !== 'number') return;
      const el = document.createElement('div');
      el.className = 'w-4 h-4 rounded-full bg-[#E85D04] border-2 border-[#FFFDF8] shadow cursor-pointer';
      const title = pickLocalized(locale, d.name_en, d.name_hi, d.name_mr);
      el.addEventListener('click', () =>
        setSelectedPlace({ name: title, kind: d.category ?? 'Sacred Site', zone: d.zone, lat: d.lat, lng: d.lng }),
      );
      const m = new maplibregl.Marker({ element: el })
        .setLngLat([d.lng, d.lat])
        .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`${title} (${d.category ?? 'site'})`))
        .addTo(map);
      markers.push(m);
    });

    if (showStops) {
      stops.forEach((s) => {
        if (typeof s.lng !== 'number' || typeof s.lat !== 'number') return;
        const el = document.createElement('div');
        el.className = 'w-3.5 h-3.5 rounded-sm bg-[#0F0E0D] border-2 border-[#FFFDF8] shadow cursor-pointer';
        const m = new maplibregl.Marker({ element: el })
          .setLngLat([s.lng, s.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 20 }).setText(
              `Bus Stop: ${pickLocalized(locale, s.name_en, s.name_hi, s.name_mr)}`,
            ),
          )
          .addTo(map);
        markers.push(m);
      });
    }

    if (showParking) {
      parking.forEach((p) => {
        if (typeof p.lng !== 'number' || typeof p.lat !== 'number') return;
        const el = document.createElement('div');
        el.className = 'w-3.5 h-3.5 rounded bg-[#B45309] border-2 border-[#FFFDF8] shadow cursor-pointer';
        const m = new maplibregl.Marker({ element: el })
          .setLngLat([p.lng, p.lat])
          .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`Parking: ${p.name_en}`))
          .addTo(map);
        markers.push(m);
      });
    }

    if (showEmergency) {
      emergency.forEach((e) => {
        if (typeof e.lng !== 'number' || typeof e.lat !== 'number') return;
        const el = document.createElement('div');
        el.className = 'w-3.5 h-3.5 rounded-full bg-[#B42318] border-2 border-[#FFFDF8] shadow cursor-pointer';
        const m = new maplibregl.Marker({ element: el })
          .setLngLat([e.lng, e.lat])
          .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`Emergency: ${e.name_en}`))
          .addTo(map);
        markers.push(m);
      });
    }

    roadEvents.forEach((ev) => {
      if (typeof ev.lng !== 'number' || typeof ev.lat !== 'number') return;
      const el = document.createElement('div');
      el.className = 'w-3.5 h-3.5 rotate-45 bg-[#7A4E0D] border-2 border-[#FFFDF8] shadow cursor-pointer';
      const m = new maplibregl.Marker({ element: el })
        .setLngLat([ev.lng, ev.lat])
        .setPopup(new maplibregl.Popup({ offset: 20 }).setText(`Road Event: ${ev.title}`))
        .addTo(map);
      markers.push(m);
    });

    return () => {
      markers.forEach((m) => m.remove());
    };
  }, [destinations, stops, parking, emergency, roadEvents, showStops, showParking, showEmergency, locale]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(20,18,16,0.10)] pb-4">
        <div>
          <p className="text-xs font-medium text-[#D94F21]">Interactive Valley Map</p>
          <h1 className="font-editorial text-2xl sm:text-3xl text-[#141210] mt-1">
            {t.navExplore}
          </h1>
          <p className="text-sm text-[#524E48] mt-1">
            Verified temples, ghats, and public transport stops with offline coordinate cache
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={requestUserLocation}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#D94F21] hover:bg-[#B83E16] text-white rounded-lg text-xs font-medium transition-colors"
          >
            <Compass className="w-4 h-4" strokeWidth={1.5} />
            {t.useMyLocation}
          </button>
          <button
            type="button"
            onClick={() => setShowStops((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border rounded-lg text-xs font-medium transition-colors ${
              showStops
                ? 'bg-[#141210] text-white border-[#141210]'
                : 'bg-[#FFFDF8] border-[rgba(15,14,13,0.14)] text-[#0F0E0D] hover:border-[#0F0E0D]'
            }`}
          >
            <Layers className="w-4 h-4 text-[#E85D04]" strokeWidth={1.5} />
            Stops ({stops.length})
          </button>
          <button
            type="button"
            onClick={() => setShowParking((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border rounded-lg text-xs font-medium transition-colors ${
              showParking
                ? 'bg-[#B45309] text-white border-[#B45309]'
                : 'bg-[#FFFDF8] border-[rgba(15,14,13,0.14)] text-[#0F0E0D] hover:border-[#0F0E0D]'
            }`}
          >
            Parking ({parking.length})
          </button>
          <button
            type="button"
            onClick={() => setShowEmergency((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 border rounded-lg text-xs font-medium transition-colors ${
              showEmergency
                ? 'bg-[#B42318] text-white border-[#B42318]'
                : 'bg-[#FFFDF8] border-[rgba(15,14,13,0.14)] text-[#0F0E0D] hover:border-[#0F0E0D]'
            }`}
          >
            Emergency ({emergency.length})
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl overflow-hidden h-[520px] relative">
          {mapError ? (
            <div className="h-full flex items-center justify-center p-6 text-sm text-[#4A453E]">
              Map renderer unavailable offline. Use the verified coordinate index beside this panel.
            </div>
          ) : (
            <div ref={mapContainer} className="w-full h-full" />
          )}
          {selectedPlace && (
            <div className="absolute top-3 left-3 z-20 max-w-xs w-full bg-[#FFFDF8]/95 backdrop-blur-sm border border-[rgba(15,14,13,0.16)] rounded-xl p-4 shadow-lg space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium capitalize text-[#D94F21]">
                    {selectedPlace.kind}{selectedPlace.zone ? ` · ${selectedPlace.zone}` : ''}
                  </div>
                  <h3 className="font-editorial text-base text-[#141210]">{selectedPlace.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlace(null)}
                  className="text-xs text-[#7C766E] hover:text-[#141210]"
                >
                  Close
                </button>
              </div>
              <div className="text-[11px] text-[#524E48] tabular">
                {selectedPlace.lat.toFixed(4)}° N, {selectedPlace.lng.toFixed(4)}° E
              </div>
              <button
                type="button"
                onClick={() => {
                  loadNearby(selectedPlace.lat, selectedPlace.lng);
                  mapInstance.current?.flyTo({ center: [selectedPlace.lng, selectedPlace.lat], zoom: 15 });
                }}
                className="w-full py-1.5 px-3 bg-[#D94F21] hover:bg-[#B83E16] text-white text-xs font-medium rounded-lg transition-colors"
              >
                Center & find nearest help
              </button>
            </div>
          )}
          <div className="absolute bottom-3 left-3 z-10 bg-[#FFFDF8]/95 border border-[rgba(15,14,13,0.14)] rounded-lg px-3 py-2 flex flex-wrap items-center gap-4 text-[11px] text-[#0F0E0D]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E85D04]" /> Temples & Ghats
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F0E0D]" /> Bus Stops
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-[#B45309]" /> Parking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B42318]" /> Emergency
            </span>
          </div>
        </div>

        <aside className="lg:col-span-4 bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-3 max-h-[520px] overflow-y-auto">
          <h2 className="text-sm font-medium text-[#0F0E0D]">
            Mapped locations ({destinations.length + (showStops ? stops.length : 0)})
          </h2>
          <ul className="divide-y divide-[rgba(15,14,13,0.08)] text-xs">
            {destinations.map((d) => (
              <li key={d.id} className="py-3 flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium text-[#0F0E0D]">
                    {pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}
                  </div>
                  <div className="text-[#7A7368] capitalize mt-0.5">
                    {d.category} · {d.zone}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => mapInstance.current?.flyTo({ center: [d.lng, d.lat], zoom: 14 })}
                  className="inline-flex items-center gap-1 text-[#E85D04] font-medium shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} /> Focus
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* PostGIS Nearest Essential Help & Walking Time */}
      <section className="bg-[#F3EAD8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-editorial text-xl text-[#0F0E0D]">{t.nearestTitle}</h2>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => loadNearby(20.0086, 73.7921)}
              className="px-3 py-1 bg-[#FFFDF8] border border-[rgba(15,14,13,0.14)] rounded-md hover:border-[#E85D04]"
            >
              From Ramkund
            </button>
            <button
              type="button"
              onClick={() => loadNearby(19.9322, 73.5308)}
              className="px-3 py-1 bg-[#FFFDF8] border border-[rgba(15,14,13,0.14)] rounded-md hover:border-[#E85D04]"
            >
              From Trimbakeshwar
            </button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {nearby.map((item, idx) => (
            <div key={`${item.kind}-${idx}`} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.10)] rounded-lg p-4 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="capitalize font-medium text-[#E85D04]">{item.kind.replace('_', ' ')}</span>
                <span className="tabular text-[#4A453E]">
                  {item.distance_m}m · ~{item.walk_mins} min walk
                </span>
              </div>
              <div className="text-sm font-medium text-[#0F0E0D]">
                {pickLocalized(locale, item.name_en, item.name_hi, item.name_mr)}
              </div>
              <div className="text-xs text-[#7A7368]">{item.address}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
