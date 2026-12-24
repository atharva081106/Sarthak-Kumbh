'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bus, Compass, MapPin, PhoneCall, Search, X } from 'lucide-react';
import { fetchWithOfflineFallback } from '@/lib/api';

interface QuickDest {
  slug: string;
  name_en: string;
  category: string;
  zone: string;
}

interface QuickRoute {
  route_code: string;
  name_en: string;
  origin_name: string;
  destination_name: string;
}

const STATIC_ACTIONS = [
  { label: 'Panchavati, Ramkund & Trimbakeshwar Guides', href: '/guides', tag: 'Guides' },
  { label: 'Amrit Snan 2027 Schedule & Dates', href: '/snan-schedule', tag: 'Schedule' },
  { label: 'Explore Geospatial Map & Nearest Help', href: '/explore', tag: 'Map' },
  { label: 'Citilinc & MSRTC Shuttle Routes', href: '/transport', tag: 'Transit' },
  { label: 'Emergency 112 / 108 & Lost & Found', href: '/services', tag: 'Safety' },
  { label: 'Multilingual Pilgrim Assistant', href: '/assistant', tag: 'AI Guide' },
  { label: 'My Account, Saved Places & 2FA', href: '/account', tag: 'Account' },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [destinations, setDestinations] = useState<QuickDest[]>([]);
  const [routes, setRoutes] = useState<QuickRoute[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    Promise.all([
      fetchWithOfflineFallback<{ items: QuickDest[] }>('/destinations', 'destinations', { items: [] }),
      fetchWithOfflineFallback<{ items: QuickRoute[] }>('/routes', 'routes', { items: [] }),
    ]).then(([dRes, rRes]) => {
      setDestinations(dRes.data.items || []);
      setRoutes(rRes.data.items || []);
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const filteredActions = useMemo(
    () => STATIC_ACTIONS.filter((a) => !q || a.label.toLowerCase().includes(q) || a.tag.toLowerCase().includes(q)),
    [q],
  );

  const filteredDests = useMemo(
    () =>
      destinations
        .filter((d) => !q || d.name_en.toLowerCase().includes(q) || d.zone.toLowerCase().includes(q) || d.category.toLowerCase().includes(q))
        .slice(0, 5),
    [destinations, q],
  );

  const filteredRoutes = useMemo(
    () =>
      routes
        .filter(
          (r) =>
            !q ||
            r.route_code.toLowerCase().includes(q) ||
            r.name_en.toLowerCase().includes(q) ||
            r.origin_name.toLowerCase().includes(q) ||
            r.destination_name.toLowerCase().includes(q),
        )
        .slice(0, 4),
    [routes, q],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141210]/60 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF8F3] border border-[rgba(20,18,16,0.16)] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[rgba(20,18,16,0.10)] bg-white">
          <Search className="w-4 h-4 text-[#D94F21] shrink-0" strokeWidth={1.75} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ghats, temples, routes, or pages"
            className="w-full bg-transparent text-sm text-[#141210] placeholder:text-[#7C766E] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 rounded-md text-[#7C766E] hover:text-[#141210] hover:bg-[#F2EDE3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {filteredDests.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-xs font-medium text-[#7C766E]">
                Sacred sites &amp; ghats
              </div>
              {filteredDests.map((d) => (
                <button
                  key={d.slug}
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(`/destinations/${d.slug}`);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left hover:bg-[#F2EDE3] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm text-[#141210]">
                    <MapPin className="w-3.5 h-3.5 text-[#D94F21]" />
                    <span>{d.name_en}</span>
                  </span>
                  <span className="text-xs text-[#7C766E] capitalize">{d.zone}</span>
                </button>
              ))}
            </div>
          )}

          {filteredRoutes.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-xs font-medium text-[#7C766E]">
                Shuttle &amp; bus routes
              </div>
              {filteredRoutes.map((r) => (
                <button
                  key={r.route_code}
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push('/transport');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left hover:bg-[#F2EDE3] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm text-[#141210]">
                    <Bus className="w-3.5 h-3.5 text-[#D94F21]" />
                    <span className="font-medium tabular">{r.route_code}</span>
                    <span className="text-[#524E48] truncate max-w-[260px]">{r.origin_name} → {r.destination_name}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7C766E]" />
                </button>
              ))}
            </div>
          )}

          {filteredActions.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 text-xs font-medium text-[#7C766E]">
                Quick navigation
              </div>
              {filteredActions.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  onClick={onClose}
                  className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F2EDE3] transition-colors"
                >
                  <span className="flex items-center gap-2.5 text-sm text-[#141210]">
                    <Compass className="w-3.5 h-3.5 text-[#524E48]" />
                    <span>{a.label}</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-[rgba(20,18,16,0.10)] text-[#524E48]">
                    {a.tag}
                  </span>
                </Link>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[rgba(20,18,16,0.08)] flex items-center justify-between px-2 text-xs text-[#7C766E]">
            <span className="flex items-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5 text-[#D94F21]" />
              Emergency: <a href="tel:112" className="font-medium text-[#141210] underline">112</a> · Ambulance: <a href="tel:108" className="font-medium text-[#141210] underline">108</a>
            </span>
            <span className="hidden sm:inline">Esc to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
