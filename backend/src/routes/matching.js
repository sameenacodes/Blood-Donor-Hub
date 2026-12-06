import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { startMatching, topUpMatching } from '../services/matching.js';
import { emit } from '../sockets/io.js';
import { haversineKm } from '../utils/geo.js';
const r = Router();
r.post('/request/:id', requireRole('ADMIN'), async (req, res) => res.json(await startMatching(+req.params.id)));
r.get('/request/:id', requireRole('ADMIN'), async (req, res) => {
  const [rows] = await pool.query('SELECT id,donor_id,match_score,distance_km,status,notified_at,responded_at FROM donor_matches WHERE request_id=? ORDER BY match_score DESC', [req.params.id]); res.json(rows);
});
// Runs fn inside a transaction with the match + request rows locked (prevents double-allocation races).
async function withLockedMatch(req, res, fn, attempt = 0) {
  const conn = await pool.getConnection(); let retry = false;
  try {
    await conn.beginTransaction();
    const [[m]] = await conn.query(`SELECT m.*,d.user_id,b.request_code,b.units_required,b.units_secured,b.status rstatus,b.hospital_lat,b.hospital_lng
      FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN blood_requests b ON b.id=m.request_id WHERE m.id=? FOR UPDATE`, [req.params.matchId]);
    if (!m || m.user_id !== req.user.id) { await conn.rollback(); return res.status(404).json({ error: 'Match not found' }); }
    await conn.query('SELECT id FROM blood_requests WHERE id=? FOR UPDATE', [m.request_id]);
    const out = await fn(conn, m);
    if (out?.error) { await conn.rollback(); return res.status(out.code || 409).json({ error: out.error }); }
    await conn.commit(); res.json(out);
  } catch (e) { await conn.rollback(); if (e.code === 'ER_LOCK_DEADLOCK' && attempt < 3) retry = true; else res.status(500).json({ error: 'Server error' }); } finally { conn.release(); }
  if (retry) return withLockedMatch(req, res, fn, attempt + 1); // lost a lock race: safe to retry
}
const audit = (c, m, a) => c.query("INSERT INTO request_audit_logs (request_id,actor_type,actor_id,action) VALUES (?, 'DONOR', ?, ?)", [m.request_id, m.donor_id, a]);
r.post('/match/:matchId/accept', requireRole('DONOR'), (req, res) => withLockedMatch(req, res, async (c, m) => {
  if (m.status !== 'NOTIFIED') return { error: 'Match already responded to' };
  if (m.expires_at && new Date(m.expires_at) < new Date()) { await c.query("UPDATE donor_matches SET status='EXPIRED' WHERE id=?", [m.id]); return { error: 'This request has expired', code: 410 }; }
  if (['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(m.rstatus)) return { error: 'Request is closed' };
  const [[{ pending }]] = await c.query("SELECT COUNT(*) pending FROM donor_matches WHERE request_id=? AND status IN ('ACCEPTED','ON_THE_WAY','ARRIVED')", [m.request_id]);
  if (m.units_secured + pending >= m.units_required) return { error: 'Enough donors have already accepted' };
  await c.query("UPDATE donor_matches SET status='ACCEPTED',responded_at=NOW(),checkin_code=? WHERE id=?", [crypto.randomBytes(4).toString('hex').toUpperCase(), m.id]); await audit(c, m, 'DONOR_ACCEPTED');
  emit(`request:${m.request_code}`, 'donor:accepted', { match_id: m.id }); return { status: 'ACCEPTED', message: "You're helping save a life." };
}));
r.post('/match/:matchId/decline', requireRole('DONOR'), (req, res) => withLockedMatch(req, res, async (c, m) => {
  if (m.status !== 'NOTIFIED') return { error: 'Match already responded to' };
  await c.query("UPDATE donor_matches SET status='DECLINED',responded_at=NOW() WHERE id=?", [m.id]); await audit(c, m, 'DONOR_DECLINED'); setTimeout(() => topUpMatching(m.request_id).catch(console.error), 400); return { status: 'DECLINED' };
}));
r.post('/match/:matchId/on-the-way', requireRole('DONOR'), (req, res) => withLockedMatch(req, res, async (c, m) => {
  if (m.status !== 'ACCEPTED') return { error: 'Accept the request first' };
  await c.query("UPDATE donor_matches SET status='ON_THE_WAY',on_the_way_at=NOW() WHERE id=?", [m.id]); await audit(c, m, 'DONOR_ON_THE_WAY');
  emit(`request:${m.request_code}`, 'donor:on-the-way', { match_id: m.id }); return { status: 'ON_THE_WAY' };
}));
// Arrival does NOT secure units: hospital staff / admin must confirm the donation afterwards.
r.post('/match/:matchId/arrived', requireRole('DONOR'), (req, res) => withLockedMatch(req, res, async (c, m) => {
  if (!['ACCEPTED', 'ON_THE_WAY'].includes(m.status)) return { error: 'Invalid match state' };
  // Anti-fraud: the donor must really be near the hospital (fresh GPS fix sent by the browser).
  const lat = +req.body?.latitude, lng = +req.body?.longitude, acc = Math.min(Math.max(+req.body?.accuracy || 0, 0), 200), limit = +process.env.ARRIVAL_RADIUS_M || 500;
  if (m.hospital_lat == null) return { error: 'Hospital location is unknown for this request.', code: 422 };
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { error: 'Your current location is required to confirm arrival. Please allow location access.', code: 400 };
  const dist = haversineKm(lat, lng, m.hospital_lat, m.hospital_lng) * 1000;
  if (dist - acc > limit) return { error: `You are about ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'} from the hospital. Please reach the hospital (within ${limit} m) and try again.`, code: 422 };
  await c.query("UPDATE donor_matches SET status='ARRIVED',arrived_at=NOW() WHERE id=?", [m.id]);
  await c.query("INSERT INTO request_audit_logs (request_id,actor_type,actor_id,action,details) VALUES (?, 'DONOR', ?, 'DONOR_ARRIVED', ?)", [m.request_id, m.donor_id, JSON.stringify({ distance_m: Math.round(dist), accuracy_m: acc })]);
  emit(`request:${m.request_code}`, 'donor:arrived', { match_id: m.id }); emit('admins', 'donation:pending', { request_code: m.request_code });
  return { status: 'ARRIVED', message: 'Waiting for hospital confirmation of your donation.' };
}));
// Live location: only while the donor is ON_THE_WAY; shared with the patient's tracking room (no donor identity).
r.post('/match/:matchId/location', requireRole('DONOR'), async (req, res) => {
  const lat = +req.body.latitude, lng = +req.body.longitude;
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return res.status(400).json({ error: 'Invalid coordinates' });
  const [[m]] = await pool.query('SELECT m.id,m.status,d.user_id,d.id donor_id,b.request_code,b.hospital_lat,b.hospital_lng,b.priority FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN blood_requests b ON b.id=m.request_id WHERE m.id=?', [req.params.matchId]);
  if (!m || m.user_id !== req.user.id) return res.status(404).json({ error: 'Match not found' });
  if (m.status !== 'ON_THE_WAY') return res.status(409).json({ error: 'Not on the way' });
  await pool.query('UPDATE donors SET latitude=?,longitude=? WHERE id=?', [lat, lng, m.donor_id]);
  let distance_km = null, eta_minutes = null;
  if (m.hospital_lat != null) {
    distance_km = +haversineKm(lat, lng, m.hospital_lat, m.hospital_lng).toFixed(2);
    try { // ML estimate; 30 km/h is an assumed average speed, not live traffic
      const x = await fetch(process.env.AI_SERVICE_URL + '/api/predict-eta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(2000), body: JSON.stringify({ distance_km, avg_speed_kmph: 30, hour: new Date().getHours(), priority: { NORMAL: 0, URGENT: 1, CRITICAL: 2 }[m.priority] }) });
      if (x.ok) eta_minutes = (await x.json()).eta_minutes;
    } catch { /* ETA optional */ }
  }
  if (eta_minutes != null) await pool.query('UPDATE donor_matches SET predicted_eta_min=COALESCE(predicted_eta_min,?) WHERE id=?', [eta_minutes, m.id]);
  emit(`request:${m.request_code}`, 'donor:location', { match_id: m.id, lat, lng, distance_km, eta_minutes, eta_type: 'ML estimate (assumed speed, no live traffic)' });
  res.json({ distance_km, eta_minutes });
});
export default r;
