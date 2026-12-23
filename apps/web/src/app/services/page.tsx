'use client';

import { useEffect, useState } from 'react';
import { BedDouble, Car, PhoneCall, ShieldAlert, Utensils } from 'lucide-react';
import SpotlightCard from '@/components/reactbits/SpotlightCard/SpotlightCard';
import Stepper, { Step } from '@/components/reactbits/Stepper/Stepper';
import { useLocale } from '@/components/Shell';
import { API_BASE, fetchWithOfflineFallback } from '@/lib/api';
import { pickLocalized } from '@/lib/i18n';

interface ParkingItem {
  id: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  zone: string;
  total_capacity: number;
  occupied_count: number;
  status: string;
  shuttle_route_code?: string;
}

interface StayItem {
  id: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  stay_type: string;
  address: string;
  availability_status: string;
  availability_source: string;
  is_sponsored: boolean;
}

interface BusinessItem {
  id: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  category: string;
  address: string;
  price_range?: string;
  operating_hours?: string;
  is_sponsored: boolean;
}

interface EmergencyItem {
  id: string;
  name_en: string;
  name_hi?: string;
  name_mr?: string;
  phone_number: string;
  address: string;
}

export default function ServicesPage() {
  const { locale, t } = useLocale();
  const [parking, setParking] = useState<ParkingItem[]>([]);
  const [stays, setStays] = useState<StayItem[]>([]);
  const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
  const [emergency, setEmergency] = useState<EmergencyItem[]>([]);
  const [lfKind, setLfKind] = useState('missing_person');
  const [lfMinor, setLfMinor] = useState(false);
  const [lfDesc, setLfDesc] = useState('');
  const [lfLoc, setLfLoc] = useState('');
  const [lfPhone, setLfPhone] = useState('');
  const [lfMessage, setLfMessage] = useState<string | null>(null);
  const [bookingMsg, setBookingMsg] = useState<string | null>(null);
  const [commType, setCommType] = useState('facility_feedback');
  const [commDesc, setCommDesc] = useState('');
  const [commMsg, setCommMsg] = useState<string | null>(null);

  async function submitCommunityReport(e: React.FormEvent) {
    e.preventDefault();
    setCommMsg(null);
    const res = await fetch(`${API_BASE}/reports/community`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportType: commType, description: commDesc }),
    });
    if (res.ok) {
      setCommMsg('Report submitted for moderator review. Community reports are never shown as official.');
      setCommDesc('');
    } else {
      setCommMsg('Unable to submit report right now.');
    }
  }

  async function reserveStay(accommodationId: string) {
    setBookingMsg(null);
    const token = localStorage.getItem('sarthak_access_token');
    if (!token) {
      setBookingMsg('Please sign in first to create a stay reference.');
      return;
    }
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ accommodationId, nights: 1 }),
    });
    if (res.ok) {
      const b = await res.json();
      setBookingMsg(`Reference created: ${b.bookingId} (₹${b.amountInr} for 1 night)`);
    } else {
      setBookingMsg('Unable to create booking reference.');
    }
  }

  useEffect(() => {
    async function load() {
      const [pRes, aRes, bRes, eRes] = await Promise.all([
        fetchWithOfflineFallback<{ items: ParkingItem[] }>('/parking', 'parking', { items: [] }),
        fetchWithOfflineFallback<{ items: StayItem[] }>('/accommodations', 'accommodations', { items: [] }),
        fetchWithOfflineFallback<{ items: BusinessItem[] }>('/businesses', 'businesses', { items: [] }),
        fetchWithOfflineFallback<{ items: EmergencyItem[] }>('/emergency', 'emergency', { items: [] }),
      ]);
      setParking(pRes.data.items);
      setStays(aRes.data.items);
      setBusinesses(bRes.data.items);
      setEmergency(eRes.data.items);
    }
    load();
  }, []);

  async function submitLostFound(e: React.FormEvent) {
    e.preventDefault();
    setLfMessage(null);
    try {
      const res = await fetch(`${API_BASE}/reports/lost-found`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportKind: lfKind,
          isMinor: lfMinor,
          subjectDescription: lfDesc,
          lastSeenLocation: lfLoc,
          contactPhone: lfPhone,
        }),
      });
      if (!res.ok) throw new Error('Submission failed');
      const data = await res.json();
      setLfMessage(`Forwarded to ${data.routedTo}. Reference ID: ${data.referenceId}`);
      setLfDesc('');
      setLfLoc('');
      setLfPhone('');
    } catch {
      setLfMessage('Unable to submit online. Please call 112 or visit the nearest Police Helpdesk.');
    }
  }

  return (
    <div className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 space-y-12">
      {/* Emergency Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[rgba(15,14,13,0.12)] pb-3">
          <div className="flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-[#E85D04]" strokeWidth={1.5} />
            <h1 className="font-editorial text-2xl sm:text-3xl text-[#0F0E0D]">
              {t.servicesTitle}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-[#FFFDF8] border border-[rgba(15,14,13,0.14)] hover:border-[#E85D04] rounded-lg text-xs font-medium text-[#0F0E0D]"
          >
            {t.printCard}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {emergency.map((e) => (
            <SpotlightCard
              key={e.id}
              theme="light"
              spotlightColor="rgba(217, 79, 33, 0.16)"
              className="rounded-xl p-5 hover-lift"
            >
              <a href={`tel:${e.phone_number}`} className="block space-y-1.5">
                <div className="text-xl font-medium text-[#E85D04] tabular">{e.phone_number}</div>
                <div className="text-sm font-medium text-[#0F0E0D]">
                  {pickLocalized(locale, e.name_en, e.name_hi, e.name_mr)}
                </div>
                <div className="text-xs text-[#4A453E]">{e.address}</div>
              </a>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* Parking */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Car className="w-5 h-5 text-[#0F0E0D]" strokeWidth={1.5} />
          <h2 className="font-editorial text-2xl text-[#0F0E0D]">Parking zones</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {parking.map((p) => (
            <div key={p.id} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 flex justify-between items-center">
              <div>
                <h3 className="font-medium text-[#0F0E0D]">
                  {pickLocalized(locale, p.name_en, p.name_hi, p.name_mr)}
                </h3>
                <div className="text-xs text-[#4A453E] mt-0.5 tabular">
                  {p.zone} · {p.total_capacity > 0 ? `Capacity ${p.total_capacity}` : 'Capacity: Confirm on site'}{' '}
                  {p.shuttle_route_code ? `· Bus ${p.shuttle_route_code}` : ''}
                </div>
              </div>
              <span className="text-xs font-medium capitalize px-2.5 py-1 rounded bg-[#F3EAD8] text-[#0F0E0D]">
                {p.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Stays & Food */}
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-[#0F0E0D]" strokeWidth={1.5} />
            <h2 className="font-editorial text-2xl text-[#0F0E0D]">Verified accommodations</h2>
          </div>
          {bookingMsg && <p className="text-xs font-medium text-[#E85D04]">{bookingMsg}</p>}
          <div className="space-y-3">
            {stays.map((s) => (
              <div key={s.id} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs capitalize font-medium text-[#E85D04]">{s.stay_type}</span>
                  {s.is_sponsored && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3EAD8] text-[#4A453E]">
                      Sponsored
                    </span>
                  )}
                </div>
                <h3 className="font-medium text-[#0F0E0D]">
                  {pickLocalized(locale, s.name_en, s.name_hi, s.name_mr)}
                </h3>
                <p className="text-xs text-[#4A453E]">{s.address}</p>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-[#1E6B52]">
                    Status: {s.availability_status} ({s.availability_source})
                  </span>
                  <button
                    type="button"
                    onClick={() => reserveStay(s.id)}
                    className="px-3 py-1 bg-[#0F0E0D] hover:bg-[#E85D04] text-[#FBF6EC] text-xs rounded-lg transition-colors"
                  >
                    Reserve reference
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Utensils className="w-5 h-5 text-[#0F0E0D]" strokeWidth={1.5} />
            <h2 className="font-editorial text-2xl text-[#0F0E0D]">Food, water, and kiosks</h2>
          </div>
          <div className="space-y-3">
            {businesses.map((b) => (
              <div key={b.id} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs capitalize font-medium text-[#1E6B52]">{b.category}</span>
                  {b.is_sponsored && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3EAD8] text-[#4A453E]">
                      Sponsored
                    </span>
                  )}
                </div>
                <h3 className="font-medium text-[#0F0E0D]">
                  {pickLocalized(locale, b.name_en, b.name_hi, b.name_mr)}
                </h3>
                <p className="text-xs text-[#4A453E]">{b.address}</p>
                <div className="text-xs text-[#4A453E] pt-1">
                  {b.price_range ? `${b.price_range} · ` : ''}{b.operating_hours}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Restricted Lost & Found Reporting */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#E85D04]" strokeWidth={1.5} />
          <h2 className="font-editorial text-xl text-[#0F0E0D]">
            Lost and found / missing person helpdesk
          </h2>
        </div>
        <p className="text-xs text-[#4A453E]">
          Reports are routed confidentially to the Nashik Police Kumbh Helpdesk and are never publicly listed.
        </p>
        <Stepper
          accentColor="#D94F21"
          nextButtonText="Continue"
          completeButtonText="Submit to Helpdesk"
          onFinalStepCompleted={() => {
            void submitLostFound({ preventDefault: () => undefined } as React.FormEvent);
          }}
        >
          <Step title="Incident type" description="Select missing person or item">
            <div className="space-y-3 py-2">
              <select
                value={lfKind}
                onChange={(e) => setLfKind(e.target.value)}
                className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
              >
                <option value="missing_person">Missing Person</option>
                <option value="found_person">Found Person</option>
                <option value="lost_item">Lost Item / Document</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-[#0F0E0D]">
                <input type="checkbox" checked={lfMinor} onChange={(e) => setLfMinor(e.target.checked)} />
                Subject is a minor / child (priority police escalation)
              </label>
            </div>
          </Step>
          <Step title="Location & details" description="Where they were last seen">
            <div className="space-y-3 py-2">
              <input
                type="text"
                value={lfLoc}
                onChange={(e) => setLfLoc(e.target.value)}
                placeholder="Last seen location (e.g. Ramkund Gate 2)"
                className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
              />
              <textarea
                value={lfDesc}
                onChange={(e) => setLfDesc(e.target.value)}
                placeholder="Description (clothing, age, identifying details)"
                rows={2}
                className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
              />
            </div>
          </Step>
          <Step title="Contact number" description="For police helpdesk callback">
            <div className="space-y-3 py-2">
              <input
                type="text"
                value={lfPhone}
                onChange={(e) => setLfPhone(e.target.value)}
                placeholder="Contact Phone Number"
                className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
              />
            </div>
          </Step>
        </Stepper>
        {lfMessage && <div className="text-sm font-medium text-[#1E6B52]">{lfMessage}</div>}
      </section>

      {/* Community Feedback & Listing Issue Report */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4">
        <h2 className="font-editorial text-xl text-[#0F0E0D]">
          Report a listing issue or facility feedback
        </h2>
        <form onSubmit={submitCommunityReport} className="grid gap-3 sm:grid-cols-3">
          <select
            value={commType}
            onChange={(e) => setCommType(e.target.value)}
            className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
          >
            <option value="facility_feedback">Facility feedback</option>
            <option value="listing_issue">Listing issue</option>
            <option value="crowd_obstruction">Crowd / road obstruction</option>
          </select>
          <input
            type="text"
            required
            minLength={5}
            value={commDesc}
            onChange={(e) => setCommDesc(e.target.value)}
            placeholder="Describe the issue or feedback"
            className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm sm:col-span-2"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#D94F21] hover:bg-[#B83E16] text-white text-sm font-medium rounded-lg sm:w-fit"
          >
            Submit report
          </button>
        </form>
        {commMsg && <div className="text-xs font-medium text-[#1E6B52]">{commMsg}</div>}
      </section>
    </div>
  );
}
