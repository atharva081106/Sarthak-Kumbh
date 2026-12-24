'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, Printer, Volume2, VolumeX } from 'lucide-react';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';
import { useLocale } from '@/components/Shell';
import { authFetch, fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface Destination {
  id: string;
  slug: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  category: string;
  zone: string;
  description_en: string;
  description_hi?: string;
  description_mr?: string;
  timings_json?: { open?: string; close?: string };
}

const DESTINATION_PHOTOS: Record<string, string> = {
  'ramkund-panchavati': '/images/goda-ghat-nashik.jpg',
  'kalaram-temple-panchavati': '/images/kalaram-temple-hd.jpg',
  'trimbakeshwar-jyotirlinga': '/images/trimbakeshwar-hd.jpg',
  'kushavarta-kund-trimbakeshwar': '/images/kushavarta-kund.jpg',
  'sita-gufa-panchavati': '/images/sita-gufa-panchavati.jpg',
  'muktidham-nashik-road': '/images/muktidham-nashik.jpg',
  'tapovan-nashik': '/images/tapovan-laxman-panchavati.jpg',
  'ganga-godavari-ramkund': '/images/ganga-godavari-nashik.jpg',
  'kapaleshwar-temple-panchavati': '/images/godavari-river-nashik.jpg',
  'sundarnarayan-temple-nashik': '/images/sundarnarayan-panchavati.jpg',
};

export default function DestinationsDirectoryPage() {
  const { locale, t } = useLocale();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchWithOfflineFallback<{ items: Destination[] }>(
      '/destinations',
      'destinations',
      { items: [] },
    ).then((res) => setDestinations(res.data.items));
  }, []);

  function toggleAudioGuide(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === 'hi' ? 'hi-IN' : locale === 'mr' ? 'mr-IN' : 'en-IN';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  async function savePlace(destinationId: string) {
    const res = await authFetch('/me/saved-places', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destinationId }),
    });
    setSaveMsg(res.ok ? 'Saved to My Account.' : 'Sign in via My Account to save places.');
  }

  const filtered = destinations.filter((d) => {
    const matchesCat = category === 'all' || d.category === category;
    const text = `${d.name_en} ${d.name_hi ?? ''} ${d.name_mr ?? ''} ${d.zone}`.toLowerCase();
    return matchesCat && (!query.trim() || text.includes(query.trim().toLowerCase()));
  });

  return (
    <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[rgba(20,18,16,0.10)] pb-5">
        <div>
          <p className="text-xs font-medium text-[#D94F21]">Sampoorna Kumbh Darshan</p>
          <h1 className="font-editorial text-3xl text-[#141210] mt-1">
            Sacred ghats, temples, and heritage sites
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="px-3.5 py-2 bg-white border border-[rgba(20,18,16,0.12)] rounded-lg text-sm text-[#141210] w-48"
          />
          <div className="flex items-center gap-1 bg-[#F2EDE3] p-1 rounded-lg">
            {['all', 'ghat', 'temple', 'kund', 'heritage'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs capitalize transition-colors ${
                  category === cat
                    ? 'bg-[#141210] text-white font-medium'
                    : 'text-[#524E48] hover:text-[#141210]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {saveMsg && <p className="text-xs font-medium text-[#D94F21]">{saveMsg}</p>}

      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((d) => (
          <SpotlightCard
            key={d.id}
            theme="light"
            spotlightColor="rgba(217, 79, 33, 0.14)"
            className="group rounded-xl overflow-hidden hover-lift flex flex-col"
          >
            <div className="aspect-[16/10] w-full bg-[#141210] overflow-hidden">
              <img
                src={DESTINATION_PHOTOS[d.slug] || '/images/goda-ghat-nashik.jpg'}
                alt={pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#7C766E]">
                  <span className="capitalize text-[#D94F21] font-medium">
                    {d.category} · {d.zone}
                  </span>
                  <span className="tabular">
                    {d.timings_json?.open
                      ? `${d.timings_json.open} – ${d.timings_json.close}`
                      : 'Open daily'}
                  </span>
                </div>
                <h2 className="font-editorial text-xl text-[#141210]">
                  <Link href={`/destinations/${d.slug}`} className="hover:text-[#D94F21]">
                    {pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}
                  </Link>
                </h2>
                <p className="text-sm text-[#524E48] line-clamp-2 leading-relaxed">
                  {pickLocalized(locale, d.description_en, d.description_hi, d.description_mr)}
                </p>
              </div>

              <div className="pt-3 border-t border-[rgba(20,18,16,0.08)] flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() =>
                    toggleAudioGuide(
                      `${pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}. ${pickLocalized(locale, d.description_en, d.description_hi, d.description_mr)}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-[#524E48] hover:text-[#141210]"
                >
                  {speaking ? <VolumeX className="w-3.5 h-3.5 text-[#D94F21]" /> : <Volume2 className="w-3.5 h-3.5 text-[#D94F21]" />}
                  {speaking ? t.stopAudio : t.listenGuide}
                </button>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => window.print()} aria-label={`Print ${d.name_en}`} className="text-[#524E48] hover:text-[#141210]">
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => savePlace(d.id)} className="inline-flex items-center gap-1 text-[#141210] hover:text-[#D94F21] font-medium">
                    <Bookmark className="w-3.5 h-3.5 text-[#D94F21]" />
                    {t.savePlace}
                  </button>
                </div>
              </div>
            </div>
          </SpotlightCard>
        ))}
      </div>
    </div>
  );
}
