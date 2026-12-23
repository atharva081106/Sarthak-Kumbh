import assert from 'node:assert/strict';

const API = process.env.API_URL || 'http://localhost:4000';
const WEB = process.env.WEB_URL || 'http://localhost:3000';

async function jsonFetch(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function run() {
  // 1. Health & Public Endpoints
  const ready = await jsonFetch(`${API}/ready`);
  assert.equal(ready.status, 200);
  assert.equal(ready.body.postgres, 'up');

  for (const ep of ['/destinations', '/routes', '/stops', '/parking', '/accommodations', '/businesses', '/emergency', '/announcements', '/weather', '/analytics/summary']) {
    const r = await jsonFetch(`${API}/api/v1${ep}`);
    assert.equal(r.status, 200, `GET ${ep} failed`);
  }

  const arr = await jsonFetch(`${API}/api/v1/routes/245/arrivals`);
  assert.equal(arr.status, 200);
  assert.equal(arr.body.estimationMode, 'scheduled');

  const destId = (await jsonFetch(`${API}/api/v1/destinations`)).body.items[0].id;
  const stayId = (await jsonFetch(`${API}/api/v1/accommodations`)).body.items[0].id;

  // 2. Pilgrim Registration -> Saved Place -> Booking -> DPDP Deletion
  const email = `e2e_${Date.now()}@sarthakkumbh.example`;
  const reg = await jsonFetch(`${API}/api/v1/auth/register`, {
    method: 'POST',
    body: JSON.stringify({
      email,
      password: 'PilgrimPassword#2027',
      fullName: 'E2E Pilgrim',
      dpdpConsentAccepted: true,
    }),
  });
  assert.equal(reg.status, 201, 'Registration failed');
  const token = reg.body.accessToken;
  assert.ok(token);

  const saveRes = await jsonFetch(`${API}/api/v1/me/saved-places`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ destinationId: destId }),
  });
  assert.equal(saveRes.status, 201);

  const bookRes = await jsonFetch(`${API}/api/v1/bookings`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ accommodationId: stayId, nights: 2 }),
  });
  assert.equal(bookRes.status, 201);
  assert.ok(bookRes.body.bookingId);

  const meRes = await jsonFetch(`${API}/api/v1/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.savedPlaces.length, 1);
  assert.equal(meRes.body.bookings.length, 1);

  const unsaveRes = await jsonFetch(`${API}/api/v1/me/saved-places/${destId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(unsaveRes.status, 200);
  assert.equal(unsaveRes.body.removed, true);

  const delRes = await jsonFetch(`${API}/api/v1/me`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.accountDeleted, true);

  // 3. Governance: Editor submits -> Editor cannot self-approve -> Reviewer approves
  const edLogin = await jsonFetch(`${API}/api/v1/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: 'editor@sarthakkumbh.example', password: 'SarthakEditor#2027!' }),
  });
  assert.equal(edLogin.status, 201);
  const edToken = edLogin.body.accessToken;

  const subRes = await jsonFetch(`${API}/api/v1/admin/destinations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${edToken}` },
    body: JSON.stringify({
      slug: `e2e-ghat-${Date.now()}`,
      nameEn: 'E2E Test Ghat',
      category: 'ghat',
      zone: 'Nashik',
      address: 'Panchavati, Nashik',
      lat: 20.0085,
      lng: 73.7925,
      descriptionEn: 'Temporary E2E verification test record.',
      dataOwner: 'E2E Desk',
      sourceName: 'E2E Test',
    }),
  });
  assert.equal(subRes.status, 201);
  const createdDestId = subRes.body.id;

  const selfApprove = await jsonFetch(`${API}/api/v1/admin/destinations/${createdDestId}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${edToken}` },
  });
  assert.equal(selfApprove.status, 403, 'Editor must not be allowed to self-approve');

  const revLogin = await jsonFetch(`${API}/api/v1/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: 'reviewer@sarthakkumbh.example', password: 'SarthakReviewer#2027!' }),
  });
  assert.equal(revLogin.status, 201);
  const revApprove = await jsonFetch(`${API}/api/v1/admin/destinations/${createdDestId}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${revLogin.body.accessToken}` },
  });
  assert.equal(revApprove.status, 201);
  assert.equal(revApprove.body.verificationStatus, 'verified');

  // 4. R3 Assistant Guardrails
  const emAst = await jsonFetch(`${API}/api/v1/assistant/query`, {
    method: 'POST',
    body: JSON.stringify({ query: 'Need ambulance near Ramkund' }),
  });
  assert.equal(emAst.status, 201);
  assert.equal(emAst.body.mode, 'emergency_escalation');

  // 5. All Web Pages HTTP 200
  for (const page of ['/', '/explore', '/transport', '/services', '/assistant', '/account', '/privacy', '/destinations/ramkund-panchavati']) {
    const res = await fetch(`${WEB}${page}`);
    assert.equal(res.status, 200, `Web page ${page} returned ${res.status}`);
  }

  console.log('ALL END-TO-END SMOKE TESTS PASSED!');
}

run().catch((err) => {
  console.error('E2E Smoke Test Failed:', err);
  process.exit(1);
});
