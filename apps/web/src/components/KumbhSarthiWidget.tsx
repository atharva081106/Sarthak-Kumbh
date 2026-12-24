'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import { SadhuAvatar } from '@/components/SadhuAvatar';
import { useLocale } from '@/components/Shell';
import { API_BASE } from '@/lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  emergencyContacts?: { name_en: string; phone_number: string }[];
  destinations?: { slug?: string; name_en: string; zone: string }[];
  routes?: { route_code: string; origin_name: string; destination_name: string }[];
}

const QUICK_TOPICS = [
  'Amrit Snan 2027 dates',
  'Bus 245 to Trimbakeshwar',
  'Ramkund & Kalaram timings',
  'Parking & stays',
  'Emergency 112',
];

export function KumbhSarthiWidget() {
  const { locale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const dismissed = sessionStorage.getItem('kumbhsarthi_popup_dismissed') === '1';
    if (dismissed) return;
    const timer = setTimeout(() => {
      setShowPopup(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  const dismissPopup = () => {
    setShowPopup(false);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('kumbhsarthi_popup_dismissed', '1');
    }
  };

  async function sendQuery(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/assistant/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, language: locale }),
      });

      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'bot',
          text: data.answer,
          emergencyContacts: data.emergencyContacts,
          destinations: data.results?.destinations,
          routes: data.results?.routes,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'bot',
          text: 'Unable to reach KumbhSarthi server right now. For urgent help call 112 or 108, or browse Sacred Sites and Explore Map.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-20 md:bottom-6 right-5 z-40 no-print flex flex-col items-end">
      {/* Proactive Welcome Popup on Visit */}
      {!open && showPopup && (
        <div
          role="status"
          className="mb-3 max-w-[270px] bg-[#FAF8F3] border border-[rgba(20,18,16,0.16)] rounded-2xl rounded-br-sm shadow-xl p-3.5 text-xs text-[#141210] hero-enter"
        >
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                dismissPopup();
                setOpen(true);
              }}
              className="text-left space-y-1 group"
            >
              <div className="font-medium text-[#D94F21]">{t.sarthiPopupTitle}</div>
              <p className="text-[#524E48] leading-relaxed group-hover:text-[#141210] transition-colors">
                {t.sarthiPopupBody}
              </p>
            </button>
            <button
              type="button"
              onClick={dismissPopup}
              aria-label="Dismiss KumbhSarthi welcome"
              className="p-1 rounded-md text-[#7C766E] hover:text-[#141210] hover:bg-[#F2EDE3] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="KumbhSarthi Chatbot"
          className="mb-3 w-[340px] sm:w-[385px] max-h-[75vh] bg-[#FAF8F3] border border-[rgba(20,18,16,0.16)] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#141210] text-[#FAF8F3] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <SadhuAvatar size={36} speaking={loading} />
              <div>
                <div className="font-editorial text-base leading-tight">KumbhSarthi</div>
                <div className="text-[11px] text-[#E5DFD3]/75">{t.sarthiSub}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close KumbhSarthi"
              className="p-1.5 rounded-lg text-[#E5DFD3] hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            <div className="flex flex-col items-start">
              <div className="max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed bg-white border border-[rgba(20,18,16,0.10)] text-[#141210] rounded-bl-sm">
                {t.sarthiWelcome}
              </div>
            </div>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#D94F21] text-white rounded-br-sm'
                      : 'bg-white border border-[rgba(20,18,16,0.10)] text-[#141210] rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>

                {m.emergencyContacts && m.emergencyContacts.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-1.5 w-full max-w-[88%]">
                    {m.emergencyContacts.slice(0, 4).map((c) => (
                      <a
                        key={c.phone_number}
                        href={`tel:${c.phone_number}`}
                        className="p-2 rounded-lg bg-[#FFF5F2] border border-[#D94F21]/40 text-[11px]"
                      >
                        <div className="font-semibold text-[#D94F21] tabular">{c.phone_number}</div>
                        <div className="text-[#141210] truncate">{c.name_en}</div>
                      </a>
                    ))}
                  </div>
                )}

                {m.destinations && m.destinations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[88%]">
                    {m.destinations.map((d) => (
                      <Link
                        key={d.name_en}
                        href={d.slug ? `/destinations/${d.slug}` : '/destinations'}
                        onClick={() => setOpen(false)}
                        className="px-2.5 py-1 rounded-full bg-[#F2EDE3] hover:bg-[#E7DFD0] text-[11px] text-[#141210]"
                      >
                        {d.name_en} →
                      </Link>
                    ))}
                  </div>
                )}

                {m.routes && m.routes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[88%]">
                    {m.routes.map((r) => (
                      <Link
                        key={r.route_code}
                        href="/transport"
                        onClick={() => setOpen(false)}
                        className="px-2.5 py-1 rounded-full bg-[#F2EDE3] hover:bg-[#E7DFD0] text-[11px] text-[#141210] tabular"
                      >
                        Bus {r.route_code} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="text-[11px] text-[#7C766E] px-1">KumbhSarthi is checking verified records...</div>
            )}
          </div>

          {/* Quick Topic Chips */}
          <div className="px-3 py-2 border-t border-[rgba(20,18,16,0.08)] bg-[#F2EDE3]/60 flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => sendQuery(topic)}
                className="px-2.5 py-1 rounded-full bg-white border border-[rgba(20,18,16,0.10)] hover:border-[#D94F21] text-[11px] text-[#141210] transition-colors"
              >
                {topic}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-2.5 bg-white border-t border-[rgba(20,18,16,0.10)] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.sarthiPlaceholder}
              className="flex-1 px-3 py-2 bg-[#FAF8F3] border border-[rgba(20,18,16,0.12)] rounded-xl text-xs text-[#141210] focus:outline-none focus:border-[#D94F21]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#D94F21] hover:bg-[#B83E16] disabled:opacity-50 text-white transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Animated Sadhu Circle Launcher */}
      <button
        type="button"
        onClick={() => {
          dismissPopup();
          setOpen((v) => !v);
        }}
        aria-label={open ? 'Close KumbhSarthi' : 'Open KumbhSarthi chatbot'}
        title="KumbhSarthi — Ask anything about Kumbh"
        className="w-15 h-15 rounded-full bg-[#141210] shadow-xl ring-2 ring-[#D94F21] flex items-center justify-center overflow-hidden transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        {open ? <X className="w-6 h-6 text-[#FAF8F3]" /> : <SadhuAvatar size={56} speaking={loading} />}
      </button>
    </div>
  );
}
