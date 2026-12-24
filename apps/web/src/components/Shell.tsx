'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { Bus, Compass, Home, Map as MapIcon, Search, Sun, User } from 'lucide-react';
import Magnet from '@/components/reactbits/Magnet/Magnet';
import { AuthModal } from '@/components/AuthModal';
import { BrandLogo } from '@/components/BrandLogo';
import { CommandPalette } from '@/components/CommandPalette';
import { KumbhSarthiWidget } from '@/components/KumbhSarthiWidget';
import { LOCALE_LABELS, Locale, UI_COPY } from '@/lib/i18n';

interface LocaleContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Record<string, string>;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => undefined,
  t: UI_COPY.en,
});

export function useLocale() {
  return useContext(LocaleContext);
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [locale, setLocaleState] = useState<Locale>('en');
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem('sarthak_locale') as Locale | null;
    if (saved && (saved === 'en' || saved === 'hi' || saved === 'mr')) {
      setLocaleState(saved);
    }
    const savedContrast = localStorage.getItem('sarthak_contrast') === 'high';
    if (savedContrast) {
      setHighContrast(true);
      document.documentElement.dataset.contrast = 'high';
    }
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    const savedUser = localStorage.getItem('sarthak_user');
    if (savedUser) {
      try {
        setUserEmail(JSON.parse(savedUser).email ?? null);
      } catch {
        // Ignore corrupt storage
      }
    }
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const toggleContrast = () => {
    const next = !highContrast;
    setHighContrast(next);
    if (next) {
      document.documentElement.dataset.contrast = 'high';
      localStorage.setItem('sarthak_contrast', 'high');
    } else {
      delete document.documentElement.dataset.contrast;
      localStorage.setItem('sarthak_contrast', 'normal');
    }
  };

  const signOut = async () => {
    const token = localStorage.getItem('sarthak_access_token');
    if (token) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    localStorage.removeItem('sarthak_access_token');
    localStorage.removeItem('sarthak_user');
    setUserEmail(null);
  };

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    localStorage.setItem('sarthak_locale', next);
  };

  const t = UI_COPY[locale];
  const isHome = pathname === '/';

  const navItems = [
    { href: '/', label: t.navHome },
    { href: '/destinations', label: 'Sacred Sites' },
    { href: '/snan-schedule', label: 'Snan Dates' },
    { href: '/explore', label: t.navExplore },
    { href: '/transport', label: t.navTransport },
    { href: '/services', label: t.navServices },
    { href: '/assistant', label: t.navAssistant },
  ];

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      <div className="min-h-screen flex flex-col">
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-[#D94F21] origin-left pointer-events-none transition-transform duration-150"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
        {/* Unified Header: overlaid transparently on hero on Home, solid cream on inner pages */}
        <header
          className={
            isHome
              ? 'fixed top-0 inset-x-0 z-30 bg-gradient-to-b from-[#141210]/85 via-[#141210]/45 to-transparent'
              : 'sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[rgba(20,18,16,0.10)]'
          }
        >
          <div className="w-full px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
            <Link href="/" aria-label="Sarthak Kumbh Home" className="shrink-0">
              <BrandLogo tone={isHome ? 'light' : 'dark'} />
            </Link>

            <nav className="hidden lg:flex items-center gap-6 whitespace-nowrap" aria-label="Primary Navigation">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`text-sm transition-colors whitespace-nowrap ${
                      isHome
                        ? active
                          ? 'text-[#FAF8F3] font-medium underline decoration-[#D94F21] decoration-2 underline-offset-8'
                          : 'text-[#E5DFD3]/85 hover:text-[#FAF8F3]'
                        : active
                          ? 'text-[#141210] font-medium underline decoration-[#D94F21] decoration-2 underline-offset-8'
                          : 'text-[#524E48] hover:text-[#141210]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Quick search"
                title="Quick search (Ctrl+K)"
                className={`p-1.5 rounded-lg border transition-colors ${
                  isHome
                    ? 'border-white/20 text-[#E5DFD3] hover:bg-white/10'
                    : 'border-[rgba(20,18,16,0.12)] text-[#524E48] hover:bg-[#F2EDE3]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={toggleContrast}
                aria-label={highContrast ? 'Switch to standard contrast' : 'Switch to outdoor high-contrast mode'}
                title={highContrast ? 'Standard mode' : 'Outdoor high-contrast mode'}
                className={`p-1.5 rounded-lg border transition-colors ${
                  highContrast
                    ? 'bg-[#D94F21] text-white border-[#D94F21]'
                    : isHome
                      ? 'border-white/20 text-[#E5DFD3] hover:bg-white/10'
                      : 'border-[rgba(20,18,16,0.12)] text-[#524E48] hover:bg-[#F2EDE3]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>

              <div className="hidden sm:flex items-center gap-2.5 whitespace-nowrap" role="group" aria-label="Language Selector">
                {(['en', 'hi', 'mr'] as Locale[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLocale(code)}
                    className={`text-xs transition-colors whitespace-nowrap ${
                      isHome
                        ? locale === code
                          ? 'text-[#FAF8F3] font-medium underline decoration-[#D94F21] underline-offset-4'
                          : 'text-[#E5DFD3]/70 hover:text-[#FAF8F3]'
                        : locale === code
                          ? 'text-[#141210] font-medium underline decoration-[#D94F21] underline-offset-4'
                          : 'text-[#7C766E] hover:text-[#141210]'
                    }`}
                  >
                    {LOCALE_LABELS[code]}
                  </button>
                ))}
              </div>

              <div
                className={`flex items-center gap-3 pl-3 border-l whitespace-nowrap ${
                  isHome ? 'border-white/20' : 'border-[rgba(20,18,16,0.12)]'
                }`}
              >
                <a
                  href="tel:112"
                  className="hidden xl:inline text-xs font-medium text-[#FF9F43] hover:underline tabular whitespace-nowrap"
                >
                  112 SOS
                </a>
                {userEmail ? (
                  <>
                    <Link
                      href="/account"
                      className={`hidden sm:inline text-xs font-medium hover:text-[#D94F21] whitespace-nowrap ${
                        isHome ? 'text-[#FAF8F3]' : 'text-[#141210]'
                      }`}
                    >
                      {userEmail.split('@')[0]}
                    </Link>
                    <button
                      type="button"
                      onClick={signOut}
                      className={`text-xs hover:text-[#D94F21] whitespace-nowrap ${
                        isHome ? 'text-[#E5DFD3]' : 'text-[#524E48]'
                      }`}
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthOpen(true);
                      }}
                      className={`text-xs font-medium hover:text-[#D94F21] whitespace-nowrap ${
                        isHome ? 'text-[#FAF8F3]' : 'text-[#141210]'
                      }`}
                    >
                      Sign in
                    </button>
                    <Magnet padding={24} magnetStrength={2}>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('register');
                          setAuthOpen(true);
                        }}
                        className="px-3.5 py-1.5 bg-[#D94F21] hover:bg-[#B83E16] text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Register
                      </button>
                    </Magnet>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 pb-16 md:pb-0">
          {!isOnline && (
            <div
              role="status"
              className="bg-[#F2EDE3] border-b border-[rgba(20,18,16,0.10)] px-6 py-2 text-center text-xs text-[#524E48]"
            >
              Offline mode — displaying cached pilgrimage schedules and emergency contacts.
            </div>
          )}
          {children}
        </main>

        <AuthModal
          open={authOpen}
          initialMode={authMode}
          onClose={() => setAuthOpen(false)}
          onSuccess={(user) => setUserEmail(user.email)}
        />
        <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
        <KumbhSarthiWidget />

        {/* Mobile Bottom Navigation (5 balanced icon + label tabs) */}
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 bg-[#FBF6EC]/95 backdrop-blur-sm border-t border-[rgba(15,14,13,0.12)] z-30 flex justify-around py-2"
          aria-label="Mobile Navigation"
        >
          {[
            { href: '/', label: t.navHome, icon: Home },
            { href: '/explore', label: t.navExplore, icon: MapIcon },
            { href: '/transport', label: t.navTransport, icon: Bus },
            { href: '/services', label: t.navServices, icon: Compass },
            { href: '/account', label: t.navAccount, icon: User },
          ].map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-2 py-0.5 text-[11px] ${
                  active ? 'text-[#E85D04] font-medium' : 'text-[#4A453E]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <footer className="hidden md:block bg-[#0F0E0D] text-[#F3EAD8] py-12 px-6 lg:px-12 text-xs">
          <div className="max-w-[1440px] mx-auto grid gap-8 md:grid-cols-3">
            <div className="space-y-2">
              <BrandLogo tone="light" size="sm" />
              <p className="leading-relaxed max-w-xs text-[#C7BFAE]">
                Independent pilgrimage and mobility guide for Nashik and Trimbakeshwar Simhastha Kumbh 2027.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-medium text-[#FBF6EC]">Directory</div>
              <ul className="space-y-1.5 text-[#C7BFAE]">
                <li><Link href="/explore" className="hover:text-[#FF9F43]">Geospatial map</Link></li>
                <li><Link href="/transport" className="hover:text-[#FF9F43]">Shuttle and bus routes</Link></li>
                <li><Link href="/services" className="hover:text-[#FF9F43]">Stays, food, and parking</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="font-medium text-[#FBF6EC]">Safety & governance</div>
              <ul className="space-y-1.5 tabular text-[#C7BFAE]">
                <li><a href="tel:112" className="hover:text-[#FF9F43]">National emergency: 112</a></li>
                <li><a href="tel:108" className="hover:text-[#FF9F43]">Ambulance: 108</a></li>
                <li><Link href="/privacy" className="hover:text-[#FF9F43]">Privacy & DPDP notice</Link></li>
                <li><Link href="/account" className="hover:text-[#FF9F43]">My Account & verification</Link></li>
              </ul>
            </div>
          </div>
          <div className="max-w-[1440px] mx-auto mt-10 pt-6 border-t border-white/10 flex justify-between text-[#9C9486]">
            <span>Nashik & Trimbakeshwar • Kumbh 2027</span>
            <span>Every published record carries source and verification timestamp</span>
          </div>
        </footer>
      </div>
    </LocaleContext.Provider>
  );
}
