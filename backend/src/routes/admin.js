import { emit } from '../sockets/io.js';
import { decideMatch } from '../services/donations.js';
import { issueResetLink } from '../services/passwordReset.js';
import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
const r = Router(); r.use(requireRole('ADMIN'));
const one = async (sql) => (await pool.query(sql))[0][0].c;
r.get('/dashboard', async (_q, s) => s.json({
  total_requests: await one('SELECT COUNT(*) c FROM blood_requests'),
  active_emergencies: await one("SELECT COUNT(*) c FROM blood_requests WHERE status IN ('CREATED','MATCHING','DONORS_NOTIFIED','PARTIALLY_FULFILLED')"),
  critical_requests: await one("SELECT COUNT(*) c FROM blood_requests WHERE priority='CRITICAL' AND status NOT IN ('FULFILLED','CANCELLED','EXPIRED')"),
  registered_donors: await one('SELECT COUNT(*) c FROM donors'), available_donors: await one('SELECT COUNT(*) c FROM donors WHERE is_available=1'),
  donors_on_the_way: await one("SELECT COUNT(*) c FROM donor_matches WHERE status='ON_THE_WAY'"),
  fulfilled_requests: await one("SELECT COUNT(*) c FROM blood_requests WHERE status='FULFILLED'"), active_blood_banks: await one('SELECT COUNT(*) c FROM blood_banks WHERE is_active=1') }));
r.get('/requests', async (_q, s) => s.json((await pool.query('SELECT * FROM blood_requests ORDER BY created_at DESC LIMIT 200'))[0]));
r.get('/donors', async (_q, s) => s.json((await pool.query('SELECT d.id,u.id user_id,u.name,u.email,u.phone,d.blood_group,d.city,d.is_available,d.total_donations FROM donors d JOIN users u ON u.id=d.user_id'))[0]));
r.get('/blood-banks', async (_q, s) => s.json((await pool.query('SELECT * FROM blood_banks'))[0]));
r.get('/suspicious-requests', async (_q, s) => s.json((await pool.query('SELECT sr.*,b.request_code,b.requester_phone,b.hospital_name FROM suspicious_requests sr JOIN blood_requests b ON b.id=sr.request_id ORDER BY sr.created_at DESC'))[0]));
r.get('/analytics', async (_q, s) => s.json((await pool.query('SELECT DATE(created_at) day,blood_group,COUNT(*) requests FROM blood_requests GROUP BY day,blood_group ORDER BY day DESC LIMIT 200'))[0]));
r.get('/audit-logs', async (_q, s) => s.json((await pool.query('SELECT l.id,l.request_id,b.request_code,l.actor_type,l.actor_id,l.action,l.created_at FROM request_audit_logs l LEFT JOIN blood_requests b ON b.id=l.request_id ORDER BY l.id DESC LIMIT 200'))[0]));
r.get('/model-info', async (_q, s) => { try { s.json(await (await fetch(process.env.AI_SERVICE_URL + '/api/model-info')).json()); } catch { s.status(503).json({ error: 'AI service unavailable' }); } });
r.put('/blood-banks/:id/stock', async (req, res) => {
  const { blood_group, units_available } = req.body;
  if (!['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(blood_group) || !Number.isInteger(units_available) || units_available < 0 || units_available > 10000) return res.status(400).json({ error: 'Invalid stock update' });
  const [[bank]] = await pool.query('SELECT id FROM blood_banks WHERE id=?', [req.params.id]); if (!bank) return res.status(404).json({ error: 'Blood bank not found' });
  await pool.query('INSERT INTO blood_bank_stock (blood_bank_id,blood_group,units_available) VALUES (?,?,?) ON DUPLICATE KEY UPDATE units_available=VALUES(units_available)', [bank.id, blood_group, units_available]);
  await pool.query("INSERT INTO request_audit_logs (actor_type,actor_id,action,details) VALUES ('ADMIN',?,'STOCK_UPDATED',?)", [req.user.id, JSON.stringify({ bank: bank.id, blood_group, units_available })]);
  res.json({ ok: true });
});
r.get('/pending-donations', async (_q, s) => s.json((await pool.query("SELECT m.id match_id,b.request_code,b.blood_group,b.hospital_name,b.units_required,b.units_secured,u.name donor_name,m.arrived_at FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN users u ON u.id=d.user_id JOIN blood_requests b ON b.id=m.request_id WHERE m.status='ARRIVED' ORDER BY m.arrived_at"))[0]));
const act = confirm => async (q, s) => { const o = await decideMatch({ id: q.params.id }, { id: q.user.id, type: 'ADMIN' }, confirm); s.status(o.code).json(o.body); };
r.post('/matches/:id/confirm', act(true)); r.post('/matches/:id/reject', act(false));
r.post('/users/:id/reset-link', async (q, s) => { // support-desk flow when SMS is not available
  const [[u]] = await pool.query("SELECT id FROM users WHERE id=? AND role IN ('DONOR','HOSPITAL','BANK')", [q.params.id]); if (!u) return s.status(404).json({ error: 'User not found' });
  await pool.query("INSERT INTO request_audit_logs (actor_type,actor_id,action,details) VALUES ('ADMIN',?,'RESET_LINK_ISSUED',?)", [q.user.id, JSON.stringify({ user_id: u.id })]);
  s.json({ link: await issueResetLink(u.id), valid_minutes: 30 });
});
r.put('/suspicious-requests/:id', async (req, res) => {
  const st = req.body.status; if (!['CLEARED', 'CONFIRMED'].includes(st)) return res.status(400).json({ error: 'status must be CLEARED or CONFIRMED' });
  const [[sr]] = await pool.query('SELECT * FROM suspicious_requests WHERE id=?', [req.params.id]); if (!sr) return res.status(404).json({ error: 'Not found' });
  await pool.query('UPDATE suspicious_requests SET status=?,reviewed_by=? WHERE id=?', [st, req.user.id, sr.id]);
  await pool.query('UPDATE blood_requests SET flag_status=? WHERE id=?', [st === 'CLEARED' ? 'NORMAL' : 'SUSPICIOUS', sr.request_id]);
  await pool.query("INSERT INTO request_audit_logs (request_id,actor_type,actor_id,action) VALUES (?,'ADMIN',?,?)", [sr.request_id, req.user.id, 'SUSPICIOUS_' + st]);
  res.json({ ok: true });
});
export default r;
