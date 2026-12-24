'use client';

import { useEffect, useState } from 'react';
import { Accessibility, Bus, Clock, Radio } from 'lucide-react';
import { useLocale } from '@/components/Shell';
import { fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface RouteItem {
  id: string;
  route_code: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  route_type: string;
  origin_name: string;
  destination_name: string;
  first_service: string;
  last_service: string;
  frequency_mins?: number;
  fare_inr: number;
  is_accessible: boolean;
  source_name: string;
}

interface LiveVehicle {
  vehicle_id: string;
  registration_number: string;
  route_code: string;
  recorded_at: string;
  is_stale: boolean;
}

interface RoadEvent {
  id: string;
  title: string;
  category: string;
  severity: string;
  source_classification: string;
  description: string;
  assigned_agency?: string;
}

export default function TransportPage() {
  const { locale, t } = useLocale();
  const [routes, setRoutes] = useState<RouteItem[]>([]);
  const [live, setLive] = useState<LiveVehicle[]>([]);
  const [roadEvents, setRoadEvents] = useState<RoadEvent[]>([]);

  useEffect(() => {
    async function load() {
      const [rRes, lRes, eRes] = await Promise.all([
        fetchWithOfflineFallback<{ items: RouteItem[] }>('/routes', 'routes', { items: [] }),
        fetchWithOfflineFallback<{ items: LiveVehicle[] }>('/vehicles/live', 'live_vehicles', { items: [] }),
        fetchWithOfflineFallback<{ items: RoadEvent[] }>('/road-events', 'road_events', { items: [] }),
      ]);
      setRoutes(rRes.data.items);
      setLive(lRes.data.items);
      setRoadEvents(eRes.data.items);
    }
    load();
  }, []);

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 space-y-8">
      <div className="border-b border-[rgba(20,18,16,0.10)] pb-4 space-y-1">
        <p className="text-xs font-medium text-[#D94F21]">Transit &amp; Diversions</p>
        <h1 className="font-editorial text-2xl sm:text-3xl text-[#141210]">
          {t.transportTitle}
        </h1>
        <p className="text-sm text-[#524E48]">
          Published NMPML schedules and fares. Live positions are marked stale after 90 seconds without a GPS update.
        </p>
      </div>

      {/* Live Fleet Status */}
      <section className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium text-[#141210]">
          <Radio className="w-4 h-4 text-[#D94F21]" strokeWidth={1.5} />
          Live participating vehicles ({live.length})
        </div>
        {live.length === 0 ? (
          <p className="text-xs text-[#524E48]">
            No live operator GPS feeds active right now. Showing published static schedules below.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            {live.map((v) => (
              <div key={v.vehicle_id} className="p-3 rounded-lg border border-[rgba(20,18,16,0.10)] bg-[#FAF8F3]">
                <div className="font-medium text-[#141210]">
                  {v.registration_number} ({v.route_code})
                </div>
                <div className={v.is_stale ? 'text-[#9A5B13]' : 'text-[#1E6B52]'}>
                  {v.is_stale ? 'Stale position (>90s)' : 'Fresh GPS'}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Road Events & Diversions */}
      <section className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-3">
        <div className="text-sm font-medium text-[#141210]">
          Road closures, diversions, and traffic advisories ({roadEvents.length})
        </div>
        {roadEvents.length === 0 ? (
          <p className="text-xs text-[#524E48]">
            No active road closures or traffic diversions reported.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 text-xs">
            {roadEvents.map((ev) => (
              <div key={ev.id} className="p-3.5 rounded-lg border border-[rgba(20,18,16,0.10)] bg-[#FAF8F3] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#141210]">{ev.title}</span>
                  <span className="px-2 py-0.5 rounded bg-[#F3EAD8] text-[#D94F21] capitalize">
                    {ev.source_classification.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-[#4A453E]">{ev.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Static Route Directory */}
      <section className="grid gap-4 md:grid-cols-3">
        {routes.map((r) => (
          <article key={r.id} className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-3 hover-lift">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded bg-[#F2EDE3] text-[#141210]">
                <Bus className="w-3.5 h-3.5 text-[#D94F21]" strokeWidth={1.5} />
                {r.route_code}
              </span>
              {r.is_accessible && (
                <span className="inline-flex items-center gap-1 text-xs text-[#1E6B52]">
                  <Accessibility className="w-3.5 h-3.5" strokeWidth={1.5} /> Accessible
                </span>
              )}
            </div>

            <h2 className="font-editorial text-lg text-[#0F0E0D]">
              {pickLocalized(locale, r.name_en, r.name_hi, r.name_mr)}
            </h2>

            {/* Vertical Route-Stop Timeline */}
            <div className="relative pl-4 space-y-2.5 text-sm text-[#4A453E] border-l-2 border-dashed border-[#D94F21]/50 ml-1.5">
              <div className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#141210] border-2 border-[#FFFDF8]" />
                <div className="text-[11px] text-[#7C766E]">Origin</div>
                <div className="font-medium text-[#141210]">{r.origin_name}</div>
              </div>
              <div className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#D94F21] border-2 border-[#FFFDF8]" />
                <div className="text-[11px] text-[#7C766E]">Destination</div>
                <div className="font-medium text-[#141210]">{r.destination_name}</div>
              </div>
            </div>

            <div className="pt-3 border-t border-[rgba(15,14,13,0.08)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A453E] tabular">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                {r.first_service.slice(0, 5)} – {r.last_service.slice(0, 5)}
                {r.frequency_mins ? ` · Every ${r.frequency_mins}m` : ''}
              </span>
              <span className="font-medium text-[#0F0E0D]">
                {r.fare_inr > 0 ? `Fare ₹${r.fare_inr}` : 'Confirm fare on board'}
              </span>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
