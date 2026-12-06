import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
// Blood bank staff manage ONLY their own bank's stock.
const r = Router(); r.use(requireRole('BANK'));
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
async function myBank(req) {
  const [[u]] = await pool.query('SELECT blood_bank_id FROM users WHERE id=?', [req.user.id]); if (!u?.blood_bank_id) return null;
  const [[b]] = await pool.query('SELECT id,name,address,phone FROM blood_banks WHERE id=?', [u.blood_bank_id]); return b || null;
}
r.get('/me', async (q, s) => { const b = await myBank(q); b ? s.json(b) : s.status(403).json({ error: 'Your account is not linked to a blood bank. Ask the administrator.' }); });
r.get('/stock', async (q, s) => {
  const b = await myBank(q); if (!b) return s.status(403).json({ error: 'Your account is not linked to a blood bank.' });
  s.json((await pool.query('SELECT blood_group,units_available,updated_at FROM blood_bank_stock WHERE blood_bank_id=?', [b.id]))[0]);
});
r.put('/stock', async (q, s) => {
  const b = await myBank(q); if (!b) return s.status(403).json({ error: 'Your account is not linked to a blood bank.' });
  const { blood_group, units_available } = q.body;
  if (!GROUPS.includes(blood_group) || !Number.isInteger(units_available) || units_available < 0 || units_available > 10000) return s.status(400).json({ error: 'Invalid stock update' });
  await pool.query('INSERT INTO blood_bank_stock (blood_bank_id,blood_group,units_available) VALUES (?,?,?) ON DUPLICATE KEY UPDATE units_available=VALUES(units_available)', [b.id, blood_group, units_available]);
  await pool.query("INSERT INTO request_audit_logs (actor_type,actor_id,action,details) VALUES ('BANK',?,'STOCK_UPDATED',?)", [q.user.id, JSON.stringify({ bank: b.id, blood_group, units_available })]);
  s.json({ ok: true });
});
export default r;
