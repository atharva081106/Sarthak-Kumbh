'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Printer, Volume2, VolumeX } from 'lucide-react';
import { useLocale } from '@/components/Shell';
import { authFetch, fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface DestinationDetail {
  id: string;
  slug: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  category: string;
  zone: string;
  address: string;
  lat: number;
  lng: number;
  description_en: string;
  description_hi?: string;
  description_mr?: string;
  etiquette_en?: string;
  operational_status: string;
  source_name: string;
  last_verified_at: string;
  timings_json?: { open?: string; close?: string; note?: string };
  accessibility_json?: { wheelchair?: boolean; drinkingWater?: boolean; medicalPost?: boolean };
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

export default function DestinationDetailPage() {
  const params = useParams<{ slug: string }>();
  const { locale, t } = useLocale();
  const [item, setItem] = useState<DestinationDetail | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    fetchWithOfflineFallback<DestinationDetail | null>(
      `/destinations/${params.slug}`,
      `dest_${params.slug}`,
      null,
    ).then((res) => setItem(res.data));
  }, [params?.slug]);

  function toggleAudio() {
    if (!item || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = `${pickLocalized(locale, item.name_en, item.name_hi, item.name_mr)}. ${pickLocalized(locale, item.description_en, item.description_hi, item.description_mr)}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === 'hi' ? 'hi-IN' : locale === 'mr' ? 'mr-IN' : 'en-IN';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  async function savePlace() {
    if (!item) return;
    const res = await authFetch('/me/saved-places', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destinationId: item.id }),
    });
    setSaveMsg(res.ok ? 'Saved to My Account.' : 'Sign in via My Account to save places.');
  }

  if (!item) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16 text-sm text-[#524E48]">
        Loading destination details...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <Link href="/destinations" className="inline-flex items-center gap-1.5 text-xs text-[#524E48] hover:text-[#141210]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to sacred sites
      </Link>

      <article className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl overflow-hidden">
        <div className="h-56 sm:h-72 w-full bg-[#141210] overflow-hidden">
          <img
            src={DESTINATION_PHOTOS[item.slug] || '/images/goda-ghat-nashik.jpg'}
            alt={pickLocalized(locale, item.name_en, item.name_hi, item.name_mr)}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="capitalize font-medium text-[#D94F21]">
            {item.category} · {item.zone}
          </span>
          <span className="text-[#524E48]">{t.sourceLabel}: {item.source_name}</span>
        </div>

        <h1 className="font-editorial text-3xl sm:text-4xl text-[#141210]">
          {pickLocalized(locale, item.name_en, item.name_hi, item.name_mr)}
        </h1>

        <p className="text-base text-[#524E48] leading-relaxed">
          {pickLocalized(locale, item.description_en, item.description_hi, item.description_mr)}
        </p>

        {item.etiquette_en && (
          <p className="text-sm text-[#141210] border-l-2 border-[#D94F21] pl-4 py-1">
            {item.etiquette_en}
          </p>
        )}

        <dl className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[rgba(20,18,16,0.08)] text-xs">
          <div>
            <dt className="text-[#7C766E]">Timings</dt>
            <dd className="text-[#141210] tabular mt-1">
              {item.timings_json?.open ? `${item.timings_json.open} – ${item.timings_json.close}` : 'Open daily'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7C766E]">Accessibility</dt>
            <dd className="text-[#141210] mt-1">
              {[
                item.accessibility_json?.wheelchair ? 'Wheelchair' : null,
                item.accessibility_json?.drinkingWater ? 'Drinking water' : null,
                item.accessibility_json?.medicalPost ? 'Medical post' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Confirm locally'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7C766E]">Address</dt>
            <dd className="text-[#141210] mt-1">{item.address}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={toggleAudio}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[rgba(20,18,16,0.14)] rounded-lg text-xs"
          >
            {speaking ? <VolumeX className="w-3.5 h-3.5 text-[#D94F21]" /> : <Volume2 className="w-3.5 h-3.5 text-[#D94F21]" />}
            {speaking ? t.stopAudio : t.listenGuide}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[rgba(20,18,16,0.14)] rounded-lg text-xs"
          >
            <Printer className="w-3.5 h-3.5" /> {t.printCard}
          </button>
          <button
            type="button"
            onClick={savePlace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D94F21] text-white rounded-lg text-xs font-medium"
          >
            <Bookmark className="w-3.5 h-3.5" /> {t.savePlace}
          </button>
        </div>
        {saveMsg && <p className="text-xs text-[#D94F21]">{saveMsg}</p>}
        </div>
      </article>
    </div>
  );
}
