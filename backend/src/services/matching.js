import { pool } from '../config/db.js';
import { COMPATIBLE_DONORS } from '../utils/geo.js';
import { scoreDonor, RADIUS_STEPS, GAP_DAYS, GAP_DAYS_FEMALE } from '../utils/score.js';
import { emit } from '../sockets/io.js';
import { notifyDonor } from './notify.js';
import { predictAcceptanceBatch } from './ai.js';
export const WAVE_MIN = 3; // donors alerted per wave (at least)
const CLOSED = ['FULFILLED', 'CANCELLED', 'EXPIRED'];
// Finds donors for the REMAINING units (required - hospital-confirmed). Safe to call again to top up.
export async function startMatching(requestId) {
  const [[rq]] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [requestId]);
  if (!rq || CLOSED.includes(rq.status)) return { notified: 0, reason: 'Request closed or not found' };
  const remaining = rq.units_required - rq.units_secured; if (remaining <= 0) return { notified: 0 };
  const fresh = rq.units_secured === 0, room = `request:${rq.request_code}`;
  const setStatus = async st => { if (fresh) { await pool.query('UPDATE blood_requests SET status=? WHERE id=?', [st, requestId]); emit(room, 'request:status', { status: st }); } };
  if (rq.hospital_lat == null) { await setStatus('NO_DONORS_FOUND'); return { notified: 0, reason: 'No hospital coordinates' }; }
  await setStatus('MATCHING');
  // Spatial pre-filter in SQL (blood group, availability, gap, weight, distance <= donor radius) instead of loading every donor into Node.
  const [rows] = await pool.query(`SELECT d.*, u.id AS uid, ST_Distance_Sphere(POINT(d.longitude,d.latitude), POINT(?,?))/1000 AS distanceKm FROM donors d JOIN users u ON u.id=d.user_id
    WHERE d.is_available=1 AND d.blood_group IN (?) AND d.latitude IS NOT NULL
    AND (d.last_donation_date IS NULL OR d.last_donation_date <= CURDATE() - INTERVAL IF(d.gender='FEMALE',${GAP_DAYS_FEMALE},${GAP_DAYS}) DAY)
    AND (d.weight_kg IS NULL OR d.weight_kg >= 45) AND d.id NOT IN (SELECT donor_id FROM donor_matches WHERE request_id=?)
    HAVING distanceKm <= d.travel_radius_km`, [rq.hospital_lng, rq.hospital_lat, COMPATIBLE_DONORS[rq.blood_group], requestId]);
  const eligible = rows.map(d => ({ ...d, distanceKm: +d.distanceKm }));
  let chosen = [];
  for (const step of RADIUS_STEPS) { // 5 km -> 10 km -> 20 km -> city-wide
    chosen = eligible.filter(d => d.distanceKm <= step).map(d => ({ ...d, stepKm: step }));
    if (chosen.length >= remaining * 2) break;
  }
  const hist = chosen.length ? (await pool.query("SELECT donor_id, SUM(status IN ('ACCEPTED','ON_THE_WAY','ARRIVED','DONATED','REJECTED'))/COUNT(*) rate, AVG(TIMESTAMPDIFF(MINUTE,notified_at,responded_at)) resp FROM donor_matches WHERE donor_id IN (?) AND status<>'QUEUED' GROUP BY donor_id", [chosen.map(d => d.id)]))[0] : [];
  const now = new Date(), feats = chosen.map(d => { const x = hist.find(r => r.donor_id === d.id); return { distance_km: d.distanceKm, is_available: 1, hour: now.getHours(), day_of_week: (now.getDay() + 6) % 7, prev_accept_rate: x ? +x.rate : 0.5, successful_donations: d.successful_donations, avg_response_min: x?.resp != null ? +x.resp : 15, travel_radius_km: d.travel_radius_km }; });
  const probs = chosen.length ? await predictAcceptanceBatch(feats) : null; // null => rule-based score only
  chosen = chosen.map((d, i) => { const acceptance = probs ? probs[i] : null; return { ...d, acceptance, score: scoreDonor({ distanceKm: d.distanceKm, stepKm: d.stepKm, successful: d.successful_donations, total: d.total_donations, priority: rq.priority, acceptance }) }; }).sort((a, b) => b.score - a.score).slice(0, 20);
  if (!chosen.length) {
    const [[act]] = await pool.query("SELECT COUNT(*) c FROM donor_matches WHERE request_id=? AND (status IN ('ACCEPTED','ON_THE_WAY','ARRIVED') OR (status='NOTIFIED' AND expires_at>NOW()))", [requestId]);
    if (act.c === 0) { // no donors anywhere: fall back to blood banks that really have recorded stock
      const [[bb]] = await pool.query('SELECT COUNT(*) c FROM blood_bank_stock k JOIN blood_banks b ON b.id=k.blood_bank_id WHERE b.is_active=1 AND k.blood_group=? AND k.units_available>0', [rq.blood_group]);
      await setStatus(bb.c > 0 ? 'BLOOD_BANK_FALLBACK' : 'NO_DONORS_FOUND');
    } else await setStatus('DONORS_NOTIFIED');
    return { notified: 0 };
  }
  const waveSize = Math.max(WAVE_MIN, remaining * 2); // best-ranked donors are alerted first; the rest wait in QUEUED
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const [i, d] of chosen.entries()) { const live = i < waveSize;
      await conn.query(`INSERT INTO donor_matches (request_id,donor_id,match_score,distance_km,acceptance_probability,status,expires_at) VALUES (?,?,?,?,?,'${live ? 'NOTIFIED' : 'QUEUED'}',${live ? 'NOW() + INTERVAL 30 MINUTE' : 'NULL'})`, [requestId, d.id, d.score, +d.distanceKm.toFixed(2), d.acceptance]);
      if (live) await conn.query("INSERT INTO notifications (user_id,request_id,type,message) VALUES (?,?,'EMERGENCY',?)", [d.uid, requestId, `${rq.blood_group} blood needed at ${rq.hospital_name}`]);
    }
    await conn.query("INSERT INTO request_audit_logs (request_id,actor_type,action,details) VALUES (?,'SYSTEM','DONORS_NOTIFIED',?)", [requestId, JSON.stringify({ count: chosen.length, notified_now: Math.min(waveSize, chosen.length), remaining_units: remaining })]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  await setStatus('DONORS_NOTIFIED');
  chosen.slice(0, waveSize).forEach(d => notifyDonor(d.uid, { request_code: rq.request_code, blood_group: rq.blood_group, units: remaining, hospital: rq.hospital_name, priority: rq.priority, distance_km: +d.distanceKm.toFixed(1) }).catch(() => {}));
  emit(room, 'request:status', { donors_notified: Math.min(waveSize, chosen.length) });
  return { notified: chosen.length };
}
// Wave logic: keep enough FRESH alerts out for the remaining units; promote QUEUED donors when nobody answers in time.
async function advanceWaveOnce(requestId) {
  const [[rq]] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [requestId]);
  if (!rq || CLOSED.includes(rq.status)) return;
  const sec = Math.max(1, +process.env.WAVE_SECONDS || 120);
  const [[{ committed }]] = await pool.query("SELECT COUNT(*) committed FROM donor_matches WHERE request_id=? AND status IN ('ACCEPTED','ON_THE_WAY','ARRIVED')", [requestId]);
  const [[{ fresh }]] = await pool.query(`SELECT COUNT(*) fresh FROM donor_matches WHERE request_id=? AND status='NOTIFIED' AND expires_at>NOW() AND notified_at > NOW() - INTERVAL ${sec} SECOND`, [requestId]);
  const need = rq.units_required - rq.units_secured - committed; if (need <= 0) return;
  const target = Math.max(WAVE_MIN, need * 2); if (fresh >= target) return;
  const [queued] = await pool.query("SELECT m.id,d.user_id uid,m.distance_km FROM donor_matches m JOIN donors d ON d.id=m.donor_id WHERE m.request_id=? AND m.status='QUEUED' ORDER BY m.match_score DESC LIMIT ?", [requestId, target - fresh]);
  if (queued.length) {
    await pool.query("UPDATE donor_matches SET status='NOTIFIED',notified_at=NOW(),expires_at=NOW() + INTERVAL 30 MINUTE WHERE id IN (?)", [queued.map(q => q.id)]);
    for (const q of queued) {
      await pool.query("INSERT INTO notifications (user_id,request_id,type,message) VALUES (?,?,'EMERGENCY',?)", [q.uid, requestId, `${rq.blood_group} blood needed at ${rq.hospital_name}`]);
      notifyDonor(q.uid, { request_code: rq.request_code, blood_group: rq.blood_group, units: need, hospital: rq.hospital_name, priority: rq.priority, distance_km: +q.distance_km }).catch(() => {});
    }
    await pool.query("INSERT INTO request_audit_logs (request_id,actor_type,action,details) VALUES (?,'SYSTEM','NEXT_WAVE_NOTIFIED',?)", [requestId, JSON.stringify({ count: queued.length })]);
    return;
  }
  const [[act]] = await pool.query("SELECT COUNT(*) c FROM donor_matches WHERE request_id=? AND (status IN ('ACCEPTED','ON_THE_WAY','ARRIVED') OR (status='NOTIFIED' AND expires_at>NOW()))", [requestId]);
  if (act.c === 0) await startMatching(requestId); // widen radius / blood-bank fallback
}
// Concurrent accepts can deadlock with wave updates; retry a few times (the scheduler also self-heals on the next tick).
export async function advanceWave(requestId) {
  for (let i = 0; i < 3; i++) {
    try { return await advanceWaveOnce(requestId); }
    catch (e) { if (e.code !== 'ER_LOCK_DEADLOCK' || i === 2) throw e; await new Promise(r => setTimeout(r, 60 * (i + 1))); }
  }
}
export const topUpMatching = advanceWave;
