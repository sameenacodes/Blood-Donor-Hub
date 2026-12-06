import { pool } from '../config/db.js';
import { advanceWave } from './matching.js';
import { emit } from '../sockets/io.js';
import { sendSms } from './sms.js';
let busy = false, lastPurge = 0;
async function tick() {
  if (busy) return; busy = true;
  try {
    await pool.query("UPDATE donor_matches SET status='EXPIRED' WHERE status='NOTIFIED' AND expires_at<NOW()");
    await pool.query("UPDATE blood_requests SET status='EXPIRED' WHERE status IN ('MATCHING','DONORS_NOTIFIED','PARTIALLY_FULFILLED','NO_DONORS_FOUND','BLOOD_BANK_FALLBACK') AND created_at < NOW() - INTERVAL 6 HOUR");
    // Escalation: nobody accepted/on the way/arrived within ESCALATE_SECONDS -> flag, alert admins, tell the requester to call 108 / use blood banks
    const esc = Math.max(1, +process.env.ESCALATE_SECONDS || 600);
    const [stale] = await pool.query(`SELECT b.id,b.request_code,b.requester_phone FROM blood_requests b WHERE b.escalated_at IS NULL AND b.status IN ('MATCHING','DONORS_NOTIFIED','PARTIALLY_FULFILLED','NO_DONORS_FOUND','BLOOD_BANK_FALLBACK') AND b.created_at < NOW() - INTERVAL ${esc} SECOND AND NOT EXISTS (SELECT 1 FROM donor_matches m WHERE m.request_id=b.id AND m.status IN ('ACCEPTED','ON_THE_WAY','ARRIVED'))`);
    for (const r of stale) {
      await pool.query('UPDATE blood_requests SET escalated_at=NOW() WHERE id=? AND escalated_at IS NULL', [r.id]);
      await pool.query("INSERT INTO request_audit_logs (request_id,actor_type,action) VALUES (?,'SYSTEM','ESCALATED')", [r.id]);
      emit('admins', 'request:escalated', { request_code: r.request_code }); emit(`request:${r.request_code}`, 'request:status', { escalated: true });
      if (/^\+?[0-9]{8,15}$/.test(r.requester_phone)) sendSms(r.requester_phone, `UrgentAlert ${r.request_code}: no donor has accepted yet. Please call 108 and check nearby blood banks in the app.`);
    }
    if (Date.now() - lastPurge > 3600e3) { // data retention: anonymise old requester/patient details
      lastPurge = Date.now(); const days = Math.max(1, +process.env.RETENTION_DAYS || 180);
      await pool.query(`UPDATE blood_requests SET requester_name='[removed]',requester_phone='[removed]',patient_name=NULL,relationship=NULL WHERE created_at < NOW() - INTERVAL ${days} DAY AND requester_phone<>'[removed]'`);
    }
    const [rows] = await pool.query("SELECT id FROM blood_requests WHERE status IN ('MATCHING','DONORS_NOTIFIED','PARTIALLY_FULFILLED')");
    for (const r of rows) await advanceWave(r.id).catch(e => console.error('wave error', e.message));
  } catch (e) { console.error('scheduler error', e.message); } finally { busy = false; }
}
export const startScheduler = () => setInterval(tick, Math.max(1, +process.env.SCHEDULER_SECONDS || 20) * 1000);
