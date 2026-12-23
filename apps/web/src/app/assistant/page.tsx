'use client';

import { useState } from 'react';
import { useLocale } from '@/components/Shell';
import { API_BASE } from '@/lib/api';

interface AssistantResponse {
  mode: string;
  answer: string;
  sources: string[];
  emergencyContacts?: { name_en: string; phone_number: string; address: string }[];
  results?: {
    destinations: { name_en: string; zone: string; operational_status: string; source_name: string }[];
    routes: { route_code: string; name_en: string; origin_name: string; destination_name: string; fare_inr: number }[];
  };
}

export default function AssistantPage() {
  const { t } = useLocale();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AssistantResponse | null>(null);

  async function runQuery(text: string) {
    if (!text.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/assistant/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text }),
      });
      if (res.ok) {
        setResponse(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    await runQuery(query);
  }

  const SUGGESTED_PROMPTS = [
    'Ramkund Ghat timings',
    'Bus 245 to Trimbakeshwar',
    'Trimbakeshwar Jyotirlinga',
    'Emergency 112 and hospital',
  ];

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
      <div className="border-b border-[rgba(20,18,16,0.10)] pb-4 space-y-1">
        <p className="text-xs font-medium text-[#D94F21]">Verified Pilgrim Desk</p>
        <h1 className="font-editorial text-2xl sm:text-3xl text-[#141210]">
          {t.assistantTitle}
        </h1>
        <p className="text-sm text-[#524E48]">
          Answers strictly from verified destinations and published transport schedules. Emergency queries show 112/108 contacts first.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => {
              setQuery(prompt);
              runQuery(prompt);
            }}
            className="px-3 py-1.5 rounded-full bg-[#F2EDE3] hover:bg-[#E7DFD0] text-xs text-[#141210] transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={ask} className="flex gap-2.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about Ramkund, Trimbakeshwar, shuttle routes, or emergency help"
          className="flex-1 px-4 py-2.5 bg-white border border-[rgba(20,18,16,0.12)] rounded-lg text-sm text-[#141210]"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 bg-[#D94F21] hover:bg-[#B83E16] text-white text-sm font-medium rounded-lg transition-colors"
        >
          {loading ? 'Checking...' : 'Ask'}
        </button>
      </form>

      {response && (
        <div className="bg-white border border-[rgba(20,18,16,0.10)] rounded-xl p-6 space-y-4">
          <p className="text-sm text-[#141210] leading-relaxed">{response.answer}</p>

          {response.emergencyContacts && (
            <div className="grid gap-2 sm:grid-cols-2 pt-2">
              {response.emergencyContacts.map((c) => (
                <a
                  key={c.phone_number}
                  href={`tel:${c.phone_number}`}
                  className="p-3 bg-[#FAF8F3] border border-[#D94F21] rounded-lg text-xs"
                >
                  <div className="font-medium text-[#D94F21] tabular">{c.phone_number}</div>
                  <div className="text-[#141210]">{c.name_en}</div>
                </a>
              ))}
            </div>
          )}

          {response.results?.destinations && response.results.destinations.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[rgba(15,14,13,0.08)]">
              <div className="text-xs text-[#7A7368]">Verified destinations</div>
              {response.results.destinations.map((d) => (
                <div key={d.name_en} className="text-xs text-[#0F0E0D]">
                  {d.name_en} ({d.zone}) — {d.operational_status}
                </div>
              ))}
            </div>
          )}

          {response.results?.routes && response.results.routes.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[rgba(15,14,13,0.08)]">
              <div className="text-xs text-[#7A7368]">Published routes</div>
              {response.results.routes.map((r) => (
                <div key={r.route_code} className="text-xs text-[#0F0E0D]">
                  {r.route_code}: {r.origin_name} → {r.destination_name} (Fare ₹{r.fare_inr})
                </div>
              ))}
            </div>
          )}

          {response.sources.length > 0 && (
            <div className="text-[11px] text-[#7A7368] pt-2 border-t border-[rgba(15,14,13,0.08)]">
              Sources: {response.sources.join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
