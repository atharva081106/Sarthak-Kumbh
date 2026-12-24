'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  Bus,
  Clock,
  MapPin,
  PhoneCall,
  Printer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';
import { useLocale } from '@/components/Shell';
import { fetchWithOfflineFallback } from '@/lib/api';

interface GuideDest {
  slug: string;
  name_en: string;
  zone: string;
  timings_json?: { open?: string; close?: string };
  etiquette_en?: string;
  accessibility_json?: { wheelchair?: boolean; drinkingWater?: boolean };
}

interface GuideRoute {
  route_code: string;
  name_en: string;
  origin_name: string;
  destination_name: string;
  first_service: string;
  last_service: string;
  frequency_mins?: number;
}

interface GuideStage {
  step: string;
  title: string;
  timing: string;
  detail: string;
  tip: string;
  href: string;
  cta: string;
}

const PANCHAVATI_STAGES: GuideStage[] = [
  {
    step: '01',
    title: 'Arrival & Nimani Transit Hub',
    timing: '05:30 – 21:30 · Every 20m',
    detail:
      'From Nashik Road Railway Station, board Citilinc Route 266I to Panchavati Karanja / Nimani Bus Stand (1-day Citilinc pass ₹110). Outer vehicles park at Adgaon Naka Holding Zone on Snan days.',
    tip: 'Walk 600–800m south from Nimani toward Ramkund along pedestrian-only corridors on peak Parvani days.',
    href: '/transport',
    cta: 'View Citilinc 266I route',
  },
  {
    step: '02',
    title: 'Ramkund Ghat & Shree Ganga Godavari Mandir',
    timing: 'Open 24h · Evening Aarti ~19:00',
    detail:
      'Begin with a holy dip at Ramkund on the Godavari River. Nearby sits Shree Ganga Godavari Mandir, whose inner sanctum traditionally opens once every 12 years during the Simhastha Kumbh Mela.',
    tip: 'Wheelchair access, municipal drinking water points, and medical posts are stationed along the Ramkund approach.',
    href: '/destinations/ramkund-panchavati',
    cta: 'Ramkund Ghat details',
  },
  {
    step: '03',
    title: 'Shree Kapaleshwar Mahadev Mandir',
    timing: '05:00 – 22:00 · Abhishek 05:30–12:00',
    detail:
      'Climb the historic stone steps overlooking Ramkund to visit Kapaleshwar Mandir — uniquely known among Shiva temples for having no Nandi idol in front of the sanctum.',
    tip: 'Evening aarti takes place around 19:00; step access involves stone stairs.',
    href: '/destinations/kapaleshwar-temple-panchavati',
    cta: 'Kapaleshwar Mandir details',
  },
  {
    step: '04',
    title: 'Shree Kalaram Mandir & Sita Gufa',
    timing: '05:30 – 21:30 (Sita Gufa from 06:00)',
    detail:
      'Walk east through Panchavati to the 1792 black-stone Kalaram Mandir, then step across to Sita Gufa beneath the ancient banyan grove.',
    tip: 'Sita Gufa has a narrow underground stairway; seniors or visitors with mobility needs can prioritize Kalaram courtyard darshan.',
    href: '/destinations/kalaram-temple-panchavati',
    cta: 'Kalaram Mandir details',
  },
  {
    step: '05',
    title: 'Tapovan & Kapila-Godavari Sangam',
    timing: '06:00 – 20:00 (Riverbank open 24h)',
    detail:
      'Continue east to Tapovan where the Kapila meets the Godavari. During Simhastha 2027, Tapovan serves as the Sadhugram staging ground for Akhara camps and processions.',
    tip: 'Stay within marked riverbank railings and follow police pedestrian lane signage.',
    href: '/destinations/tapovan-nashik',
    cta: 'Tapovan & Sangam details',
  },
  {
    step: '06',
    title: 'Drinking Water, Stays & Emergency Support',
    timing: '24×7 Emergency · 112 / 108',
    detail:
      'Use the Panchavati Municipal Drinking Water Point near Ramkund Approach. For urgent help, call 112, 108 Ambulance, or Panchavati Police Station (0253-2629830).',
    tip: 'Save offline coordinates on Explore Map before entering dense ghat crowds.',
    href: '/services',
    cta: 'Services & emergency directory',
  },
];

const TRIMBAKESHWAR_STAGES: GuideStage[] = [
  {
    step: '01',
    title: 'Transit from Nashik Road or CBS / Nimani',
    timing: '04:40 – 21:00 · Every 15–20m',
    detail:
      'Board Citilinc Route 245 directly from Nashik Road Railway Station to Trimbakeshwar (Jawahar Phata), or take frequent MSRTC buses from Central Bus Stand (CBS) and Nimani (~28–30 km).',
    tip: 'Private vehicles on Amrit Snan days are held at Trimbak Road Holding Zone with shuttle transfers.',
    href: '/transport',
    cta: 'View Route 245 & MSRTC',
  },
  {
    step: '02',
    title: 'Kushavarta Kund Sacred Bath',
    timing: '05:00 – 21:00',
    detail:
      'Take a ritual snan at Kushavarta Kund, the symbolic re-emergence of the Godavari River and the primary Amrit Snan site for Shaiva Akharas in Trimbakeshwar (12 Sep 2027).',
    tip: 'Avoid using soap or plastics in the kund water; located ~150m from the main Jyotirlinga temple.',
    href: '/destinations/kushavarta-kund-trimbakeshwar',
    cta: 'Kushavarta Kund details',
  },
  {
    step: '03',
    title: 'Shree Trimbakeshwar Jyotirlinga Darshan',
    timing: '05:30 – 21:00 (Sanctum break ~12:00–16:00)',
    detail:
      'Proceed to one of the twelve sacred Jyotirlingas at the foothills of Brahmagiri, renowned for its three-faced linga representing Brahma, Vishnu, and Mahesh.',
    tip: 'Traditional attire is required for inner garbhagriha darshan; cloakroom and drinking water are available via the Temple Trust.',
    href: '/destinations/trimbakeshwar-jyotirlinga',
    cta: 'Trimbakeshwar Temple details',
  },
  {
    step: '04',
    title: 'Verified Bhakt Niwas & Medical Help',
    timing: '24×7 Emergency · 112 / 108',
    detail:
      'Verify room availability directly at Shree Gajanan Maharaj Sansthan Bhakt Niwas in Trimbakeshwar. For medical emergencies, dial 108 or Nashik District Civil Hospital (0253-2576106).',
    tip: 'Expect extended queues on Shravan Mondays, Mahashivratri, and Simhastha Parvani dates.',
    href: '/services',
    cta: 'Stays & emergency contacts',
  },
];

export default function DarshanGuidesPage() {
  const { locale } = useLocale();
  const [activeGuide, setActiveGuide] = useState<'panchavati' | 'trimbakeshwar'>('panchavati');
  const [destinations, setDestinations] = useState<GuideDest[]>([]);
  const [routes, setRoutes] = useState<GuideRoute[]>([]);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchWithOfflineFallback<{ items: GuideDest[] }>('/destinations', 'destinations', { items: [] }),
      fetchWithOfflineFallback<{ items: GuideRoute[] }>('/routes', 'routes', { items: [] }),
    ]).then(([dRes, rRes]) => {
      setDestinations(dRes.data.items || []);
      setRoutes(rRes.data.items || []);
    });
  }, []);

  function toggleAudioGuide(title: string, stages: GuideStage[]) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const summary = `${title}. ${stages.map((s) => `Step ${s.step}: ${s.title}. ${s.detail}`).join(' ')}`;
    const utter = new SpeechSynthesisUtterance(summary);
    utter.lang = locale === 'hi' ? 'hi-IN' : locale === 'mr' ? 'mr-IN' : 'en-IN';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  const isPanchavati = activeGuide === 'panchavati';
  const currentStages = isPanchavati ? PANCHAVATI_STAGES : TRIMBAKESHWAR_STAGES;
  const heroPhoto = isPanchavati ? '/images/goda-ghat-nashik.jpg' : '/images/trimbakeshwar-hd.jpg';
  const guideTitle = isPanchavati
    ? 'Panchavati & Ramkund Darshan Guide'
    : 'Shree Trimbakeshwar Jyotirlinga Guide';
  const guideSubtitle = isPanchavati
    ? 'Complete walking & transit itinerary from Nimani through Ramkund, Kapaleshwar, Kalaram Mandir, Sita Gufa, and Tapovan.'
    : 'Complete pilgrimage itinerary from Nashik Road / CBS through Kushavarta Kund, Trimbakeshwar Jyotirlinga, and Brahmagiri foothills.';

  return (
    <div className="w-full">
      {/* Editorial Hero Header */}
      <section className="relative w-full bg-[#141210] text-[#FAF8F3] overflow-hidden">
        <img
          src={heroPhoto}
          alt={guideTitle}
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141210] via-[#141210]/75 to-[#141210]/50" />

        <div className="relative max-w-[1320px] mx-auto px-6 lg:px-10 py-16 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-[#FF9F43]">End-to-End Pilgrim Guides</p>
              <h1 className="font-editorial text-3xl sm:text-5xl tracking-[-0.02em] text-[#FAF8F3]">
                {guideTitle}
              </h1>
              <p className="text-sm sm:text-base text-[#E5DFD3] leading-relaxed">
                {guideSubtitle}
              </p>
            </div>

            <div className="no-print flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => toggleAudioGuide(guideTitle, currentStages)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-[#FAF8F3] transition-colors"
              >
                {speaking ? <VolumeX className="w-4 h-4 text-[#FF9F43]" /> : <Volume2 className="w-4 h-4 text-[#FF9F43]" />}
                {speaking ? 'Stop audio' : 'Listen to guide'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D94F21] hover:bg-[#B83E16] text-xs font-medium text-white transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print / Save Offline
              </button>
            </div>
          </div>

          {/* Guide Switcher */}
          <div className="no-print flex flex-wrap gap-3 border-t border-white/15 pt-6" role="tablist" aria-label="Select Darshan Guide">
            <button
              type="button"
              role="tab"
              aria-selected={isPanchavati}
              onClick={() => setActiveGuide('panchavati')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                isPanchavati
                  ? 'bg-[#D94F21] text-white'
                  : 'bg-white/10 text-[#E5DFD3] hover:bg-white/20'
              }`}
            >
              01 · Panchavati &amp; Ramkund Darshan
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isPanchavati}
              onClick={() => setActiveGuide('trimbakeshwar')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                !isPanchavati
                  ? 'bg-[#D94F21] text-white'
                  : 'bg-white/10 text-[#E5DFD3] hover:bg-white/20'
              }`}
            >
              02 · Shree Trimbakeshwar Jyotirlinga
            </button>
          </div>
        </div>
      </section>

      {/* Step-by-Step End-to-End Itinerary */}
      <section className="max-w-[1320px] mx-auto px-6 lg:px-10 py-14 grid gap-10 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-5">
          {currentStages.map((stage) => (
            <SpotlightCard
              key={stage.step}
              theme="light"
              spotlightColor="rgba(217, 79, 33, 0.12)"
              className="rounded-xl p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="font-editorial text-2xl text-[#D94F21] tabular">{stage.step}</span>
                  <h2 className="font-editorial text-xl text-[#141210]">{stage.title}</h2>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#524E48] tabular">
                  <Clock className="w-3.5 h-3.5 text-[#D94F21]" strokeWidth={1.5} />
                  {stage.timing}
                </span>
              </div>

              <p className="text-sm text-[#524E48] leading-relaxed">{stage.detail}</p>

              <div className="bg-[#FAF8F3] border-l-2 border-[#D94F21] px-3.5 py-2 text-xs text-[#141210]">
                <span className="font-medium text-[#D94F21]">Pilgrim tip: </span>
                {stage.tip}
              </div>

              <div className="pt-1">
                <Link
                  href={stage.href}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141210] hover:text-[#D94F21]"
                >
                  {stage.cta} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </SpotlightCard>
          ))}
        </div>

        {/* Live Companion Sidebar */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#141210]">
              <Bus className="w-4 h-4 text-[#D94F21]" strokeWidth={1.5} />
              Published Transit ({routes.length} routes)
            </div>
            <div className="space-y-3 text-xs">
              {routes.map((r) => (
                <div key={r.route_code} className="p-3 rounded-lg bg-[#FAF8F3] border border-[rgba(20,18,16,0.08)] space-y-1">
                  <div className="font-medium text-[#141210] tabular">
                    {r.route_code} · {r.first_service.slice(0, 5)}–{r.last_service.slice(0, 5)}
                  </div>
                  <div className="text-[#524E48]">
                    {r.origin_name} → {r.destination_name}
                  </div>
                </div>
              ))}
            </div>
            <Link href="/explore" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94F21] hover:underline">
              <MapPin className="w-3.5 h-3.5" /> Open interactive map →
            </Link>
          </div>

          <div className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#141210]">
              <Accessibility className="w-4 h-4 text-[#D94F21]" strokeWidth={1.5} />
              Verified Sites in Zone ({destinations.filter((d) => (isPanchavati ? d.zone === 'Nashik' : d.zone === 'Trimbakeshwar')).length})
            </div>
            <ul className="space-y-2 text-xs">
              {destinations
                .filter((d) => (isPanchavati ? d.zone === 'Nashik' : d.zone === 'Trimbakeshwar'))
                .map((d) => (
                  <li key={d.slug} className="flex items-center justify-between gap-2 border-b border-[rgba(20,18,16,0.06)] pb-2 last:border-0 last:pb-0">
                    <Link href={`/destinations/${d.slug}`} className="text-[#141210] hover:text-[#D94F21] font-medium">
                      {d.name_en}
                    </Link>
                    <span className="text-[#7C766E] tabular">
                      {d.timings_json?.open ? `${d.timings_json.open}–${d.timings_json.close}` : 'Open'}
                    </span>
                  </li>
                ))}
            </ul>
          </div>

          <div className="bg-[#141210] text-[#FAF8F3] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#FF9F43]">
              <PhoneCall className="w-4 h-4" strokeWidth={1.5} />
              Emergency Contacts
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs tabular">
              <a href="tel:112" className="p-2.5 rounded-lg bg-white/10 hover:bg-white/15">
                <div className="font-semibold text-[#FF9F43]">112</div>
                <div className="text-[#E5DFD3]/80">National Emergency</div>
              </a>
              <a href="tel:108" className="p-2.5 rounded-lg bg-white/10 hover:bg-white/15">
                <div className="font-semibold text-[#FF9F43]">108</div>
                <div className="text-[#E5DFD3]/80">Ambulance</div>
              </a>
              <a href="tel:02532629830" className="p-2.5 rounded-lg bg-white/10 hover:bg-white/15 col-span-2">
                <div className="font-semibold text-[#FF9F43]">0253-2629830</div>
                <div className="text-[#E5DFD3]/80">Panchavati Police Station</div>
              </a>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}
