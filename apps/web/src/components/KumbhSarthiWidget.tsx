'use client';

import Link from 'next/link';
import { useState } from 'react';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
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
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Namaste! I am KumbhSarthi. Ask me about Amrit Snan 2027 dates, temples, Citilinc bus routes, parking, stays, or emergency contacts.',
    },
  ]);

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
        body: JSON.stringify({ query: trimmed }),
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
    <div className="fixed bottom-20 md:bottom-6 right-5 z-40 no-print">
      {open && (
        <div
          role="dialog"
          aria-label="KumbhSarthi Chatbot"
          className="mb-3 w-[340px] sm:w-[385px] max-h-[75vh] bg-[#FAF8F3] border border-[rgba(20,18,16,0.16)] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#141210] text-[#FAF8F3] px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#D94F21] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" strokeWidth={1.75} />
              </span>
              <div>
                <div className="font-editorial text-base leading-tight">KumbhSarthi</div>
                <div className="text-[11px] text-[#E5DFD3]/75">Verified Kumbh 2027 Guide</div>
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
              placeholder="Ask KumbhSarthi anything..."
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

      {/* Floating Circle Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close KumbhSarthi' : 'Open KumbhSarthi chatbot'}
        title="KumbhSarthi — Ask anything about Kumbh"
        className="ml-auto w-14 h-14 rounded-full bg-[#D94F21] hover:bg-[#B83E16] text-white shadow-xl ring-4 ring-[#141210]/15 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </div>
  );
}
