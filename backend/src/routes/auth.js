import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { pool } from '../config/db.js';
import rateLimit from 'express-rate-limit';
import { sign } from '../middleware/auth.js';
import { sendSms } from '../services/sms.js';
import { issueResetLink, sha } from '../services/passwordReset.js';
const r = Router(), BG = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
const reg = z.object({ name: z.string().min(2), email: z.string().email(), phone: z.string().min(8), password: z.string().min(8), blood_group: z.enum(BG), latitude: z.number().optional(), longitude: z.number().optional(), city: z.string().optional(), travel_radius_km: z.number().int().min(1).max(100).default(10), age: z.number().int().min(18).max(65), weight_kg: z.number().min(45).max(200), gender: z.enum(['MALE', 'FEMALE', 'OTHER']), consent: z.literal(true) });
r.post('/donor/register', async (req, res) => {
  const p = reg.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid input', details: p.error.flatten() });
  const d = p.data, conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [u] = await conn.query("INSERT INTO users (role,name,email,phone,password_hash) VALUES ('DONOR',?,?,?,?)", [d.name, d.email, d.phone, await bcrypt.hash(d.password, 12)]);
    await conn.query('INSERT INTO donors (user_id,blood_group,latitude,longitude,city,travel_radius_km,age,weight_kg,gender,consent_at) VALUES (?,?,?,?,?,?,?,?,?,NOW())', [u.insertId, d.blood_group, d.latitude ?? null, d.longitude ?? null, d.city ?? null, d.travel_radius_km, d.age, d.weight_kg, d.gender]);
    await conn.commit(); res.status(201).json({ token: sign({ id: u.insertId, role: 'DONOR' }) });
  } catch (e) { await conn.rollback(); const dup = e.code === 'ER_DUP_ENTRY'; res.status(dup ? 409 : 500).json({ error: dup ? 'Email already registered' : 'Server error' }); }
  finally { conn.release(); }
});
const MAX_FAILS = +process.env.MAX_LOGIN_FAILS || 5, LOCK_MIN = +process.env.LOCK_MINUTES || 15;
const login = role => async (req, res) => {
  const [[u]] = await pool.query('SELECT *, (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked, GREATEST(1, CEIL(TIMESTAMPDIFF(SECOND, NOW(), locked_until)/60)) AS lock_min FROM users WHERE email=? AND role=?', [String(req.body.email || ''), role]);
  if (u?.is_locked) return res.status(429).json({ error: `Too many failed attempts. Try again in ${u.lock_min} minute(s) or reset your password.` });
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password_hash))) {
    if (u) { const f = u.failed_logins + 1; if (f >= MAX_FAILS) await pool.query('UPDATE users SET failed_logins=0, locked_until=NOW() + INTERVAL ? MINUTE WHERE id=?', [LOCK_MIN, u.id]); else await pool.query('UPDATE users SET failed_logins=? WHERE id=?', [f, u.id]); }
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  if (u.failed_logins || u.locked_until) await pool.query('UPDATE users SET failed_logins=0, locked_until=NULL WHERE id=?', [u.id]);
  res.json({ token: sign(u), user: { id: u.id, name: u.name, role: u.role } });
};
r.post('/donor/login', login('DONOR')); r.post('/hospital/login', login('HOSPITAL')); r.post('/bank/login', login('BANK')); r.post('/admin/login', login('ADMIN'));
// Forgot password: link is sent by SMS when an SMS provider is configured; otherwise the administrator can issue a link.
const forgotLimit = rateLimit({ windowMs: 3600e3, max: +process.env.FORGOT_LIMIT || 5, standardHeaders: true });
r.post('/forgot', forgotLimit, async (req, res) => {
  const [[u]] = await pool.query("SELECT id,phone FROM users WHERE email=? AND role IN ('DONOR','HOSPITAL','BANK')", [String(req.body.email || '')]);
  if (u) { const link = await issueResetLink(u.id); if (u.phone) sendSms(u.phone, `UrgentAlert password reset link (valid 30 minutes): ${link}`); if (process.env.RESET_LINK_LOG === 'on') console.log('[RESET LINK]', link); }
  res.json({ message: 'If an account exists for this email, a reset link has been sent by SMS. If you do not receive it, ask the administrator for a reset link.' }); // same answer either way: no account enumeration
});
r.post('/reset', async (req, res) => {
  const p = z.object({ token: z.string().min(20).max(200), password: z.string().min(8).max(100) }).safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const [[row]] = await pool.query('SELECT id,user_id FROM password_resets WHERE token_hash=? AND used_at IS NULL AND expires_at>NOW()', [sha(p.data.token)]);
  if (!row) return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
  await pool.query('UPDATE users SET password_hash=?,failed_logins=0,locked_until=NULL WHERE id=?', [await bcrypt.hash(p.data.password, 12), row.user_id]);
  await pool.query('UPDATE password_resets SET used_at=NOW() WHERE id=?', [row.id]);
  res.json({ ok: true });
});
export default r;
