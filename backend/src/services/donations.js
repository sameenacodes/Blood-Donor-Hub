import { pool } from '../config/db.js';
import { emit } from '../sockets/io.js';
import { topUpMatching } from './matching.js';
// Hospital confirmation: units are counted ONLY here. where = { id } or { code } (donor check-in code).
export async function decideMatch(where, actor, confirm) {
  const conn = await pool.getConnection(); let rid = null;
  try {
    await conn.beginTransaction();
    const [[m]] = await conn.query(`SELECT m.*,b.request_code,b.units_required FROM donor_matches m JOIN blood_requests b ON b.id=m.request_id WHERE ${where.code ? 'm.checkin_code=?' : 'm.id=?'} FOR UPDATE`, [where.code ?? where.id]);
    if (!m) { await conn.rollback(); return { code: 404, body: { error: 'Match not found' } }; }
    await conn.query('SELECT id FROM blood_requests WHERE id=? FOR UPDATE', [m.request_id]);
    const [[cur]] = await conn.query('SELECT units_secured FROM blood_requests WHERE id=?', [m.request_id]);
    if (m.status !== 'ARRIVED') { await conn.rollback(); return { code: 409, body: { error: 'Donor has not arrived or was already processed' } }; }
    rid = m.request_id; let status = null, secured = cur.units_secured;
    if (confirm) {
      if (secured >= m.units_required) { await conn.rollback(); return { code: 409, body: { error: 'Request already fulfilled' } }; }
      secured += 1; status = secured >= m.units_required ? 'FULFILLED' : 'PARTIALLY_FULFILLED';
      await conn.query("UPDATE donor_matches SET status='DONATED' WHERE id=?", [m.id]);
      await conn.query('UPDATE blood_requests SET units_secured=?,status=? WHERE id=?', [secured, status, m.request_id]);
      await conn.query('UPDATE donors SET total_donations=total_donations+1,successful_donations=successful_donations+1,last_donation_date=CURDATE() WHERE id=?', [m.donor_id]);
      await conn.query('INSERT INTO donation_history (donor_id,request_id,units) VALUES (?,?,1)', [m.donor_id, m.request_id]);
    } else await conn.query("UPDATE donor_matches SET status='REJECTED' WHERE id=?", [m.id]);
    await conn.query('INSERT INTO request_audit_logs (request_id,actor_type,actor_id,action) VALUES (?,?,?,?)', [m.request_id, actor.type, actor.id, confirm ? 'DONATION_CONFIRMED' : 'DONATION_REJECTED']);
    await conn.commit();
    if (confirm) emit(`request:${m.request_code}`, 'request:status', { status, units_secured: secured });
    if (!confirm || status !== 'FULFILLED') setTimeout(() => topUpMatching(rid).catch(console.error), 300);
    return { code: 200, body: { ok: true, status: confirm ? status : 'REJECTED', units_secured: secured } };
  } catch (e) { await conn.rollback(); return { code: 500, body: { error: 'Server error' } }; } finally { conn.release(); }
}
