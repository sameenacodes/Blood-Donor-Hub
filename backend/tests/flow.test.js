// Integration test. Needs MySQL + backend running (default http://localhost:5000) and the AI service for extraction.
import test from 'node:test'; import assert from 'node:assert';
const B = process.env.API || 'http://localhost:5000', run = Date.now();
const call = async (m, p, body, tok) => { const r = await fetch(B + p, { method: m, headers: { 'Content-Type': 'application/json', ...(tok && { Authorization: `Bearer ${tok}` }) }, body: body && JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const ELIG = { age: 30, weight_kg: 62, gender: 'MALE', consent: true };
const LON = 70 + (run % 400) * 0.05; // isolated spot so older test donors never compete
const HL = +(process.env.HOSPITAL_LAT || 9.172), HN = +(process.env.HOSPITAL_LNG || 77.868); // location of the seeded hospital staff account
const at = (la, ln, accuracy = 10) => ({ latitude: la, longitude: ln, accuracy });
const donors = []; let req;
test('donor registration + login', async () => {
  for (let i = 0; i < 3; i++) {
    const e = `d${i}_${run}@t.test`, r = await call('POST', '/api/auth/donor/register', { name: `Donor ${i}`, email: e, phone: '9000000000', password: 'password123', ...ELIG, blood_group: 'O+', latitude: 11 + i * 0.001, longitude: LON, city: 'Kovilpatti', travel_radius_km: 10 });
    assert.equal(r.s, 201); const l = await call('POST', '/api/auth/donor/login', { email: e, password: 'password123' }); assert.equal(l.s, 200); donors.push({ token: l.j.token });
  }
  assert.equal((await call('POST', '/api/auth/donor/login', { email: `d0_${run}@t.test`, password: 'wrong' })).s, 401);
});
test('input validation + role checks', async () => {
  assert.equal((await call('POST', '/api/public/requests', { blood_group: 'XX' })).s, 400);
  assert.equal((await call('GET', '/api/admin/dashboard', null, donors[0].token)).s, 403);
  assert.equal((await call('GET', '/api/admin/dashboard')).s, 401);
  assert.equal((await call('POST', '/api/public/requests', { requester_name: 'Ravi', requester_phone: 'abc', blood_group: 'O+', units_required: 1, hospital_name: 'HH' })).s, 400);
});
test('anonymous request + secure tracking', async () => {
  const r = await call('POST', '/api/public/requests', { requester_name: 'Ravi', requester_phone: `98${String(run).slice(-8)}`, blood_group: 'O+', units_required: 2, hospital_name: `H${run}`, priority: 'CRITICAL', hospital_lat: 11, hospital_lng: LON });
  assert.equal(r.s, 201); req = r.j; assert.match(req.request_code, /^UA-\d{4}-\d{5}$/);
  assert.equal((await call('GET', `/api/public/requests/${req.request_code}/status`)).s, 401);
  assert.equal((await call('GET', `/api/public/requests/${req.request_code}/status?token=bad`)).s, 404);
  const s = await call('GET', `/api/public/requests/${req.request_code}/status?token=${req.tracking_token}`); assert.equal(s.s, 200); assert.equal(s.j.requester_phone, undefined);
});
test('duplicate request is flagged, not rejected', async () => {
  const r = await call('POST', '/api/public/requests', { requester_name: 'Ravi', requester_phone: `98${String(run).slice(-8)}`, blood_group: 'O+', units_required: 2, hospital_name: `H${run}`, hospital_lat: 11, hospital_lng: LON });
  assert.equal(r.s, 201); assert.equal(r.j.flagged, true);
});
test('matching notifies donors; concurrent accepts never exceed units', async () => {
  await wait(4000);
  const lists = await Promise.all(donors.map(d => call('GET', '/api/donors/emergency-requests', null, d.token)));
  const matches = lists.map((l, i) => { const m = l.j.find(x => x.request_code === req.request_code); assert.ok(m, `donor ${i} not matched`); return m.match_id; });
  const res = await Promise.all(matches.map((id, i) => call('POST', `/api/matching/match/${id}/accept`, null, donors[i].token)));
  const ok = res.map((r, i) => r.s === 200 ? i : -1).filter(i => i >= 0); assert.equal(ok.length, 2, JSON.stringify(res.map(r => r.s)));
  donors.forEach((d, i) => d.match = matches[i]); donors.accepted = ok;
});
test('arrival needs hospital confirmation; partial then full fulfilment', async () => {
  const [a, b] = donors.accepted, st = async () => (await call('GET', `/api/public/requests/${req.request_code}/status?token=${req.tracking_token}`)).j;
  const admin = (await call('POST', '/api/auth/admin/login', { email: process.env.ADMIN_EMAIL || 'admin@urgentalert.local', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123' })).j.token; assert.ok(admin);
  const code = (await call('GET', '/api/donors/emergency-requests', null, donors[a].token)).j.find(x => x.request_code === req.request_code).checkin_code;
  assert.equal((await call('POST', `/api/matching/match/${donors[a].match}/arrived`, null, donors[a].token)).s, 400);          // no GPS fix
  assert.equal((await call('POST', `/api/matching/match/${donors[a].match}/arrived`, at(0, 0), donors[a].token)).s, 422);      // far away: fake arrival blocked
  assert.equal((await call('POST', `/api/matching/match/${donors[a].match}/arrived`, at(11, LON), donors[a].token)).j.status, 'ARRIVED');
  const hs0 = (await call('POST', '/api/auth/hospital/login', { email: process.env.HOSPITAL_EMAIL || 'hospital@urgentalert.local', password: process.env.HOSPITAL_PASSWORD || 'Hospital@123' })).j.token;
  assert.equal((await call('POST', '/api/hospital/lookup', { code }, hs0)).s, 404);   // staff of another hospital cannot see this donor
  assert.equal((await call('POST', '/api/hospital/confirm', { code }, hs0)).s, 404);  // ...or confirm the donation
  assert.equal((await st()).units_secured, 0); // arrival alone secures nothing
  assert.equal((await call('POST', `/api/admin/matches/${donors[a].match}/confirm`, null, donors[0].token)).s, 403);
  assert.equal((await call('POST', `/api/admin/matches/${donors[a].match}/confirm`, null, admin)).j.status, 'PARTIALLY_FULFILLED'); assert.equal((await st()).units_secured, 1);
  await call('POST', `/api/matching/match/${donors[b].match}/arrived`, at(11, LON), donors[b].token);
  assert.equal((await call('POST', `/api/admin/matches/${donors[b].match}/confirm`, null, admin)).j.status, 'FULFILLED'); assert.equal((await st()).status, 'FULFILLED');
  assert.equal((await call('POST', `/api/admin/matches/${donors[a].match}/confirm`, null, admin)).s, 409);
});
test('hospital rejects a donor: slot frees up and the other donor can still donate', async () => {
  const mk = async i => { const e = `r${i}_${run}@t.test`; await call('POST', '/api/auth/donor/register', { name: `R${i}`, email: e, phone: '9000000001', password: 'password123', ...ELIG, blood_group: 'O+', latitude: 9.2, longitude: 77.9, travel_radius_km: 15 }); return { token: (await call('POST', '/api/auth/donor/login', { email: e, password: 'password123' })).j.token }; };
  const [x, y] = [await mk(1), await mk(2)];
  const r = (await call('POST', '/api/public/requests', { requester_name: 'Mani', requester_phone: `97${String(run).slice(-8)}`, blood_group: 'O+', units_required: 1, hospital_name: `HR${run}`, hospital_lat: 9.2, hospital_lng: 77.9 })).j; await wait(4000);
  const mid = async d => (await call('GET', '/api/donors/emergency-requests', null, d.token)).j.find(m => m.request_code === r.request_code)?.match_id;
  const [mx, my] = [await mid(x), await mid(y)]; assert.ok(mx && my);
  const admin = (await call('POST', '/api/auth/admin/login', { email: process.env.ADMIN_EMAIL || 'admin@urgentalert.local', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123' })).j.token;
  assert.equal((await call('POST', `/api/matching/match/${mx}/accept`, null, x.token)).s, 200);
  assert.equal((await call('POST', `/api/matching/match/${my}/accept`, null, y.token)).s, 409); // 1 unit already committed
  await call('POST', `/api/matching/match/${mx}/arrived`, at(9.2, 77.9), x.token);
  assert.equal((await call('POST', `/api/admin/matches/${mx}/reject`, null, admin)).j.status, 'REJECTED'); // hospital: not eligible
  assert.equal((await call('POST', `/api/matching/match/${my}/accept`, null, y.token)).s, 200);
  await call('POST', `/api/matching/match/${my}/arrived`, at(9.2, 77.9), y.token);
  assert.equal((await call('POST', `/api/admin/matches/${my}/confirm`, null, admin)).j.status, 'FULFILLED');
});
test('no compatible donors: falls back to blood banks with real stock', async () => {
  const admin = (await call('POST', '/api/auth/admin/login', { email: process.env.ADMIN_EMAIL || 'admin@urgentalert.local', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123' })).j.token;
  await call('PUT', '/api/admin/blood-banks/1/stock', { blood_group: 'AB-', units_available: 3 }, admin);
  const r = (await call('POST', '/api/public/requests', { requester_name: 'Kani', requester_phone: `96${String(run).slice(-8)}`, blood_group: 'AB-', units_required: 1, hospital_name: `HF${run}`, hospital_lat: 9.17, hospital_lng: 77.87 })).j; await wait(4000);
  assert.equal((await call('GET', `/api/public/requests/${r.request_code}/status?token=${r.tracking_token}`)).j.status, 'BLOOD_BANK_FALLBACK');
});
test('wave notifications: best donors first, rest queued, then promoted by the scheduler', { skip: !process.env.WAVE_TEST }, async () => {
  const lon = 60 + (run % 400) * 0.05, adm = (await call('POST', '/api/auth/admin/login', { email: process.env.ADMIN_EMAIL || 'admin@urgentalert.local', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123' })).j.token;
  for (let i = 0; i < 5; i++) await call('POST', '/api/auth/donor/register', { name: `W${i}`, email: `w${i}_${run}@t.test`, phone: '9000000002', password: 'password123', ...ELIG, blood_group: 'O+', latitude: 15, longitude: lon, travel_radius_km: 1 });
  const r = (await call('POST', '/api/public/requests', { requester_name: 'Wave', requester_phone: `95${String(run).slice(-8)}`, blood_group: 'O+', units_required: 1, hospital_name: `HW${run}`, hospital_lat: 15, hospital_lng: lon })).j; const id = +r.request_code.split('-')[2];
  const count = async () => { const m = (await call('GET', `/api/matching/request/${id}`, null, adm)).j; return { n: m.filter(x => x.status === 'NOTIFIED').length, q: m.filter(x => x.status === 'QUEUED').length }; };
  await wait(700); const first = await count(); assert.equal(first.n, 3); assert.equal(first.q, 2);
  await wait(7000); const later = await count(); assert.equal(later.q, 0); assert.equal(later.n, 5);
});
test('donor eligibility + consent are enforced', async () => {
  const base = { name: 'E', phone: '9000000003', password: 'password123', blood_group: 'O+', ...ELIG };
  assert.equal((await call('POST', '/api/auth/donor/register', { ...base, email: `e1_${run}@t.test`, consent: false })).s, 400);
  assert.equal((await call('POST', '/api/auth/donor/register', { ...base, email: `e2_${run}@t.test`, age: 17 })).s, 400);
  assert.equal((await call('POST', '/api/auth/donor/register', { ...base, email: `e3_${run}@t.test`, weight_kg: 40 })).s, 400);
});
test('per-phone limit: 4th request in an hour is blocked', async () => {
  const body = { requester_name: 'Spam', requester_phone: `94${String(run).slice(-8)}`, blood_group: 'B+', units_required: 1, hospital_name: 'HS' }; const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await call('POST', '/api/public/requests', body)).s); assert.deepEqual(codes, [201, 201, 201, 429]);
});
test('hospital staff confirm donation with the donor check-in code', async () => {
  const lon = 60 + (run % 400) * 0.05, e = `h_${run}@t.test`;
  await call('POST', '/api/auth/donor/register', { name: 'Hdonor', email: e, phone: '9000000004', password: 'password123', ...ELIG, blood_group: 'O+', latitude: HL, longitude: HN, travel_radius_km: 1 });
  const dt = (await call('POST', '/api/auth/donor/login', { email: e, password: 'password123' })).j.token;
  const r = (await call('POST', '/api/public/requests', { requester_name: 'Hosp', requester_phone: `93${String(run).slice(-8)}`, blood_group: 'O+', units_required: 1, hospital_name: `HH${run}`, hospital_lat: HL, hospital_lng: HN })).j; await wait(4000);
  const m = (await call('GET', '/api/donors/emergency-requests', null, dt)).j.find(x => x.request_code === r.request_code); assert.ok(m); assert.equal(m.checkin_code, null);
  await call('POST', `/api/matching/match/${m.match_id}/accept`, null, dt);
  const code = (await call('GET', '/api/donors/emergency-requests', null, dt)).j.find(x => x.request_code === r.request_code).checkin_code; assert.match(code, /^[0-9A-F]{8}$/);
  await call('POST', `/api/matching/match/${m.match_id}/arrived`, at(HL, HN), dt);
  assert.equal((await call('POST', '/api/hospital/confirm', { code }, dt)).s, 403);
  const hsme = (await call('POST', '/api/auth/hospital/login', { email: process.env.HOSPITAL_EMAIL || 'hospital@urgentalert.local', password: process.env.HOSPITAL_PASSWORD || 'Hospital@123' })).j.token; assert.ok((await call('GET', '/api/hospital/me', null, hsme)).j.hospital_name);
  const hs = (await call('POST', '/api/auth/hospital/login', { email: process.env.HOSPITAL_EMAIL || 'hospital@urgentalert.local', password: process.env.HOSPITAL_PASSWORD || 'Hospital@123' })).j.token; assert.ok(hs);
  assert.equal((await call('POST', '/api/hospital/lookup', { code }, hs)).j.blood_group, 'O+');
  assert.equal((await call('POST', '/api/hospital/confirm', { code }, hs)).j.status, 'FULFILLED');
  assert.equal((await call('POST', '/api/hospital/confirm', { code }, hs)).s, 409);
  // donor features: next eligible date, badges, history, certificate PDF
  const prof = (await call('GET', '/api/donors/profile', null, dt)).j; assert.equal(prof.eligible_now, false); assert.ok(prof.next_eligible_date); assert.ok(prof.badges.includes('First Drop'));
  const hist = (await call('GET', '/api/donors/history', null, dt)).j; assert.equal(hist.length, 1);
  const pdf = await fetch(B + `/api/donors/certificate/${hist[0].id}`, { headers: { Authorization: `Bearer ${dt}` } }); assert.equal(pdf.status, 200); assert.match(pdf.headers.get('content-type'), /pdf/); assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString(), '%PDF');
  assert.equal((await call('GET', `/api/donors/certificate/${hist[0].id}`, null, donors[0].token)).s, 404); // someone else's donation
});
test('web push: key endpoint + donor-only subscribe', async () => {
  assert.equal((await call('GET', '/api/push/public-key')).s, 200);
  const sub = { endpoint: `https://push.invalid/${run}`, keys: { p256dh: 'BPk', auth: 'abc' } };
  assert.equal((await call('POST', '/api/push/subscribe', sub)).s, 401); assert.equal((await call('POST', '/api/push/subscribe', sub, donors[0].token)).s, 200);
});
test('login lockout after repeated failures, then password reset via admin-issued link', async () => {
  const e = `lk_${run}@t.test`; await call('POST', '/api/auth/donor/register', { name: 'Lock', email: e, phone: '9000000005', password: 'password123', ...ELIG, blood_group: 'O+', latitude: 12, longitude: LON, travel_radius_km: 1 });
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/auth/donor/login', { email: e, password: 'wrong-pass' })).s, 401);
  assert.equal((await call('POST', '/api/auth/donor/login', { email: e, password: 'password123' })).s, 429); // locked even with the right password
  const adm = (await call('POST', '/api/auth/admin/login', { email: process.env.ADMIN_EMAIL || 'admin@urgentalert.local', password: process.env.ADMIN_PASSWORD || 'ChangeMe@123' })).j.token;
  const uid = (await call('GET', '/api/admin/donors', null, adm)).j.find(d => d.email === e).user_id;
  assert.equal((await call('POST', `/api/admin/users/${uid}/reset-link`, null, (await call('POST', '/api/auth/donor/login', { email: `d0_${run}@t.test`, password: 'password123' })).j.token)).s, 403); // donors cannot issue links
  const link = (await call('POST', `/api/admin/users/${uid}/reset-link`, null, adm)).j.link, token = new URL(link).searchParams.get('token');
  assert.equal((await call('POST', '/api/auth/reset', { token, password: 'short' })).s, 400);
  assert.equal((await call('POST', '/api/auth/reset', { token, password: 'NewPass@123' })).s, 200);
  assert.equal((await call('POST', '/api/auth/reset', { token, password: 'Another@123' })).s, 400); // single use
  assert.equal((await call('POST', '/api/auth/donor/login', { email: e, password: 'password123' })).s, 401);
  assert.equal((await call('POST', '/api/auth/donor/login', { email: e, password: 'NewPass@123' })).s, 200); // reset also clears the lock
  assert.equal((await call('POST', '/api/auth/forgot', { email: 'nobody@t.test' })).s, 200); // same answer for unknown accounts
});
test('blood bank staff manage only their own bank stock', { skip: !process.env.BANK_PASSWORD }, async () => {
  const bt = (await call('POST', '/api/auth/bank/login', { email: process.env.BANK_EMAIL || 'bank@urgentalert.local', password: process.env.BANK_PASSWORD })).j.token; assert.ok(bt);
  assert.ok((await call('GET', '/api/bank/me', null, bt)).j.name);
  assert.equal((await call('PUT', '/api/bank/stock', { blood_group: 'B-', units_available: 7 }, bt)).s, 200);
  assert.equal((await call('PUT', '/api/bank/stock', { blood_group: 'ZZ', units_available: 7 }, bt)).s, 400);
  assert.equal((await call('GET', '/api/bank/stock', null, bt)).j.find(x => x.blood_group === 'B-').units_available, 7);
  assert.equal((await call('GET', '/api/bank/stock', null, donors[0].token)).s, 403);
  assert.equal((await call('GET', '/api/admin/dashboard', null, bt)).s, 403);
});
test('escalation: no donor accepts in time -> request is flagged for admins and the requester', { skip: !process.env.ESCALATE_TEST }, async () => {
  const r = (await call('POST', '/api/public/requests', { requester_name: 'Esc', requester_phone: `92${String(run).slice(-8)}`, blood_group: 'AB-', units_required: 1, hospital_name: `HE${run}`, hospital_lat: 20, hospital_lng: 60 + (run % 400) * 0.05 })).j;
  assert.equal((await call('GET', `/api/public/requests/${r.request_code}/status?token=${r.tracking_token}`)).j.escalated, false);
  await wait(7000); assert.equal((await call('GET', `/api/public/requests/${r.request_code}/status?token=${r.tracking_token}`)).j.escalated, true);
});
