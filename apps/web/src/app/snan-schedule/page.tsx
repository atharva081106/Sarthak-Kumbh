'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { useLocale } from '@/components/Shell';
import { fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface Announcement {
  id: string;
  title_en: string;
  title_hi?: string;
  title_mr?: string;
  body_en: string;
  body_hi?: string;
  body_mr?: string;
  severity: 'info' | 'advisory' | 'urgent';
  source_authority: string;
}

export default function SnanSchedulePage() {
  const { locale, t } = useLocale();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [weather, setWeather] = useState<{ temperatureC: number | null; windKmh: number | null } | null>(null);

  useEffect(() => {
    Promise.all([
      fetchWithOfflineFallback<{ items: Announcement[] }>('/announcements', 'announcements', { items: [] }),
      fetchWithOfflineFallback<{ temperatureC: number | null; windKmh: number | null }>('/weather', 'weather', { temperatureC: null, windKmh: null }),
    ]).then(([aRes, wRes]) => {
      setAnnouncements(aRes.data.items);
      setWeather(wRes.data);
    });
  }, []);

  const amritSnanDates = [
    { date: '2 Aug 2027', event: 'First Amrit Snan (Ashadh Somvati Amavasya)', site: 'Ramkund & Kushavarta Kund' },
    { date: '31 Aug 2027', event: 'Second Amrit Snan (Shravan Amavasya)', site: 'Ramkund & Kushavarta Kund' },
    { date: '11 Sep 2027', event: 'Third Amrit Snan (Vaishnava Akharas)', site: 'Ramkund, Panchavati' },
    { date: '12 Sep 2027', event: 'Third Amrit Snan (Shaiva Akharas)', site: 'Kushavarta Kund, Trimbakeshwar' },
  ];

  const daysToFirstSnan = Math.max(
    0,
    Math.ceil((new Date('2027-08-02T00:00:00+05:30').getTime() - Date.now()) / 86400000),
  );

  return (
    <div className="w-full">
      <section className="w-full bg-[#141210] text-[#FAF8F3] py-16">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-wide text-[#FF9F43]">
                Simhastha 2026 – 2028 · Current phase: Pravesh
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl text-[#FAF8F3]">
                {t.amritSnanTitle}
              </h1>
            </div>
            <div className="text-left sm:text-right space-y-2">
              <div className="text-2xl sm:text-3xl font-editorial text-[#FF9F43] tabular">
                {daysToFirstSnan} days
              </div>
              <div className="text-xs text-[#E5DFD3]/75 mt-0.5">
                until First Amrit Snan · Confirm final dates with NTKMA
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-[#FAF8F3] transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save Snan Pass
              </button>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {amritSnanDates.map((row, i) => (
              <div key={row.date} className="p-6 rounded-xl bg-white/[0.04] border border-white/10 space-y-3">
                <div className="text-xs tabular text-[#E5DFD3]/60">0{i + 1}</div>
                <div className="font-editorial text-xl text-[#FF9F43] tabular">{row.date}</div>
                <div className="text-sm font-medium text-[#FAF8F3]">{row.event}</div>
                <div className="text-xs text-[#E5DFD3]/75">{row.site}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-[1320px] mx-auto px-6 lg:px-10 py-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(20,18,16,0.10)] pb-3">
          <h2 className="font-editorial text-2xl text-[#141210]">Official advisories</h2>
          {weather && weather.temperatureC !== null && (
            <span className="text-xs text-[#524E48] tabular">
              Nashik Weather: {weather.temperatureC}°C · Wind {weather.windKmh} km/h
            </span>
          )}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {announcements.map((a) => (
            <article key={a.id} className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#D94F21] font-medium">
                <span>{a.severity === 'urgent' ? 'Urgent' : 'Advisory'}</span>
                <span className="text-[#7C766E] font-normal">· {a.source_authority}</span>
              </div>
              <h3 className="text-sm font-medium text-[#141210]">
                {pickLocalized(locale, a.title_en, a.title_hi, a.title_mr)}
              </h3>
              <p className="text-xs text-[#524E48] leading-relaxed">
                {pickLocalized(locale, a.body_en, a.body_hi, a.body_mr)}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
