'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import BlurText from '@/components/reactbits/BlurText/BlurText';
import CountUp from '@/components/reactbits/CountUp/CountUp';
import FadeContent from '@/components/reactbits/FadeContent/FadeContent';
import GlareHover from '@/components/reactbits/GlareHover/GlareHover';
import Magnet from '@/components/reactbits/Magnet/Magnet';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';
import Stack from '@/components/reactbits/Stack/Stack';
import { KumbhSlideshow } from '@/components/KumbhSlideshow';
import { useLocale } from '@/components/Shell';
import { API_BASE, fetchWithOfflineFallback } from '@/lib/api';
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
}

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

type PersonaKey = 'panchavati' | 'trimbakeshwar' | 'pilgrim' | 'senior' | 'international' | 'resident';

const PERSONA_GUIDES: Record<
  PersonaKey,
  { label: string; summary: string; steps: { title: string; desc: string; href: string }[] }
> = {
  panchavati: {
    label: 'Panchavati & Ramkund Darshan Guide',
    summary: 'End-to-end itinerary from Nimani through Ramkund, Kapaleshwar, Kalaram Mandir, Sita Gufa, and Tapovan.',
    steps: [
      {
        title: 'Ramkund Ghat & Ganga Godavari Mandir',
        desc: 'Holy snan at Ramkund (open 24h; evening aarti ~19:00) and the 12-year Simhastha shrine.',
        href: '/guides',
      },
      {
        title: 'Kapaleshwar, Kalaram & Sita Gufa Walk',
        desc: 'Visit Kapaleshwar Mahadev (05:00–22:00), 1792 Kalaram Mandir (05:30–21:30), and Sita Gufa.',
        href: '/guides',
      },
      {
        title: 'Tapovan Sangam & Citilinc 266I Access',
        desc: 'Reach Panchavati via Citilinc 266I from Nashik Road Station; emergency desk 0253-2629830.',
        href: '/guides',
      },
    ],
  },
  trimbakeshwar: {
    label: 'Shree Trimbakeshwar Jyotirlinga Guide',
    summary: 'End-to-end pilgrimage from Nashik Road / CBS to Kushavarta Kund and the Trimbakeshwar Jyotirlinga.',
    steps: [
      {
        title: 'Citilinc 245 & MSRTC Valley Transit',
        desc: 'Board Route 245 from Nashik Road Station (04:40–21:00, every 20m) or MSRTC from CBS/Nimani.',
        href: '/guides',
      },
      {
        title: 'Kushavarta Kund Holy Snan',
        desc: 'Symbolic source of the Godavari (05:00–21:00) and Shaiva Akhara Amrit Snan site (12 Sep 2027).',
        href: '/guides',
      },
      {
        title: 'Jyotirlinga Darshan & Bhakt Niwas',
        desc: 'Open 05:30–21:00 (sanctum break ~12:00–16:00); traditional attire for garbhagriha.',
        href: '/guides',
      },
    ],
  },
  pilgrim: {
    label: 'First-time Pilgrim',
    summary: 'Essential route from arrival at Nashik Road to the Panchavati ghats and stays.',
    steps: [
      {
        title: 'Panchavati & Ramkund Darshan',
        desc: 'Begin at Ramkund Ghat, continue on foot to Kalaram Mandir and Sita Gufa.',
        href: '/destinations',
      },
      {
        title: 'Citilinc 266I & 245 Transit',
        desc: 'Direct city buses from Nashik Road Railway Station to Nimani and Trimbakeshwar.',
        href: '/transport',
      },
      {
        title: 'Verified Stays & Water Kiosks',
        desc: 'Locate verified dharamshalas, drinking water points, and 112/108 contacts.',
        href: '/services',
      },
    ],
  },
  senior: {
    label: 'Senior Citizen',
    summary: 'Step-free ghats, minimal walking distances, and immediate medical support.',
    steps: [
      {
        title: 'Accessible Temples & Ghats',
        desc: 'Check wheelchair-accessible facilities, seating, and drinking water availability.',
        href: '/destinations',
      },
      {
        title: 'Nearest Help & Walking Time',
        desc: 'Find the closest medical post, police desk, and bus stop in walking minutes.',
        href: '/explore',
      },
      {
        title: '108 Ambulance & Helpdesk',
        desc: 'One-tap emergency calling and confidential lost-and-found reporting.',
        href: '/services',
      },
    ],
  },
  international: {
    label: 'International Visitor',
    summary: 'Cultural context, ghat etiquette, and English/multilingual navigation.',
    steps: [
      {
        title: 'Cultural Etiquette & Heritage',
        desc: 'Learn the 12-year Simhastha astronomy, temple dress norms, and river traditions.',
        href: '/destinations',
      },
      {
        title: 'Multilingual Pilgrim Assistant',
        desc: 'Query verified schedules, temples, and emergency contacts without guesswork.',
        href: '/assistant',
      },
      {
        title: 'Valley-Wide Interactive Map',
        desc: 'Navigate between Panchavati in Nashik and Brahmagiri in Trimbakeshwar.',
        href: '/explore',
      },
    ],
  },
  resident: {
    label: 'Local Resident',
    summary: 'Daily traffic diversions, outer parking holding zones, and civic reporting.',
    steps: [
      {
        title: 'Road Closures & Diversions',
        desc: 'Track active official diversions and Nashik Traffic Police advisories.',
        href: '/transport',
      },
      {
        title: 'Outer Holding Zones',
        desc: 'Check Adgaon Naka and Trimbak Road parking zones and shuttle links.',
        href: '/services',
      },
      {
        title: 'Community Issue Reporting',
        desc: 'Report crowd obstructions or listing corrections for moderator review.',
        href: '/services',
      },
    ],
  },
};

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

export default function HomePage() {
  const { locale, t } = useLocale();
  const [heroQuery, setHeroQuery] = useState('');
  const [persona, setPersona] = useState<PersonaKey>('panchavati');
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [remoteRoutes, setRemoteRoutes] = useState<{ id: string; route_code: string; name_en: string }[]>([]);

  useEffect(() => {
    Promise.all([
      fetchWithOfflineFallback<{ items: Destination[] }>('/destinations', 'destinations', { items: [] }),
      fetchWithOfflineFallback<{ items: Announcement[] }>('/announcements', 'announcements', { items: [] }),
    ]).then(([dRes, aRes]) => {
      setDestinations(dRes.data.items);
      setAnnouncements(aRes.data.items.slice(0, 3));
    });
  }, []);

  useEffect(() => {
    const q = heroQuery.trim();
    if (q.length < 2) {
      setRemoteRoutes([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const d = await res.json();
          setRemoteRoutes((d.routes || []).slice(0, 2));
        }
      } catch {
        // Offline fallback uses local destinations
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [heroQuery]);

  const heroMatches =
    heroQuery.trim().length >= 2
      ? destinations
          .filter((d) =>
            `${d.name_en} ${d.name_hi ?? ''} ${d.name_mr ?? ''} ${d.zone}`
              .toLowerCase()
              .includes(heroQuery.trim().toLowerCase()),
          )
          .slice(0, 4)
      : [];

  const amritSnanDates = [
    { date: '2 Aug 2027', event: 'First Amrit Snan', site: 'Ramkund & Kushavarta Kund' },
    { date: '31 Aug 2027', event: 'Second Amrit Snan', site: 'Ramkund & Kushavarta Kund' },
    { date: '11 Sep 2027', event: 'Third Amrit Snan (Nashik)', site: 'Ramkund, Panchavati' },
    { date: '12 Sep 2027', event: 'Third Amrit Snan (Trimbakeshwar)', site: 'Kushavarta Kund' },
  ];

  const daysToFirstSnan = Math.max(
    0,
    Math.ceil((new Date('2027-08-02T00:00:00+05:30').getTime() - Date.now()) / 86400000),
  );

  const primaryAttraction = destinations[0];
  const secondaryAttractions = destinations.slice(1, 3);

  return (
    <div className="w-full">
      {/* 1. Hero Section */}
      <KumbhSlideshow>
        <div className="max-w-[680px] space-y-6 hero-enter">
          <p className="text-xs sm:text-sm text-[#FF9F43] font-medium tracking-wide">
            || अनंत काल से बहती आस्था ||
          </p>
          <h1 className="sr-only">{t.heroTitle}</h1>
          <BlurText
            text={t.heroTitle}
            animateBy="words"
            direction="bottom"
            delay={55}
            trigger="load"
            className="font-editorial text-4xl sm:text-5xl lg:text-[54px] leading-[1.1] tracking-[-0.02em] text-[#FAF8F3]"
          />
          <p className="text-base sm:text-lg text-[#E5DFD3] leading-relaxed max-w-[640px]">
            {t.heroLead}
          </p>

          <div className="relative max-w-[580px] space-y-3.5 pt-1">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7C766E] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
                <input
                  type="search"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  aria-label="Quick search temples and ghats"
                  className="w-full pl-10 pr-4 py-3 bg-[#FAF8F3] border border-white/20 rounded-lg text-sm text-[#141210] placeholder:text-[#7C766E]"
                />
              </div>
              <Magnet padding={36} magnetStrength={3}>
                <Link
                  href="/explore"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D94F21] hover:bg-[#B83E16] text-white text-sm font-medium rounded-lg transition-colors shrink-0"
                >
                  <MapPin className="w-4 h-4" strokeWidth={1.5} />
                  Explore the map
                </Link>
              </Magnet>
            </div>

            {(heroMatches.length > 0 || remoteRoutes.length > 0) && (
              <div className="absolute left-0 right-0 sm:right-40 bg-white border border-[rgba(20,18,16,0.14)] rounded-lg shadow-xl divide-y divide-[rgba(20,18,16,0.08)] z-20">
                {heroMatches.map((m) => (
                  <Link
                    key={m.id}
                    href={`/destinations/${m.slug}`}
                    onClick={() => setHeroQuery('')}
                    className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-[#FAF8F3] text-[#141210]"
                  >
                    <span className="font-medium">
                      {pickLocalized(locale, m.name_en, m.name_hi, m.name_mr)}
                    </span>
                    <span className="text-[#7C766E] capitalize">{m.zone}</span>
                  </Link>
                ))}
                {remoteRoutes.map((r) => (
                  <Link
                    key={r.id}
                    href="/transport"
                    onClick={() => setHeroQuery('')}
                    className="flex items-center justify-between px-4 py-2.5 text-xs hover:bg-[#FAF8F3] text-[#141210]"
                  >
                    <span className="font-medium">{r.name_en}</span>
                    <span className="text-[#D94F21]">Bus {r.route_code}</span>
                  </Link>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#E5DFD3]">
              <Link href="/destinations" className="hover:text-white underline decoration-white/30 underline-offset-4">
                Sacred sites directory
              </Link>
              <Link href="/snan-schedule" className="hover:text-white underline decoration-white/30 underline-offset-4">
                Amrit Snan dates
              </Link>
              <Link href="/transport" className="hover:text-white underline decoration-white/30 underline-offset-4">
                Citilinc & MSRTC routes
              </Link>
            </div>
          </div>
        </div>
      </KumbhSlideshow>

      {/* Quick-Jump Section Bar */}
      <nav
        aria-label="Page sections"
        className="w-full bg-[#F2EDE3] border-b border-[rgba(20,18,16,0.10)]"
      >
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5 text-[#524E48]">
            <a href="#summary" className="hover:text-[#D94F21] transition-colors font-medium">Overview</a>
            <a href="#schedule" className="hover:text-[#D94F21] transition-colors font-medium">Amrit Snan Dates</a>
            <a href="#updates" className="hover:text-[#D94F21] transition-colors font-medium">Updates</a>
            <a href="#guides" className="hover:text-[#D94F21] transition-colors font-medium">Travel Guides</a>
            <a href="#attractions" className="hover:text-[#D94F21] transition-colors font-medium">Key Attractions</a>
          </div>
          <div className="text-[#141210] tabular">
            Next Amrit Snan: <span className="font-semibold text-[#D94F21]">2 Aug 2027</span> ({daysToFirstSnan} days)
          </div>
        </div>
      </nav>

      {/* 2. Summary of Nashik Simhastha Kumbh Mela (Unboxed Editorial Split) */}
      <section id="summary" className="w-full bg-[#FAF8F3] py-28 lg:py-32">
        <FadeContent blur duration={0.7}>
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 grid gap-14 lg:grid-cols-12 items-start">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium text-[#D94F21]">Simhastha Mahaparva</p>
            <h2 className="font-editorial text-3xl sm:text-5xl tracking-[-0.02em] leading-[1.12] text-[#141210]">
              Twelve years in the turning, anchored along the Godavari
            </h2>
            <p className="text-base text-[#524E48] leading-relaxed max-w-xl">
              Observed when Jupiter enters Leo (Simha), the Nashik–Trimbakeshwar Simhastha Kumbh Mela
              unites Panchavati’s river ghats and Trimbakeshwar’s Jyotirlinga valley. The cycle began
              with flag hoisting on 31 October 2026 and runs through 24 July 2028.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="grid sm:grid-cols-3 gap-6 border-t border-[rgba(20,18,16,0.12)] pt-6">
              <div className="space-y-1">
                <div className="font-editorial text-2xl text-[#D94F21] tabular">31 Oct</div>
                <div className="text-xs text-[#7C766E] tabular">2026 · Pravesh</div>
                <p className="text-xs text-[#524E48]">Flag hoisting completed.</p>
              </div>
              <div className="space-y-1">
                <div className="font-editorial text-2xl text-[#141210] tabular">Aug–Sep</div>
                <div className="text-xs text-[#7C766E] tabular">2027 · Amrit Snan</div>
                <p className="text-xs text-[#524E48]">Four sacred bathing days.</p>
              </div>
              <div className="space-y-1">
                <div className="font-editorial text-2xl text-[#141210] tabular">24 Jul</div>
                <div className="text-xs text-[#7C766E] tabular">2028 · Gaman</div>
                <p className="text-xs text-[#524E48]">Closing flag lowering.</p>
              </div>
            </div>

            <div className="h-[240px] w-full max-w-[440px] mx-auto lg:mx-0">
              <Stack
                layout="fan"
                autoplay
                autoplayDelay={4500}
                pauseOnHover
                radius={14}
                cards={[
                  <img key="s1" src="/images/sita-gufa-panchavati.jpg" alt="Sita Gufa & Panchavati Banyan Grove" />,
                  <img key="s2" src="/images/kushavarta-kund.jpg" alt="Kushavarta Kund, Trimbakeshwar" />,
                  <img key="s3" src="/images/muktidham-nashik.jpg" alt="Muktidham Temple, Nashik Road" />,
                  <img key="s4" src="/images/panchavati-ramkund.webp" alt="Panchavati & Ramkund Riverfront" />,
                ]}
              />
            </div>
          </div>
        </div>

        {/* Previous Simhastha Kumbh Mela Archive Gallery (Asymmetric Editorial Plate) */}
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 mt-20 pt-12 border-t border-[rgba(20,18,16,0.10)] space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#D94F21]">Previous Simhastha Archives</p>
              <h3 className="font-editorial text-2xl sm:text-3xl text-[#141210] mt-1 tracking-[-0.01em]">
                Real photographs from past Nashik Kumbh Melas
              </h3>
            </div>
            <span className="text-xs text-[#7C766E]">Wikimedia Commons · Godavari &amp; Ramkund</span>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 items-stretch">
            {/* Lead Editorial Plate */}
            <figure className="lg:col-span-7 group relative rounded-2xl overflow-hidden bg-[#141210] min-h-[320px] sm:min-h-[380px]">
              <img
                src="/images/real-kumbh-godavari-ghats.jpg"
                alt="Pilgrims gathered along the historic stone ghats of the Godavari in Nashik"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141210]/90 via-[#141210]/20 to-transparent" />
              <figcaption className="absolute bottom-0 inset-x-0 p-6 sm:p-8 space-y-1.5 text-[#FAF8F3]">
                <div className="text-xs font-medium text-[#FF9F43] tabular">01 · Godavari Ghats</div>
                <p className="font-editorial text-xl sm:text-2xl leading-snug">
                  Pilgrims gathered along the stone steps of Panchavati
                </p>
              </figcaption>
            </figure>

            {/* Stacked Editorial Plates */}
            <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-[rgba(20,18,16,0.10)] border-y border-[rgba(20,18,16,0.10)]">
              {[
                {
                  src: '/images/real-kumbh-nashik-snan.jpg',
                  tag: '02 · Ramkund Snan',
                  title: 'Sacred bathing at Ramkund',
                  caption: 'Devotees immersed in the Godavari during Simhastha Parvani.',
                },
                {
                  src: '/images/real-kumbh-simhastha-crowd.jpg',
                  tag: '03 · Nashik Simhastha',
                  title: 'Riverbank congregation',
                  caption: 'Thousands gathered across both banks of the river in Maharashtra.',
                },
                {
                  src: '/images/real-kumbh-divya-bhavya.jpg',
                  tag: '04 · Riverfront Steps',
                  title: 'Simhastha ghat heritage',
                  caption: 'Historic riverfront architecture during past Kumbh celebrations.',
                },
              ].map((item) => (
                <figure key={item.src} className="group py-4 flex items-center gap-4">
                  <div className="w-28 h-20 rounded-lg overflow-hidden bg-[#141210] shrink-0">
                    <img
                      src={item.src}
                      alt={item.caption}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                    />
                  </div>
                  <figcaption className="space-y-1">
                    <div className="text-[11px] font-medium text-[#D94F21] tabular">{item.tag}</div>
                    <div className="font-editorial text-base text-[#141210]">{item.title}</div>
                    <p className="text-xs text-[#524E48] leading-relaxed">{item.caption}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
        </FadeContent>
      </section>

      {/* 3. Important Schedule (Connected Architectural Timeline on Obsidian) */}
      <section id="schedule" className="relative w-full bg-[#141210] text-[#FAF8F3] py-28 lg:py-32 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(217,79,33,0.16),transparent_60%)]"
        />
        <div className="relative max-w-[1320px] mx-auto px-6 lg:px-10 space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#FF9F43]">Important Schedule</p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#FAF8F3]">
                {t.amritSnanTitle}
              </h2>
            </div>
            <div className="flex items-baseline gap-6">
              <div className="text-right">
                <CountUp
                  to={daysToFirstSnan}
                  duration={1.4}
                  className="font-editorial text-3xl text-[#FF9F43] tabular"
                />
                <span className="ml-2 text-xs text-[#E5DFD3]/75">days to First Amrit Snan</span>
              </div>
              <Link href="/snan-schedule" className="text-xs font-medium text-[#FF9F43] hover:underline">
                Full calendar →
              </Link>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 border-t border-white/15 pt-8">
            {amritSnanDates.map((row, i) => (
              <SpotlightCard
                key={row.date}
                theme="dark"
                spotlightColor="rgba(255, 159, 67, 0.22)"
                className="p-6 rounded-xl space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-[#D94F21]" />
                  <span className="text-xs tabular text-[#E5DFD3]/55">0{i + 1}</span>
                </div>
                <div className="font-editorial text-2xl text-[#FAF8F3] tabular">{row.date}</div>
                <div className="text-sm font-medium text-[#FF9F43]">{row.event}</div>
                <div className="text-xs text-[#E5DFD3]/70">{row.site}</div>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Latest News & Updates (Infinite Left-to-Right Moving Blocks) */}
      <section id="updates" className="w-full bg-[#FAF8F3] py-20 overflow-hidden">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 mb-8 flex items-end justify-between gap-4 border-b border-[rgba(20,18,16,0.12)] pb-4">
          <div>
            <p className="text-xs font-medium text-[#D94F21]">Official Advisories</p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#141210] mt-1">
              Latest news and updates
            </h2>
          </div>
          <Link href="/snan-schedule" className="text-sm font-medium text-[#D94F21] hover:underline">
            All updates →
          </Link>
        </div>

        <div className="relative w-full overflow-hidden">
          <div className="marquee-ltr flex w-max gap-6 px-3">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex gap-6 shrink-0" aria-hidden={dup === 1}>
                {announcements.map((a, idx) => {
                  const titleLower = a.title_en.toLowerCase();
                  const photo = titleLower.includes('tapovan')
                    ? '/images/tapovan-laxman-panchavati.jpg'
                    : titleLower.includes('citilinc') || titleLower.includes('bus')
                      ? '/images/muktidham-nashik.jpg'
                      : [
                          '/images/real-kumbh-nashik-snan.jpg',
                          '/images/tapovan-laxman-panchavati.jpg',
                          '/images/muktidham-nashik.jpg',
                          '/images/trimbakeshwar-hd.jpg',
                        ][idx % 4];
                  return (
                  <article
                    key={`${dup}-${a.id}`}
                    className="w-[330px] sm:w-[410px] shrink-0 bg-white border border-[rgba(20,18,16,0.10)] rounded-xl overflow-hidden flex flex-col justify-between hover-lift"
                  >
                    <div className="aspect-[16/9] w-full bg-[#141210] overflow-hidden">
                      <img
                        src={photo}
                        alt={pickLocalized(locale, a.title_en, a.title_hi, a.title_mr)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F3] border border-[#D94F21]/30 font-medium text-[#D94F21]">
                            {a.severity === 'urgent' ? 'Urgent' : 'Advisory'}
                          </span>
                          <span className="text-[#7C766E] truncate">{a.source_authority}</span>
                        </div>
                        <h3 className="font-editorial text-lg text-[#141210] leading-snug">
                          {pickLocalized(locale, a.title_en, a.title_hi, a.title_mr)}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#524E48] leading-relaxed line-clamp-3">
                          {pickLocalized(locale, a.body_en, a.body_hi, a.body_mr)}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[rgba(20,18,16,0.08)]">
                        <Link
                          href="/snan-schedule"
                          tabIndex={dup === 1 ? -1 : undefined}
                          className="text-xs font-medium text-[#141210] hover:text-[#D94F21]"
                        >
                          Read notice →
                        </Link>
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Travel Guides Curated According to the User (Split Persona Selector) */}
      <section id="guides" className="w-full bg-[#F2EDE3] py-24">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 grid gap-12 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#D94F21]">Curated Travel Guides</p>
              <h2 className="font-editorial text-3xl text-[#141210]">
                Tailored to your journey
              </h2>
              <p className="text-sm text-[#524E48] leading-relaxed">
                {PERSONA_GUIDES[persona].summary}
              </p>
              <Link href="/guides" className="inline-block text-xs font-medium text-[#D94F21] hover:underline pt-1">
                Open full end-to-end darshan guides →
              </Link>
            </div>

            <div className="flex flex-col border-t border-[rgba(20,18,16,0.12)]">
              {(Object.keys(PERSONA_GUIDES) as PersonaKey[]).map((key) => {
                const active = persona === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPersona(key)}
                    className={`text-left py-3.5 px-3 border-b border-[rgba(20,18,16,0.10)] text-sm flex items-center justify-between transition-colors ${
                      active
                        ? 'border-l-2 border-l-[#D94F21] bg-white font-medium text-[#141210]'
                        : 'text-[#524E48] hover:text-[#141210]'
                    }`}
                  >
                    <span>{PERSONA_GUIDES[key].label}</span>
                    {active && <ArrowRight className="w-4 h-4 text-[#D94F21]" strokeWidth={1.5} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-[rgba(20,18,16,0.10)] rounded-xl divide-y divide-[rgba(20,18,16,0.08)]">
            {PERSONA_GUIDES[persona].steps.map((step, i) => (
              <Link
                key={step.title}
                href={step.href}
                className="group p-6 sm:p-7 flex items-center justify-between gap-6 hover:bg-[#FAF8F3] transition-colors first:rounded-t-xl last:rounded-b-xl"
              >
                <div className="flex items-baseline gap-5">
                  <span className="font-editorial text-2xl tabular text-[#D94F21]/80">0{i + 1}</span>
                  <div className="space-y-1">
                    <h3 className="font-editorial text-xl text-[#141210] group-hover:text-[#D94F21] transition-colors">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[#524E48] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#7C766E] group-hover:text-[#D94F21] group-hover:translate-x-1 transition-all shrink-0" strokeWidth={1.5} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Key Attractions in Nashik (Asymmetric 1 + 2 Architectural Showcase) */}
      <section id="attractions" className="w-full bg-[#FAF8F3] py-24">
        <FadeContent blur duration={0.7}>
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#D94F21]">Heritage & Temples</p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#141210] mt-1">
                Key attractions in Nashik
              </h2>
            </div>
            <Link href="/destinations" className="text-sm font-medium text-[#D94F21] hover:underline">
              Explore all {destinations.length} sacred sites →
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Large Left Feature with React Bits GlareHover */}
            {primaryAttraction && (
              <div className="lg:col-span-7">
                <GlareHover
                  width="100%"
                  height="100%"
                  borderRadius="12px"
                  glareColor="#FF9F43"
                  glareOpacity={0.22}
                  background="#141210"
                >
                  <Link
                    href={`/destinations/${primaryAttraction.slug}`}
                    className="group relative min-h-[380px] lg:min-h-[460px] w-full flex flex-col justify-end overflow-hidden rounded-xl"
                  >
                    <img
                      src={DESTINATION_PHOTOS[primaryAttraction.slug] || '/images/goda-ghat-nashik.jpg'}
                      alt={pickLocalized(locale, primaryAttraction.name_en, primaryAttraction.name_hi, primaryAttraction.name_mr)}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141210]/90 via-[#141210]/30 to-transparent" />
                    <div className="relative z-10 p-7 space-y-2 text-[#FAF8F3]">
                      <div className="text-xs text-[#FF9F43] capitalize font-medium">
                        {primaryAttraction.category} · {primaryAttraction.zone}
                      </div>
                      <h3 className="font-editorial text-2xl sm:text-3xl">
                        {pickLocalized(locale, primaryAttraction.name_en, primaryAttraction.name_hi, primaryAttraction.name_mr)}
                      </h3>
                      <p className="text-sm text-[#E5DFD3] line-clamp-2 max-w-lg">
                        {pickLocalized(locale, primaryAttraction.description_en, primaryAttraction.description_hi, primaryAttraction.description_mr)}
                      </p>
                    </div>
                  </Link>
                </GlareHover>
              </div>
            )}

            {/* Right Stacked Pair */}
            <div className="lg:col-span-5 grid gap-6">
              {secondaryAttractions.map((d) => (
                <Link
                  key={d.id}
                  href={`/destinations/${d.slug}`}
                  className="group bg-white border border-[rgba(20,18,16,0.08)] rounded-xl overflow-hidden hover-lift grid sm:grid-cols-5"
                >
                  <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto bg-[#141210] overflow-hidden">
                    <img
                      src={DESTINATION_PHOTOS[d.slug] || '/images/kalaram-temple-hd.jpg'}
                      alt={pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="sm:col-span-3 p-5 flex flex-col justify-center space-y-1.5">
                    <div className="text-xs text-[#D94F21] capitalize font-medium">
                      {d.category} · {d.zone}
                    </div>
                    <h3 className="font-editorial text-lg text-[#141210] group-hover:text-[#D94F21] transition-colors">
                      {pickLocalized(locale, d.name_en, d.name_hi, d.name_mr)}
                    </h3>
                    <p className="text-xs text-[#524E48] line-clamp-2 leading-relaxed">
                      {pickLocalized(locale, d.description_en, d.description_hi, d.description_mr)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
        </FadeContent>
      </section>
      {/* 7. Footer is rendered by Shell.tsx */}
    </div>
  );
}
