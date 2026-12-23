'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { API_BASE, authFetch } from '@/lib/api';

interface ProfileData {
  profile: { id: string; email: string; full_name: string; preferred_language: string } | null;
  savedPlaces: { id: string; slug: string; name_en: string; category: string; zone: string }[];
  consents: { id: string; purpose: string; granted: boolean; policy_version: string; granted_at: string }[];
  bookings?: { id: string; status: string; amount_inr: number; created_at: string; accommodation_name?: string }[];
  itineraries?: { id: string; title: string; items_json: string[]; created_at: string }[];
}

interface PendingItem {
  id: string;
  slug: string;
  name_en: string;
  category: string;
  zone: string;
}

interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

const VERIFICATION_ROLES = ['content_editor', 'content_reviewer', 'authority', 'super_admin'];

export default function MyAccountPage() {
  const [token, setToken] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [data, setData] = useState<ProfileData | null>(null);

  // Auth form when signed out
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [consent, setConsent] = useState(true);

  // Verification & Authority state
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [reports, setReports] = useState<{ id: string; report_type: string; description: string; status: string }[]>([]);
  const [analytics, setAnalytics] = useState<{
    verifiedDestinations: number;
    publishedRoutes: number;
    activeUsers: number;
    activeBookings: number;
    pendingCommunityReports: number;
  } | null>(null);
  const [verifyTab, setVerifyTab] = useState<'approvals' | 'submit' | 'announce' | 'road' | 'reports' | 'analytics' | 'audit'>('approvals');
  const [msg, setMsg] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [itineraryTitle, setItineraryTitle] = useState('');

  async function setupMfa() {
    const res = await authFetch('/auth/mfa/setup', { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setMfaSecret(d.secret);
      setMsg('TOTP secret generated. Enter the 6-digit code from your authenticator app to enable MFA.');
    }
  }

  async function verifyMfa(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch('/auth/mfa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: mfaCode }),
    });
    if (res.ok) {
      setMsg('TOTP MFA enabled on your account.');
      setMfaSecret(null);
      setMfaCode('');
    } else {
      setMsg('Invalid 6-digit TOTP code.');
    }
  }
  const [roadTitle, setRoadTitle] = useState('');
  const [roadDesc, setRoadDesc] = useState('');
  const [roadCategory, setRoadCategory] = useState<'official_closure' | 'diversion'>('diversion');

  // Submit Destination fields
  const [slug, setSlug] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState('temple');
  const [zone, setZone] = useState('Nashik');
  const [address, setAddress] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');

  // Publish Announcement fields
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'advisory' | 'urgent'>('advisory');

  const hasVerificationAccess = roles.some((r) => VERIFICATION_ROLES.includes(r));

  useEffect(() => {
    const savedToken = localStorage.getItem('sarthak_access_token');
    const savedUser = localStorage.getItem('sarthak_user');
    if (savedToken && savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        const userRoles: string[] = parsed.roles || [];
        setToken(savedToken);
        setRoles(userRoles);
        loadAll(savedToken, userRoles);
      } catch {
        // Ignore corrupt local state
      }
    }
  }, []);

  async function loadAll(authToken: string, userRoles: string[]) {
    const meRes = await authFetch('/me');
    if (meRes.ok) {
      setData(await meRes.json());
    }
    if (userRoles.some((r) => VERIFICATION_ROLES.includes(r) || r === 'moderator')) {
      const [pRes, lRes, rRes, aRes] = await Promise.all([
        authFetch('/admin/pending-destinations'),
        authFetch('/admin/audit-logs'),
        authFetch('/admin/community-reports'),
        authFetch('/analytics/summary'),
      ]);
      if (pRes.ok) setPending((await pRes.json()).items || []);
      if (lRes.ok) setLogs((await lRes.json()).items || []);
      if (rRes.ok) setReports((await rRes.json()).items || []);
      if (aRes.ok) setAnalytics(await aRes.json());
    }
  }

  async function createItinerary(e: React.FormEvent) {
    e.preventDefault();
    if (!itineraryTitle.trim()) return;
    const res = await authFetch('/me/itineraries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: itineraryTitle,
        items: (data?.savedPlaces || []).map((s) => s.name_en),
      }),
    });
    if (res.ok && token) {
      setItineraryTitle('');
      setMsg('Itinerary saved.');
      await loadAll(token, roles);
    }
  }

  async function deleteItinerary(id: string) {
    await authFetch(`/me/itineraries/${id}`, { method: 'DELETE' });
    if (token) await loadAll(token, roles);
  }

  async function cancelBooking(id: string) {
    await authFetch(`/bookings/${id}`, { method: 'DELETE' });
    if (token) await loadAll(token, roles);
  }

  async function moderateReport(id: string, status: 'reviewed' | 'resolved' | 'dismissed') {
    const res = await authFetch(`/admin/community-reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok && token) {
      setMsg(`Report marked ${status}.`);
      await loadAll(token, roles);
    }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
    const payload =
      mode === 'login'
        ? { email, password }
        : { email, password, fullName, dpdpConsentAccepted: consent };
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setMsg(err.message || 'Authentication failed');
      return;
    }
    const auth = await res.json();
    const userRoles: string[] = auth.user.roles || [];
    localStorage.setItem('sarthak_access_token', auth.accessToken);
    localStorage.setItem('sarthak_user', JSON.stringify(auth.user));
    setToken(auth.accessToken);
    setRoles(userRoles);
    await loadAll(auth.accessToken, userRoles);
  }

  async function removeSavedPlace(destinationId: string) {
    if (!token) return;
    await fetch(`${API_BASE}/me/saved-places/${destinationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await loadAll(token, roles);
  }

  async function publishRoadEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setMsg(null);
    const res = await fetch(`${API_BASE}/admin/road-events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: roadTitle,
        category: roadCategory,
        severity: 'medium',
        lat: 20.0086,
        lng: 73.7921,
        description: roadDesc,
      }),
    });
    if (res.ok) {
      setMsg('Official road event published.');
      setRoadTitle('');
      setRoadDesc('');
      await loadAll(token, roles);
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.message || 'Only authority or super_admin roles can publish road events.');
    }
  }

  async function withdrawConsent() {
    if (!token) return;
    await fetch(`${API_BASE}/me/consents`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    setMsg('DPDP consent withdrawn.');
    await loadAll(token, roles);
  }

  async function deleteAccount() {
    if (!token) return;
    await fetch(`${API_BASE}/me`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    localStorage.removeItem('sarthak_access_token');
    localStorage.removeItem('sarthak_user');
    setToken(null);
    setRoles([]);
    setData(null);
    setMsg('Account and saved data permanently deleted.');
  }

  async function approveItem(id: string) {
    if (!token) return;
    setMsg(null);
    const res = await fetch(`${API_BASE}/admin/destinations/${id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setMsg('Destination verified and published.');
      await loadAll(token, roles);
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.message || 'Approval denied (editors cannot approve their own entry).');
    }
  }

  async function submitDestination(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setMsg(null);
    const res = await fetch(`${API_BASE}/admin/destinations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        slug,
        nameEn,
        category,
        zone,
        address,
        lat: 20.008,
        lng: 73.792,
        descriptionEn,
        dataOwner: 'Verification Desk',
        sourceName: 'Editorial Submission',
      }),
    });
    if (res.ok) {
      setMsg('Destination submitted for independent reviewer approval.');
      setSlug('');
      setNameEn('');
      setAddress('');
      setDescriptionEn('');
      await loadAll(token, roles);
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.message || 'Submission failed.');
    }
  }

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setMsg(null);
    const res = await fetch(`${API_BASE}/admin/announcements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        titleEn: annTitle,
        bodyEn: annBody,
        severity: annSeverity,
        sourceAuthority: 'Authority Operations Desk',
      }),
    });
    if (res.ok) {
      setMsg('Official advisory published and broadcast.');
      setAnnTitle('');
      setAnnBody('');
      await loadAll(token, roles);
    } else {
      const err = await res.json().catch(() => ({}));
      setMsg(err.message || 'Only authority or super_admin roles can publish announcements.');
    }
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-6 py-12">
        <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h1 className="font-editorial text-2xl text-[#0F0E0D]">My Account</h1>
            <p className="text-xs text-[#4A453E]">
              Sign in as a pilgrim, content reviewer, or authority user.
            </p>
          </div>
          <div className="flex gap-4 border-b border-[rgba(15,14,13,0.10)] pb-3 text-sm">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={mode === 'login' ? 'font-medium text-[#E85D04]' : 'text-[#4A453E]'}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={mode === 'register' ? 'font-medium text-[#E85D04]' : 'text-[#4A453E]'}
            >
              Create account
            </button>
          </div>
          <form onSubmit={submitAuth} className="space-y-3">
            {mode === 'register' && (
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
              />
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Password (min 10 chars)' : 'Password'}
              className="w-full px-3.5 py-2.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm"
            />
            {mode === 'register' && (
              <label className="flex items-start gap-2 text-xs text-[#4A453E]">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                I consent to storing my account & saved itineraries under the DPDP Act 2023.
              </label>
            )}
            <button
              type="submit"
              className="w-full py-2.5 bg-[#E85D04] hover:bg-[#C84B00] text-white text-sm font-medium rounded-lg"
            >
              {mode === 'login' ? 'Sign in' : 'Register'}
            </button>
          </form>
          {msg && <p className="text-xs text-[#E85D04]">{msg}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      {/* Account Summary */}
      <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="font-editorial text-2xl text-[#0F0E0D]">
            {data?.profile?.full_name || 'My Account'}
          </h1>
          <p className="text-xs text-[#4A453E]">
            {data?.profile?.email} {roles.length > 0 ? `· Roles: ${roles.join(', ')}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (token) {
              fetch(`${API_BASE}/auth/logout`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
              }).catch(() => undefined);
            }
            localStorage.removeItem('sarthak_access_token');
            localStorage.removeItem('sarthak_user');
            setToken(null);
            setRoles([]);
            setData(null);
          }}
          className="px-3.5 py-1.5 text-xs font-medium border border-[rgba(15,14,13,0.14)] rounded-lg hover:border-[#0F0E0D]"
        >
          Sign out
        </button>
      </div>

      {msg && (
        <div className="p-3 bg-[#F3EAD8] border border-[rgba(15,14,13,0.12)] rounded-lg text-sm text-[#0F0E0D]">
          {msg}
        </div>
      )}

      {/* Verification & Authority Section (merged for reviewers, editors & authorities) */}
      {hasVerificationAccess && (
        <section className="space-y-4">
          <div className="border-b border-[rgba(15,14,13,0.12)] pb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-xl text-[#0F0E0D]">
              Content verification & authority controls
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              {(['approvals', 'submit', 'announce', 'road', 'reports', 'analytics', 'audit'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setVerifyTab(k)}
                  className={`px-3.5 py-1.5 rounded-lg capitalize ${
                    verifyTab === k
                      ? 'bg-[#E85D04] text-white font-medium'
                      : 'bg-[#FFFDF8] text-[#4A453E] border border-[rgba(15,14,13,0.12)]'
                  }`}
                >
                  {k === 'approvals' ? `Pending (${pending.length})` : k === 'road' ? 'Road events' : k === 'reports' ? `Reports (${reports.length})` : k}
                </button>
              ))}
            </div>
          </div>

          {verifyTab === 'approvals' && (
            <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-3">
              {pending.length === 0 ? (
                <p className="text-xs text-[#4A453E]">No pending submissions in the queue.</p>
              ) : (
                <div className="divide-y divide-[rgba(15,14,13,0.08)]">
                  {pending.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-medium text-sm text-[#0F0E0D]">{item.name_en}</div>
                        <div className="text-xs text-[#4A453E] capitalize">
                          {item.category} · {item.zone}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => approveItem(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F0E0D] text-[#FBF6EC] text-xs font-medium rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Approve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {verifyTab === 'submit' && (
            <form onSubmit={submitDestination} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="URL slug (e.g. sita-gufa)" className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
                <input required value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Name (English)" className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm">
                  <option value="temple">Temple</option>
                  <option value="ghat">Ghat</option>
                  <option value="kund">Kund</option>
                  <option value="heritage">Heritage</option>
                  <option value="ashram">Ashram</option>
                </select>
                <input required value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zone (Nashik / Trimbakeshwar)" className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
                <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Verified address" className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm sm:col-span-2" />
                <textarea required value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} placeholder="Cultural & pilgrimage description" rows={3} className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm sm:col-span-2" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#E85D04] text-white text-sm font-medium rounded-lg">
                Submit for review
              </button>
            </form>
          )}

          {verifyTab === 'announce' && (
            <form onSubmit={publishAnnouncement} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-3">
              <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Advisory title" className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
              <select value={annSeverity} onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'advisory' | 'urgent')} className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm">
                <option value="info">Info</option>
                <option value="advisory">Advisory</option>
                <option value="urgent">Urgent</option>
              </select>
              <textarea required value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Advisory details" rows={3} className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
              <button type="submit" className="px-4 py-2 bg-[#E85D04] text-white text-sm font-medium rounded-lg">
                Publish advisory
              </button>
            </form>
          )}

          {verifyTab === 'road' && (
            <form onSubmit={publishRoadEvent} className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-3">
              <input required value={roadTitle} onChange={(e) => setRoadTitle(e.target.value)} placeholder="Road closure or diversion title" className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
              <select value={roadCategory} onChange={(e) => setRoadCategory(e.target.value as 'official_closure' | 'diversion')} className="px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm">
                <option value="diversion">Official diversion</option>
                <option value="official_closure">Official closure</option>
              </select>
              <textarea required value={roadDesc} onChange={(e) => setRoadDesc(e.target.value)} placeholder="Affected corridor and alternate route" rows={3} className="w-full px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-sm" />
              <button type="submit" className="px-4 py-2 bg-[#E85D04] text-white text-sm font-medium rounded-lg">
                Publish road event
              </button>
            </form>
          )}

          {verifyTab === 'reports' && (
            <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-3 text-xs">
              {reports.length === 0 ? (
                <p className="text-[#4A453E]">No community reports.</p>
              ) : (
                reports.map((r) => (
                  <div key={r.id} className="py-2.5 flex flex-wrap justify-between items-center gap-3 border-b border-[rgba(15,14,13,0.06)] last:border-0">
                    <div>
                      <span className="font-medium text-[#0F0E0D] capitalize">{r.report_type.replace('_', ' ')}</span>
                      <span className="ml-2 text-[#7A7368]">({r.status})</span>
                      <p className="text-[#4A453E] mt-0.5">{r.description}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => moderateReport(r.id, 'resolved')} className="px-2.5 py-1 bg-[#0F0E0D] text-white rounded">Resolve</button>
                      <button type="button" onClick={() => moderateReport(r.id, 'dismissed')} className="px-2.5 py-1 border border-[rgba(15,14,13,0.14)] rounded">Dismiss</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {verifyTab === 'analytics' && analytics && (
            <div className="grid gap-4 sm:grid-cols-5 bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 text-center">
              <div><div className="text-2xl font-editorial text-[#D94F21] tabular">{analytics.verifiedDestinations}</div><div className="text-xs text-[#4A453E]">Verified sites</div></div>
              <div><div className="text-2xl font-editorial text-[#0F0E0D] tabular">{analytics.publishedRoutes}</div><div className="text-xs text-[#4A453E]">Bus routes</div></div>
              <div><div className="text-2xl font-editorial text-[#0F0E0D] tabular">{analytics.activeUsers}</div><div className="text-xs text-[#4A453E]">Active users</div></div>
              <div><div className="text-2xl font-editorial text-[#0F0E0D] tabular">{analytics.activeBookings}</div><div className="text-xs text-[#4A453E]">Stay references</div></div>
              <div><div className="text-2xl font-editorial text-[#D94F21] tabular">{analytics.pendingCommunityReports}</div><div className="text-xs text-[#4A453E]">Pending reports</div></div>
            </div>
          )}

          {verifyTab === 'audit' && (
            <div className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-5 space-y-2 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="py-2 flex justify-between gap-4 border-b border-[rgba(15,14,13,0.06)] last:border-0">
                  <span className="text-[#0F0E0D] font-medium">{l.action} ({l.entity_type})</span>
                  <span className="text-[#7A7368] tabular">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Places */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-3">
        <h2 className="font-editorial text-lg text-[#0F0E0D]">
          Saved places ({data?.savedPlaces?.length ?? 0})
        </h2>
        {!data?.savedPlaces || data.savedPlaces.length === 0 ? (
          <p className="text-xs text-[#4A453E]">
            No saved destinations yet. Use the Save button on any temple or ghat on the Home page.
          </p>
        ) : (
          <div className="divide-y divide-[rgba(15,14,13,0.08)] text-xs">
            {data.savedPlaces.map((sp) => (
              <div key={sp.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <span className="font-medium text-[#0F0E0D]">{sp.name_en}</span>
                  <span className="ml-2 text-[#7A7368] capitalize">
                    {sp.category} · {sp.zone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeSavedPlace(sp.id)}
                  className="text-[#D94F21] hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stay Booking References */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-3">
        <h2 className="font-editorial text-lg text-[#0F0E0D]">
          Stay references ({data?.bookings?.length ?? 0})
        </h2>
        {!data?.bookings || data.bookings.length === 0 ? (
          <p className="text-xs text-[#4A453E]">
            No stay references yet. Reserve a reference from the Services page.
          </p>
        ) : (
          <div className="divide-y divide-[rgba(15,14,13,0.08)] text-xs">
            {data.bookings.map((b) => (
              <div key={b.id} className="py-2.5 flex justify-between items-center">
                <span className="font-medium text-[#0F0E0D]">{b.accommodation_name || 'Accommodation'}</span>
                <div className="flex items-center gap-3">
                  <span className="tabular text-[#4A453E]">
                    ₹{b.amount_inr} · {b.status}
                  </span>
                  {b.status !== 'cancelled' && (
                    <button type="button" onClick={() => cancelBooking(b.id)} className="text-[#D94F21] hover:underline">
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pilgrimage Itineraries */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4">
        <h2 className="font-editorial text-lg text-[#0F0E0D]">
          My itineraries ({data?.itineraries?.length ?? 0})
        </h2>
        <form onSubmit={createItinerary} className="flex gap-2">
          <input
            type="text"
            required
            value={itineraryTitle}
            onChange={(e) => setItineraryTitle(e.target.value)}
            placeholder="New itinerary name (e.g. Panchavati Morning Walk)"
            className="flex-1 px-3 py-2 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg text-xs"
          />
          <button type="submit" className="px-3.5 py-2 bg-[#D94F21] text-white text-xs font-medium rounded-lg">
            Save itinerary
          </button>
        </form>
        {data?.itineraries && data.itineraries.length > 0 && (
          <div className="divide-y divide-[rgba(15,14,13,0.08)] text-xs">
            {data.itineraries.map((it) => (
              <div key={it.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <span className="font-medium text-[#0F0E0D]">{it.title}</span>
                  <span className="ml-2 text-[#7A7368]">({(it.items_json || []).length} stops)</span>
                </div>
                <button type="button" onClick={() => deleteItinerary(it.id)} className="text-[#D94F21] hover:underline">
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* DPDP Privacy & MFA Security Controls */}
      <section className="bg-[#FFFDF8] border border-[rgba(15,14,13,0.12)] rounded-xl p-6 space-y-4">
        <h2 className="font-editorial text-lg text-[#0F0E0D]">Security & DPDP privacy controls</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={setupMfa}
            className="px-4 py-2 text-xs font-medium bg-[#D94F21] text-white rounded-lg"
          >
            Enable 2FA (TOTP)
          </button>
          <button
            type="button"
            onClick={withdrawConsent}
            className="px-4 py-2 text-xs font-medium border border-[rgba(15,14,13,0.18)] rounded-lg hover:border-[#0F0E0D]"
          >
            Withdraw consent
          </button>
          <button
            type="button"
            onClick={deleteAccount}
            className="px-4 py-2 text-xs font-medium bg-[#0F0E0D] text-[#FBF6EC] rounded-lg"
          >
            Delete account & data
          </button>
        </div>
        {mfaSecret && (
          <form onSubmit={verifyMfa} className="pt-3 border-t border-[rgba(15,14,13,0.08)] space-y-2 text-xs">
            <div className="text-[#4A453E]">
              Authenticator secret: <code className="bg-[#F3EAD8] px-2 py-0.5 rounded font-mono">{mfaSecret}</code>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="6-digit TOTP code"
                className="px-3 py-1.5 bg-[#FBF6EC] border border-[rgba(15,14,13,0.14)] rounded-lg"
              />
              <button type="submit" className="px-3 py-1.5 bg-[#0F0E0D] text-white rounded-lg">
                Verify & activate
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
